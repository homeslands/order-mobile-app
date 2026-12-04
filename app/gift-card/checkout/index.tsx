/**
 * Route cũ của màn thanh toán giỏ thẻ — giỏ thẻ đã bỏ (Đợt 3): chọn mệnh giá
 * và tạo đơn nằm ở màn Nạp xu / Tặng xu. Giữ route để link / màn cũ không
 * gãy: chuyển về Nạp xu.
 */
import { type Href, Redirect } from 'expo-router'

export default function GiftCardCheckoutRedirect() {
  return <Redirect href={'/gift-card/buy?intent=self' as Href} />
}
