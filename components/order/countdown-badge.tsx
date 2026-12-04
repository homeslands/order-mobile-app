/**
 * Huy hiệu đếm ngược hạn của đơn (15 phút) — góc phải header màn Thanh toán
 * và màn Sửa đơn. Cam khi còn thời gian, đỏ khi còn dưới 1 phút; chạy trên
 * UI thread (useAnimatedCountdown).
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useColorScheme } from 'react-native'
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
} from 'react-native-reanimated'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { useAnimatedCountdown } from '@/hooks/use-animated-countdown'

/** 15 phút — theo tài liệu payment-expiration-calculation */
export const ORDER_TIMEOUT_SECONDS = 900

function computePaymentRemaining(startTime: string): number {
  const elapsed = Math.floor(
    (Date.now() - new Date(startTime).getTime()) / 1000,
  )
  return Math.max(0, ORDER_TIMEOUT_SECONDS - elapsed)
}

function formatCountdown(sec: number): string {
  if (sec <= 0) return 'Hết hạn'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

export const CountdownBadge = memo(function CountdownBadge({
  startTime,
  onExpire,
}: {
  startTime: string
  onExpire?: () => void
}) {
  const { t: tPayment } = useTranslation('payment')
  const isDark = useColorScheme() === 'dark'
  const onExpireRef = useRef(onExpire)
  useEffect(() => {
    onExpireRef.current = onExpire
  })

  // Convert startTime → expiresAt for the hook
  const expiresAt = useMemo(() => {
    const d = new Date(startTime)
    d.setSeconds(d.getSeconds() + ORDER_TIMEOUT_SECONDS)
    return d.toISOString()
  }, [startTime])

  // SharedValue — updates via setInterval, drives both text and color
  const secondsShared = useAnimatedCountdown({ expiresAt })

  // Handle already-expired on mount
  useEffect(() => {
    if (computePaymentRemaining(startTime) <= 0) onExpireRef.current?.()
  }, [startTime])

  // Initialize text from startTime directly to avoid 0-value flash
  const [displayText, setDisplayText] = useState(() =>
    formatCountdown(computePaymentRemaining(startTime)),
  )

  const fireExpire = useCallback(() => {
    onExpireRef.current?.()
  }, [])
  const updateText = useCallback(
    (sec: number) => {
      setDisplayText(
        sec > 0 ? formatCountdown(sec) : tPayment('countdown.expired'),
      )
    },
    [tPayment],
  )

  // Single reaction: update text + fire expiry when countdown hits 0
  useAnimatedReaction(
    () => secondsShared.value,
    (current, previous) => {
      runOnJS(updateText)(current)
      if (current === 0 && previous !== null && previous > 0) {
        runOnJS(fireExpire)()
      }
    },
  )

  // Background color + visibility reactive on UI thread
  const pillStyle = useAnimatedStyle(
    () => ({
      backgroundColor:
        secondsShared.value <= 60
          ? isDark
            ? colors.destructive.dark
            : colors.destructive.light
          : colors.warning.light,
      opacity: secondsShared.value > 0 ? 1 : 0,
    }),
    [isDark],
  )

  return (
    <Animated.View style={[cds.pill, cds.shadow, pillStyle]}>
      <Text style={cds.text}>{displayText}</Text>
    </Animated.View>
  )
})

const cds = StyleSheet.create({
  pill: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white.light,
    letterSpacing: 0.5,
    textAlign: 'center',
    padding: 0,
  },
  shadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
})
