import { useIsFocused } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import { memo, useEffect, useState } from 'react'
import { Platform } from 'react-native'
import {
  runOnJS,
  useAnimatedReaction,
  type SharedValue,
} from 'react-native-reanimated'

import { useHomeStatusBarStore } from '@/stores/home-status-bar.store'

/**
 * Chữ thanh trạng thái sáng khi cảnh lễ hội nằm dưới giờ/pin (spec §6.3).
 * Ghi đè StatusBar chung của app chỉ khi Home đang focus và lớp nền thanh
 * trạng thái chưa đục hẳn; gỡ ra là app tự về kiểu thường (StatusBar xếp
 * chồng theo thứ tự mount).
 *
 * `threshold` = vị trí cuộn mà lớp nền thanh trạng thái đạt độ đục 1.
 */
export const SeasonalStatusBar = memo(function SeasonalStatusBar({
  scrollY,
  threshold,
}: {
  scrollY: SharedValue<number>
  threshold: number
}) {
  const focused = useIsFocused()
  const [overScene, setOverScene] = useState(true)

  useAnimatedReaction(
    () => scrollY.value < threshold,
    (cur, prev) => {
      // runOnJS: kiểu thanh trạng thái là prop React của StatusBar nên phải
      // đổi state ở JS; chỉ gọi khi qua ngưỡng, không phải mỗi khung hình.
      if (cur !== prev) runOnJS(setOverScene)(cur)
    },
    [threshold],
  )

  // Android: native stack (react-native-screens) đặt kiểu thanh trạng thái theo
  // option `statusBarStyle` của màn trong stack gốc và đè <StatusBar> bên
  // dưới — báo qua store để stack gốc đè riêng màn (tabs), thôi thì về theo
  // theme. iOS: <StatusBar> là đủ, không đụng stack.
  const setLightOverScene = useHomeStatusBarStore((s) => s.setLightOverScene)
  const light = focused && overScene
  useEffect(() => {
    if (Platform.OS !== 'android') return
    setLightOverScene(light)
    return () => setLightOverScene(false)
  }, [light, setLightOverScene])

  if (!light) return null
  return <StatusBar style="light" />
})
