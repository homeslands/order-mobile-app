import { useIsFocused } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import { memo, useState } from 'react'
import {
  runOnJS,
  useAnimatedReaction,
  type SharedValue,
} from 'react-native-reanimated'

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

  if (!focused || !overScene) return null
  return <StatusBar style="light" />
})
