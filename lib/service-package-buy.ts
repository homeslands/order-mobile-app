import type { QueryClient } from '@tanstack/react-query'

import { cancelMyServicePackageOrder, getMyServicePackageOrder } from '@/api'
import { paymentStatus, QUERYKEY, SystemLockFeatureGroup } from '@/constants'
import { extractStatusCode } from '@/lib/global-error-gate'
import { ServicePackageOrderStatus } from '@/types'
import type { IServicePackageOrder } from '@/types'
import { showErrorToast, showToast } from '@/utils/toast'

const ERR_FEATURE_LOCKED = 1010040

/** Tiền đã tới, kể cả khi đơn mua gói chưa kịp chuyển sang hoàn tất. */
export const isPackagePaymentReceived = (
  order: Pick<IServicePackageOrder, 'payment'> | undefined,
): boolean => order?.payment?.statusCode === paymentStatus.COMPLETED

/**
 * Báo lỗi của luồng mua gói. 1010040 ở đây là cờ SALE (lời chung của mã này
 * nói về DÙNG gói) ⇒ lời riêng, và tải lại cờ để nút mua tự ẩn.
 */
export function toastPackageBuyError(
  error: unknown,
  queryClient: QueryClient,
): void {
  const code = extractStatusCode(error)
  if (code === ERR_FEATURE_LOCKED) {
    showToast('toast.servicePackageBuy.saleLocked', 'error')
    void queryClient.invalidateQueries({
      queryKey: [
        QUERYKEY.systemFeatureFlagsByGroup,
        SystemLockFeatureGroup.SERVICE_PACKAGE,
      ],
    })
  } else if (code) showErrorToast(code)
  else showToast('toast.requestFailed', 'error')
}

/**
 * Huỷ đơn mua gói, nhưng hỏi lại đơn trước: BE huỷ không khoá đơn nên lệnh
 * huỷ có thể đè lên đơn vừa trả xong.
 * - `cancelled`: đã huỷ
 * - `received`: tiền đã tới, đơn đang xử lý — không huỷ
 * - `changed`: đơn không còn chờ (hoàn tất / đã huỷ) — không huỷ
 * - `failed`: không hỏi được đơn hoặc huỷ lỗi, đã toast
 */
export async function cancelUnpaidPackageOrder(
  slug: string,
  queryClient: QueryClient,
): Promise<'cancelled' | 'received' | 'changed' | 'failed'> {
  let order: IServicePackageOrder
  try {
    order = (await getMyServicePackageOrder(slug)).result
  } catch {
    showToast('toast.requestFailed', 'error')
    return 'failed'
  }
  if (order.status !== ServicePackageOrderStatus.PENDING) return 'changed'
  if (isPackagePaymentReceived(order)) return 'received'
  try {
    await cancelMyServicePackageOrder(slug)
    return 'cancelled'
  } catch (error) {
    toastPackageBuyError(error, queryClient)
    return 'failed'
  }
}
