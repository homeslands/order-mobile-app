import { memo, useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import {
  SEASONAL_EFFECT_COLORS,
  SEASONAL_HERO_HEIGHT,
} from '@/constants/seasonal-theme.constant'

import { useEffectActive } from '@/hooks/use-effect-active'

// Thông số port từ `snow()` của bản mẫu (toạ độ canvas 2x đã chia đôi).
const FLAKE_COUNT = 30
const LOOP_MS = 24000
const MARGIN = 6
const TRAVEL = SEASONAL_HERO_HEIGHT + MARGIN * 2
const SWAY_PX = 14
const SWAY_CYCLES = 4
const TWO_PI = Math.PI * 2

interface Flake {
  x: number
  y0: number
  size: number
  laps: number
  phase: number
}

// Giả ngẫu nhiên cố định: cùng một bộ hạt mỗi lần render.
const rand = (i: number, salt: number) => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return v - Math.floor(v)
}

const FLAKES: Flake[] = Array.from({ length: FLAKE_COUNT }, (_, i) => ({
  x: rand(i, 1) * 100,
  y0: rand(i, 2) * TRAVEL,
  size: 1.6 + rand(i, 3) * 3, // đường kính = 2 × bán kính (0,8–2,3)
  // số vòng nguyên mỗi chu kỳ → vòng lặp liền mạch; ~12–37 px/s như bản mẫu
  laps: 1 + Math.floor(rand(i, 4) * 3),
  phase: rand(i, 5) * TWO_PI,
}))

const FlakeDot = memo(function FlakeDot({
  clock,
  flake,
}: {
  clock: SharedValue<number>
  flake: Flake
}) {
  const style = useAnimatedStyle(() => {
    const c = clock.value
    const y = ((flake.y0 + c * flake.laps * TRAVEL) % TRAVEL) - MARGIN
    const x = Math.sin(c * SWAY_CYCLES * TWO_PI + flake.phase) * SWAY_PX
    return { transform: [{ translateX: x }, { translateY: y }] }
  })

  return (
    <Animated.View
      style={[
        styles.flake,
        {
          left: `${flake.x}%`,
          width: flake.size,
          height: flake.size,
          borderRadius: flake.size / 2,
        },
        style,
      ]}
    />
  )
})

export const SnowEffect = memo(function SnowEffect() {
  const clock = useSharedValue(0)
  const active = useEffectActive()

  useEffect(() => {
    if (!active) return
    // Mọi đại lượng tuần hoàn theo chu kỳ 1 nên lặp c → c + 1 là liền mạch
    // và tiếp tục được từ vị trí hiện tại sau khi tạm dừng.
    const from = clock.value
    clock.value = withRepeat(
      withTiming(from + 1, { duration: LOOP_MS, easing: Easing.linear }),
      -1,
      false,
    )
    return () => cancelAnimation(clock)
  }, [active, clock])

  return (
    <Animated.View
      testID="snow-effect"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {FLAKES.map((flake, i) => (
        <FlakeDot key={i} clock={clock} flake={flake} />
      ))}
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  flake: {
    position: 'absolute',
    top: 0,
    opacity: 0.9,
    backgroundColor: SEASONAL_EFFECT_COLORS.snow,
  },
})
