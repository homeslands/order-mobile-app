import i18n from '@/i18n'
import { extractStatusCode } from '@/lib/global-error-gate'
import { errorCodes } from '@/utils/toast'

/**
 * Lý do không tạo được mã QR chuyển khoản (mua gói, mua thẻ), luôn kèm số mã
 * BE trả để tra. Không có phản hồi thì tách hết giờ chờ và mất mạng.
 */
export function qrErrorText(error: unknown): string {
  const text = (key: string, code?: number) =>
    i18n.t(key, { ns: 'toast', code })
  const { response, code: networkCode } = error as {
    response?: { status?: number }
    code?: string
  }
  // Máy chủ trung gian (502, 504…) trả trang HTML, không có mã trong nội dung
  const code = extractStatusCode(error) ?? response?.status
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
