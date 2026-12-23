import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  cancelMyServicePackageOrder,
  createMyServicePackageOrder,
  getMyServicePackageOrders,
  payMyServicePackageOrder,
} from '@/api'
import { QUERYKEY } from '@/constants'
import { extractStatusCode } from '@/lib/global-error-gate'
import { useUserStore } from '@/stores/user.store'
import { ServicePackageOrderStatus } from '@/types'
import type { ServicePackageBuyMethod } from '@/types'
import { showErrorToast, showToast } from '@/utils/toast'

const ERR_UNAVAILABLE = 161001
const ERR_DISCONTINUED = 161007
const ERR_ALREADY_ACTIVE = 161103
const ERR_PHONE_REQUIRED = 161104
const ERR_HAS_PENDING = 161106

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

  const toastError = useCallback((code: number | null) => {
    if (code) showErrorToast(code)
    else showToast('toast.requestFailed', 'error')
  }, [])

  const invalidatePackages = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages],
    })
  }, [queryClient])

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
        if (code === ERR_PHONE_REQUIRED) return { kind: 'needPhone' }
        if (code === ERR_HAS_PENDING) {
          try {
            const res = await getMyServicePackageOrders({
              status: ServicePackageOrderStatus.PENDING,
              page: 1,
              size: 1,
            })
            const pending = res.result.items[0]
            if (pending) return { kind: 'openPending', orderSlug: pending.slug }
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
        toastError(code)
        return { kind: 'failed' }
      }

      try {
        await pay({ slug: orderSlug, method })
      } catch (error) {
        toastError(extractStatusCode(error))
        if (method === 'point') {
          // Đơn xu không trả được thì không để treo; QR giữ đơn để "Thanh toán tiếp"
          try {
            await cancelMyServicePackageOrder(orderSlug)
          } catch {
            // Best-effort: đơn chờ còn lại sẽ hiện ở thẻ đơn chờ
          }
        }
        return { kind: 'failed' }
      }

      if (method === 'bank-transfer') return { kind: 'qr', orderSlug }
      invalidatePackages()
      void queryClient.invalidateQueries({
        queryKey: [QUERYKEY.profile, 'balance', userSlug],
      })
      showToast(t('profile.servicePackage.buy.bought'), 'success')
      return { kind: 'paid' }
    },
    [create, pay, queryClient, invalidatePackages, toastError, userSlug, t],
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
