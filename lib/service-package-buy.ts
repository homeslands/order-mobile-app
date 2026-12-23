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

/** Mã QR còn dùng được của đơn; QR đã huỷ (vd. trả xu không thành) thì bỏ. */
export const livePackageQr = (
  order: Pick<IServicePackageOrder, 'payment'> | undefined,
): string | undefined =>
  order?.payment?.statusCode === paymentStatus.CANCELLED
    ? undefined
    : order?.payment?.qrCode || undefined

/**
 * Lý do không tạo được mã QR, luôn kèm số mã BE trả để tra. `null` = BE báo
 * thành công mà đơn không có mã: ngân hàng không trả ảnh, BE giữ thanh toán
 * rỗng đó nên tạo lại cũng vô ích ⇒ mời trả xu hoặc huỷ đơn mua lại.
 */
export function packageQrErrorText(error: unknown): string {
  const text = (key: string, code?: number) =>
    i18n.t(key, { ns: 'toast', code })
  if (error === null) return text('toast.servicePackageBuy.qrNoImage')
  const { response, code: networkCode } = error as {
    response?: { status?: number }
    code?: string
  }
  // Máy chủ trung gian (502, 504…) trả trang HTML, không có mã trong nội dung
  const code = extractStatusCode(error) ?? response?.status
  if (code === ERR_FEATURE_LOCKED) {
    return text('toast.servicePackageBuy.saleLocked')
  }
  if (!code) {
    return text(
      networkCode === 'ECONNABORTED' || networkCode === 'ETIMEDOUT'
        ? 'toast.servicePackageBuy.qrTimeout'
        : 'toast.servicePackageBuy.qrOffline',
    )
  }
  const reason = text(errorCodes[code] ?? 'toast.initiateQrCodeFail')
  return `${reason} ${text('toast.servicePackageBuy.errorCode', code)}`
}

/** Báo lỗi tạo mã QR — không để rơi về "Yêu cầu thất bại". */
export function toastPackageQrError(
  error: unknown,
  queryClient: QueryClient,
): void {
  if (extractStatusCode(error) === ERR_FEATURE_LOCKED) {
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
