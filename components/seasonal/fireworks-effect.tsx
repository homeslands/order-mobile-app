import { memo, useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

import { SEASONAL_EFFECT_COLORS } from '@/constants/seasonal-theme.constant'

import { useEffectActive } from '@/hooks/use-effect-active'

// Thông số port từ `fire()` của bản mẫu: [x, y (tỉ lệ khung), trễ ms]. Bản mẫu
// 50 hạt/chùm; giảm còn 28 để tổng ≤ ~150 view động.
const BURSTS: readonly [number, number, number][] = [
  [0.22, 0.3, 0],
  [0.7, 0.24, 300],
  [0.48, 0.16, 650],
  [0.32, 0.44, 1000],
  [0.76, 0.4, 1300],
]
const PARTICLES_PER_BURST = 28
const BURST_MS = 1400 // 1/0,012 khung ≈ 83 khung ≈ 1,4 s
const FRAMES = 84
const DRAG = 0.985
const GRAVITY = 0.05
const SIZE = 2.3
const TWO_PI = Math.PI * 2
const LAST_END_MS = BURSTS[BURSTS.length - 1][2] + BURST_MS

interface Spark {
  cos: number
  sin: number
  speed: number
}

const rand = (i: number) => {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453
  return v - Math.floor(v)
}

const SPARKS: Spark[] = Array.from({ length: PARTICLES_PER_BURST }, (_, i) => {
  const a = (i / PARTICLES_PER_BURST) * TWO_PI
  return { cos: Math.cos(a), sin: Math.sin(a), speed: 2 + rand(i) * 3 }
})

const SparkDot = memo(function SparkDot({
  progress,
  spark,
  color,
}: {
  progress: SharedValue<number>
  spark: Spark
  color: string
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.value
    const t = p * FRAMES
    // quãng đường khi vận tốc suy giảm theo DRAG mỗi khung (canvas 2x → /2)
    const dist = (spark.speed * (1 - Math.pow(DRAG, t))) / (1 - DRAG) / 2
    const fall = (0.5 * GRAVITY * t * t) / 2
    return {
      opacity: p <= 0 ? 0 : 1 - p,
      transform: [
        { translateX: spark.cos * dist },
        { translateY: spark.sin * dist + fall },
      ],
    }
  })

  return (
    <Animated.View style={[styles.spark, { backgroundColor: color }, style]} />
  )
})

const Burst = memo(function Burst({
  x,
  y,
  delay,
  color,
  active,
}: {
  x: number
  y: number
  delay: number
  color: string
  active: boolean
}) {
  const progress = useSharedValue(0)

  useEffect(() => {
    if (!active) return
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: BURST_MS, easing: Easing.linear }),
    )
    return () => cancelAnimation(progress)
  }, [active, delay, progress])

  return (
    <Animated.View
      style={[styles.burst, { left: `${x * 100}%`, top: `${y * 100}%` }]}
    >
      {SPARKS.map((spark, i) => (
        <SparkDot key={i} progress={progress} spark={spark} color={color} />
      ))}
    </Animated.View>
  )
})

export const FireworksEffect = memo(function FireworksEffect({
  onDone,
}: {
  onDone: () => void
}) {
  const active = useEffectActive()

  useEffect(() => {
    // Mất focus / ra nền giữa chừng thì kết thúc luôn (chỉ phát một lần/ngày).
    if (!active) {
      onDone()
      return
    }
    const timer = setTimeout(onDone, LAST_END_MS + 100)
    return () => clearTimeout(timer)
  }, [active, onDone])

  return (
    <Animated.View
      testID="fireworks-effect"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {BURSTS.map(([x, y, delay], i) => (
        <Burst
          key={i}
          x={x}
          y={y}
          delay={delay}
          active={active}
          color={
            SEASONAL_EFFECT_COLORS.fireworks[
              i % SEASONAL_EFFECT_COLORS.fireworks.length
            ]
          }
        />
      ))}
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  burst: { position: 'absolute', width: 0, height: 0 },
  spark: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
  },
})
