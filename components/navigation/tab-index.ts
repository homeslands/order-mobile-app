/**
 * Vị trí ô đang chọn trên thanh tab tự vẽ — thứ tự khớp danh sách mục của
 * `AnimatedTabBar` (Trang chủ, Thực đơn, Tài khoản). -1 khi đang ở route không
 * thuộc tab nào (giỏ, sửa đơn, thanh toán…): viên chỉ báo giữ chỗ cũ.
 */
export type TabActiveState = {
  isHomeActive: boolean
  isMenuActive: boolean
  isProfileActive: boolean
}

export function activeTabIndex(s: TabActiveState): number {
  if (s.isHomeActive) return 0
  if (s.isMenuActive) return 1
  if (s.isProfileActive) return 2
  return -1
}
