import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  cancelMyServicePackageOrder,
  createMyServicePackageOrder,
  getMyServicePackageOrder,
  getMyServicePackageOrders,
  payMyServicePackageOrder,
} from '@/api'
import { QUERYKEY } from '@/constants'
import { extractStatusCode } from '@/lib/global-error-gate'
import {
  isPackagePaymentReceived,
  toastPackageBuyError,
} from '@/lib/service-package-buy'
import { useUserStore } from '@/stores/user.store'
import { ServicePackageOrderStatus } from '@/types'
import type { IServicePackageOrder, ServicePackageBuyMethod } from '@/types'
import { showToast } from '@/utils/toast'

const ERR_UNAVAILABLE = 161001
const ERR_DISCONTINUED = 161007
const ERR_ALREADY_ACTIVE = 161103
/** Hai mã cùng nghĩa: tài khoản chưa có số điện thoại. */
const PHONE_REQUIRED_CODES = [119040, 161104]
const ERR_HAS_PENDING = 161106

const RECHECK_TIMES = 3
const RECHECK_DELAY_MS = 2000

/** BE từ chối có lý do (158205…), khác hết giờ / mất mạng / 5xx trần. */
const isBusinessError = (error: unknown) =>
  (extractStatusCode(error) ?? 0) >= 100000

/** Hỏi thẳng BE, không qua cache. `null` = không hỏi được. */
const readOrder = async (
  slug: string,
): Promise<IServicePackageOrder | null> => {
  try {
    return (await getMyServicePackageOrder(slug)).result
  } catch {
    return null
  }
}
const isCompleted = (order: IServicePackageOrder | null) =>
  order?.status === ServicePackageOrderStatus.COMPLETED

export type PurchaseResult =
  | { kind: 'paid' }
  | { kind: 'qr'; orderSlug: string }
  | { kind: 'openPending'; orderSlug: string }
  | { kind: 'needPhone' }
  | { kind: 'failed' }

/**
 * Mua gói: tạo đơn → trả bằng xu (`point`) hoặc tạo QR (`bank-transfer`).
 * Hook chỉ trả kết quả; màn gọi tự điều hướng / mở hộp thoại. Hai mutation
 * bỏ toast chung của MutationCache (`skipGlobalError`) — chỉ hook này báo lỗi.
 * Bấm liên tiếp dùng chung một lượt (ref giữ promise đang chạy).
 */
export function usePackagePurchase() {
  const queryClient = useQueryClient()
  const { t } = useTranslation('profile')
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const { mutateAsync: create } = useMutation({
    mutationFn: (templateSlug: string) =>
      createMyServicePackageOrder(templateSlug),
    meta: { skipGlobalError: true },
  })
  const { mutateAsync: pay } = useMutation({
    mutationFn: (v: { slug: string; method: ServicePackageBuyMethod }) =>
      payMyServicePackageOrder(v.slug, v.method),
    meta: { skipGlobalError: true },
  })
  const inFlightRef = useRef<Promise<PurchaseResult> | null>(null)
  const [isBuying, setIsBuying] = useState(false)

  const toastError = useCallback(
    (error: unknown) => toastPackageBuyError(error, queryClient),
    [queryClient],
  )

  const invalidatePackages = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages],
    })
  }, [queryClient])

  /**
   * Trả xu báo lỗi chưa chắc là chưa trừ xu: BE ghi xong rồi mới dựng phản
   * hồi. Hỏi lại đơn; chỉ huỷ khi BE đã từ chối rõ ràng và đơn vẫn còn chờ.
   */
  const settleFailedXu = useCallback(
    async (orderSlug: string, error: unknown): Promise<'paid' | 'failed'> => {
      for (let i = 0; i <= RECHECK_TIMES; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, RECHECK_DELAY_MS))
        const order = await readOrder(orderSlug)
        if (!order) continue
        if (isCompleted(order)) return 'paid'
        if (order.status !== ServicePackageOrderStatus.PENDING) {
          toastError(error)
          return 'failed'
        }
        if (isBusinessError(error) && !isPackagePaymentReceived(order)) {
          try {
            await cancelMyServicePackageOrder(orderSlug)
          } catch {
            // Huỷ lỗi có thể vì đơn vừa trả xong; còn chờ thì hiện ở thẻ đơn chờ
            if (isCompleted(await readOrder(orderSlug))) return 'paid'
          }
          toastError(error)
          return 'failed'
        }
      }
      // Không biết xu đã trừ chưa ⇒ không huỷ, để khách xem lại
      showToast('toast.servicePackageBuy.unconfirmed', 'warning')
      return 'failed'
    },
    [toastError],
  )

  const payOrder = useCallback(
    async (
      orderSlug: string,
      method: ServicePackageBuyMethod,
    ): Promise<PurchaseResult> => {
      try {
        await pay({ slug: orderSlug, method })
        if (method === 'bank-transfer') return { kind: 'qr', orderSlug }
      } catch (error) {
        if (method === 'point') {
          const outcome = await settleFailedXu(orderSlug, error)
          if (outcome === 'failed') return { kind: 'failed' }
        } else {
          const order = await readOrder(orderSlug)
          if (!isCompleted(order)) {
            // QR đã tạo xong dù phản hồi lỗi (hết giờ chờ ngân hàng)
            if (
              order?.status === ServicePackageOrderStatus.PENDING &&
              order.payment?.qrCode
            ) {
              return { kind: 'qr', orderSlug }
            }
            // Giữ đơn để "Thanh toán tiếp"
            toastError(error)
            return { kind: 'failed' }
          }
        }
      }
      showToast(t('profile.servicePackage.buy.bought'), 'success')
      return { kind: 'paid' }
    },
    [pay, settleFailedXu, toastError, t],
  )

  const run = useCallback(
    async (
      templateSlug: string,
      method: ServicePackageBuyMethod,
    ): Promise<PurchaseResult> => {
      let orderSlug: string
      try {
        const created = await create(templateSlug)
        orderSlug = created.result.slug
      } catch (error) {
        const code = extractStatusCode(error)
        if (code && PHONE_REQUIRED_CODES.includes(code))
          return { kind: 'needPhone' }
        if (code === ERR_HAS_PENDING) {
          try {
            const res = await getMyServicePackageOrders({
              status: ServicePackageOrderStatus.PENDING,
              page: 1,
              size: 1,
            })
            const pending = res.result.items[0]
            if (pending) {
              toastError(error)
              return { kind: 'openPending', orderSlug: pending.slug }
            }
          } catch {
            // Không tra được đơn chờ → báo như lỗi thường bên dưới
          }
        }
        if (
          code === ERR_ALREADY_ACTIVE ||
          code === ERR_UNAVAILABLE ||
          code === ERR_DISCONTINUED
        ) {
          invalidatePackages()
        }
        toastError(error)
        return { kind: 'failed' }
      }

      try {
        return await payOrder(orderSlug, method)
      } finally {
        // Mọi kết cục đều làm mới: lỗi vẫn có thể để lại đơn chờ / đã trừ xu.
        // Chạy sau cùng để màn mua nhận kết quả trước khi gói mẫu tải lại
        invalidatePackages()
        if (method === 'point') {
          void queryClient.invalidateQueries({
            queryKey: [QUERYKEY.profile, 'balance', userSlug],
          })
          void queryClient.invalidateQueries({
            queryKey: [QUERYKEY.pointTransactions],
          })
        }
      }
    },
    [create, payOrder, queryClient, invalidatePackages, toastError, userSlug],
  )

  const buy = useCallback(
    (
      templateSlug: string,
      method: ServicePackageBuyMethod,
    ): Promise<PurchaseResult> => {
      if (inFlightRef.current) return inFlightRef.current
      setIsBuying(true)
      const promise = run(templateSlug, method).finally(() => {
        inFlightRef.current = null
        setIsBuying(false)
      })
      inFlightRef.current = promise
      return promise
    },
    [run],
  )

  return { buy, isBuying }
}
