/**
 * Lõi đăng xuất dùng chung — một chỗ duy nhất dọn phiên của tài khoản.
 *
 * Gọi từ: `useLogout` (tab Tài khoản, màn đăng ký), xoá tài khoản ở Cài đặt.
 * Hết phiên đi đường `expireSession` (lib/auth/session-expiry.ts) và dùng
 * chung phần dọn dữ liệu `clearAccountData`. Trước đây
 * bốn bản chép tay lệch nhau và chỉ dọn cache điểm — tài khoản đăng nhập sau
 * trên cùng máy có thể thấy dữ liệu / tạo đơn dưới tên tài khoản trước.
 *
 * Giỏ đặt món (persist): giữ các món, gỡ chủ đơn + voucher, xoá nháp thanh
 * toán / sửa đơn (người dùng chốt). Riêng giỏ gói thì bỏ hẳn. Luồng điền chủ đơn sẵn có chỉ điền khi
 * trống nên đăng nhập lại tự lấy tài khoản mới.
 */
import type { QueryKey } from '@tanstack/react-query'

import { OrderFlowStep } from '@/constants/order-flow.constant'
import { QUERYKEY } from '@/constants/query.constant'
import { loadFcmTokenManager } from '@/lib/load-fcm-token-manager'
import { queryClient } from '@/lib/query-client'
import { useAuthStore, useOrderFlowStore, useUserStore } from '@/stores'
import { useNotificationStore } from '@/stores/notification.store'
import { resetHttpState } from '@/utils/http'

/** Chờ gỡ FCM tối đa — mạng chậm không được treo thao tác đăng xuất. */
const FCM_TIMEOUT_MS = 3000

/**
 * Tiền tố key của mọi query gắn tài khoản (rà `queryKey:` trong hooks/).
 * Thực đơn, banner, chi nhánh… là dữ liệu chung — giữ lại.
 * `QUERYKEY.profile` là mảng nên `[QUERYKEY.profile]` (số dư xu) khác `['profile']` (hồ sơ).
 */
export const USER_SCOPED_QUERY_KEYS: readonly QueryKey[] = [
  [QUERYKEY.profile],
  ['profile'],
  [QUERYKEY.loyaltyPoints],
  [QUERYKEY.pointTransactions],
  [QUERYKEY.servicePackages],
  [QUERYKEY.cardOrder],
  [QUERYKEY.userGiftCards],
  [QUERYKEY.giftCardDetail],
  [QUERYKEY.vouchersForOrder],
  // Voucher riêng tra bằng token tài khoản ('private'); bản 'public' cũng xoá —
  // tải lại rẻ, đỡ phải tách key
  [QUERYKEY.specificVoucher],
  ['notifications'],
  ['orders'],
  ['order'],
  ['order-invoice'],
]

/**
 * Phần đồng bộ của việc dọn phiên: dữ liệu gắn tài khoản trên máy. Dùng chung
 * với hết phiên (`expireSession`, lib/auth/session-expiry.ts) — ở đó khi phiên
 * chết giữa chừng thì giao diện (sheet đăng nhập lại) mới xoá userInfo, nên
 * cho giữ lại bằng `keepUserInfo`.
 */
export function clearAccountData(opts: { keepUserInfo: boolean }): void {
  const user = useUserStore.getState()
  // Mã xác minh đang chờ lưu trên máy — không để lọt sang tài khoản sau
  user.setEmailVerificationStatus(null)
  user.setPhoneNumberVerificationStatus(null)
  if (!opts.keepUserInfo) user.removeUserInfo()

  for (const queryKey of USER_SCOPED_QUERY_KEYS) {
    queryClient.removeQueries({ queryKey })
  }

  const order = useOrderFlowStore.getState()
  // Giỏ gói gắn với gói của tài khoản này — tài khoản sau không trả được, và
  // hook dọn giỏ gói cũ chỉ chạy khi đã đăng nhập ⇒ bỏ hẳn giỏ.
  if (order.orderingData?.servicePackageSlug) order.clearOrderingData()
  order.removeOrderingCustomer()
  order.removeOrderingVoucher()
  order.clearPaymentData()
  order.clearUpdatingData()
  if (order.currentStep === OrderFlowStep.PAYMENT) {
    order.setCurrentStep(OrderFlowStep.ORDERING)
  }
}

export async function endSession(opts: { awaitFcm: boolean }): Promise<void> {
  resetHttpState()
  // Đọc device token TRƯỚC removeUserInfo() — xoá trước thì bước gỡ đọc phải
  // null và bỏ qua huỷ đăng ký với server.
  const token = useUserStore.getState().deviceToken ?? undefined
  const cleanup = loadFcmTokenManager()
    .then(({ cleanupTokenOnLogout }) => cleanupTokenOnLogout(token))
    .catch(() => {})
  if (opts.awaitFcm) {
    await Promise.race([
      cleanup,
      new Promise<void>((r) => setTimeout(r, FCM_TIMEOUT_MS)),
    ])
  }

  useNotificationStore.getState().clearAll()
  useAuthStore.getState().setLogout()
  clearAccountData({ keepUserInfo: false })
}
