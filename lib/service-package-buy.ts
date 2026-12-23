import type { QueryClient } from '@tanstack/react-query'

import { cancelMyServicePackageOrder, getMyServicePackageOrder } from '@/api'
import { paymentStatus, QUERYKEY, SystemLockFeatureGroup } from '@/constants'
import i18n from '@/i18n'
import { extractStatusCode } from '@/lib/global-error-gate'
import { ServicePackageOrderStatus } from '@/types'
import type { IServicePackageOrder } from '@/types'
import { errorCodes, showErrorToast, showToast } from '@/utils/toast'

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
 * Lý do không tạo được mã QR: lời riêng của mã lỗi nếu có (103009, 103008…).
 * Mã lạ thì kèm số mã để tra; không có phản hồi (hết giờ chờ ngân hàng, mất
 * mạng) thì mời thử lại.
 */
export function packageQrErrorText(error: unknown): string {
  const code = extractStatusCode(error)
  if (code === ERR_FEATURE_LOCKED) {
    return i18n.t('toast.servicePackageBuy.saleLocked', { ns: 'toast' })
  }
  if (!code) return i18n.t('toast.servicePackageBuy.qrFailed', { ns: 'toast' })
  return errorCodes[code]
    ? i18n.t(errorCodes[code], { ns: 'toast' })
    : i18n.t('toast.servicePackageBuy.qrFailedCode', { ns: 'toast', code })
}

/** Báo lỗi tạo mã QR — không để rơi về "Yêu cầu thất bại". */
export function toastPackageQrError(
  error: unknown,
  queryClient: QueryClient,
): void {
  const code = extractStatusCode(error)
  if (code && (code === ERR_FEATURE_LOCKED || errorCodes[code])) {
    toastPackageBuyError(error, queryClient)
  } else showToast(packageQrErrorText(error), 'error')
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
