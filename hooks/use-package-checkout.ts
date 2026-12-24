import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'

import { getOrderBySlug, initiatePayment } from '@/api'
import { PaymentMethod } from '@/constants/payment.constant'
import { QUERYKEY } from '@/constants/query.constant'
import i18n from '@/i18n'
import { extractStatusCode } from '@/lib/global-error-gate'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { OrderStatus, type IInitiatePaymentRequest } from '@/types'
import {
  isPackageInvoice,
  isPaidByPackage,
} from '@/utils/service-package-order'
import { showErrorToast, showToast } from '@/utils/toast'

const DAILY_LIMIT_CODE = 161204
/** Mã khoá chung của BE; ở luồng này là cờ SERVICE_PACKAGE/USE. */
const FEATURE_LOCKED_CODE = 1010040

/**
 * Trả đơn bằng gói (không QR): initiate `service-package`. Thành công ⇒ làm
 * mới gói + đơn + danh sách đơn, trả `true`; lỗi ⇒ hỏi lại đơn: server đã
 * trả bằng gói (lỗi sau khi ghi, hết giờ chờ…) thì vẫn là thành công; chưa
 * trả / không hỏi được ⇒ toast theo mã, `false`.
 */
export function usePackageCheckout() {
  const queryClient = useQueryClient()
  const { pkg } = useServicePackageUse()
  // Cùng API với useInitiatePayment nhưng bỏ toast chung của MutationCache:
  // hook tự toast theo mã (161204 kèm số ly) — không để hai toast đè nhau.
  const { mutateAsync: initiate } = useMutation({
    mutationFn: (data: IInitiatePaymentRequest) => initiatePayment(data),
    meta: { skipGlobalError: true },
  })
  // Hai lần gọi sát nhau (trước khi state kịp re-render) dùng chung một lượt
  // trả — ref đồng bộ, state chỉ để vẽ nút.
  const inFlightRef = useRef<Promise<boolean> | null>(null)
  const [isPaying, setIsPaying] = useState(false)
  const remainingToday = pkg?.remainingToday

  const payWithPackage = useCallback(
    (orderSlug: string): Promise<boolean> => {
      if (inFlightRef.current) return inFlightRef.current
      setIsPaying(true)
      const onPaid = () => {
        // Key gói là [QUERYKEY.servicePackages, …] ⇒ lọc theo cả mảng
        void queryClient.invalidateQueries({
          queryKey: [QUERYKEY.servicePackages],
        })
        void queryClient.invalidateQueries({ queryKey: ['order', orderSlug] })
        void queryClient.invalidateQueries({ queryKey: ['orders'] })
        return true
      }
      // Phản hồi lỗi chưa chắc là chưa trả: hỏi lại đơn (bỏ cache). Hỏi lỗi
      // ⇒ coi như chưa trả, giữ đường lỗi cũ.
      const isPaidOnServer = async (): Promise<boolean> => {
        try {
          // Lần tải đơn đang chạy (vd. màn thanh toán tải lại) có thể bắt đầu
          // trước khi server ghi — fetchQuery sẽ nhập vào nó và nhận bản cũ.
          await queryClient.cancelQueries({ queryKey: ['order', orderSlug] })
          const { result: order } = await queryClient.fetchQuery({
            queryKey: ['order', orderSlug],
            queryFn: () => getOrderBySlug(orderSlug),
            staleTime: 0,
            // Toast lỗi của lần trả hiện bên dưới — không thêm toast chung
            meta: { skipGlobalError: true },
          })
          return (
            isPackageInvoice(order) ||
            (isPaidByPackage(order) && order.status === OrderStatus.PAID)
          )
        } catch {
          return false
        }
      }
      const pay = async (): Promise<boolean> => {
        try {
          await initiate({
            paymentMethod: PaymentMethod.SERVICE_PACKAGE,
            orderSlug,
          })
          return onPaid()
        } catch (error) {
          if (await isPaidOnServer()) return onPaid()
          const code = extractStatusCode(error)
          if (code === DAILY_LIMIT_CODE && remainingToday) {
            showToast(
              i18n.t('toast.servicePackage.dailyLimit', {
                ns: 'toast',
                count: remainingToday,
              }),
              'error',
            )
          } else if (code === FEATURE_LOCKED_CODE) {
            showToast('toast.servicePackage.useLocked', 'error')
          } else if (code) {
            showErrorToast(code)
          } else {
            showToast('toast.requestFailed', 'error')
          }
          return false
        }
      }
      // .finally luôn chạy sau (microtask) ⇒ không xoá ref trước khi gán
      const run = pay().finally(() => {
        inFlightRef.current = null
        setIsPaying(false)
      })
      inFlightRef.current = run
      return run
    },
    [initiate, queryClient, remainingToday],
  )

  return { payWithPackage, isPaying }
}
