/**
 * `/gift-card` — trước là tab Thẻ quà (ví xu). Tab đã bỏ, ví xu ở Trang chủ:
 * giữ đường dẫn để link / thông báo cũ không ra màn trắng.
 *
 * Màn ở root stack → về tab bằng dismissTo (POP_TO), không dùng Redirect
 * (replace): app đang chạy thì replace dựng thêm một bộ tab, vuốt back lộ bộ
 * cũ. POP_TO lùi về bộ tab đang có; mở app từ đầu thì thay màn hiện tại.
 */
import { useRouter } from 'expo-router'
import { useEffect } from 'react'

export default function GiftCardRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.dismissTo('/(tabs)/home')
  }, [router])
  return null
}
