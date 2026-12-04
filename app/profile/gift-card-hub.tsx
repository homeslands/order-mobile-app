/**
 * Route cũ của hub "Thẻ quà tặng & Xu". Hub → tab Thẻ quà → nay tab đã bỏ, ví
 * xu ở Trang chủ. Giữ route để link / màn đang nằm trong stack không gãy:
 * chuyển về Trang chủ. Màn này ở root stack — về tab bằng dismissTo.
 */
import { useRouter } from 'expo-router'
import { useEffect } from 'react'

export default function GiftCardHubRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.dismissTo('/(tabs)/home')
  }, [router])
  return null
}
