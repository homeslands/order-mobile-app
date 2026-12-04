/**
 * Route cũ của hub "Thẻ quà tặng & Xu" — hub đã gộp vào tab "Thẻ quà" (ví
 * xu). Giữ route để link / màn đang nằm trong stack không gãy: chuyển về tab.
 * Màn này ở root stack — về tab bằng dismissTo (push / replace dựng thêm bộ
 * tab).
 */
import { useRouter } from 'expo-router'
import { useEffect } from 'react'

export default function GiftCardHubRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.dismissTo(
      '/(tabs)/gift-card' as Parameters<typeof router.dismissTo>[0],
    )
  }, [router])
  return null
}
