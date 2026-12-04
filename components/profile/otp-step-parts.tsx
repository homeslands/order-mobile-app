/**
 * Mảnh dùng chung của màn xác minh (email, số điện thoại):
 * - OtpHero: vòng icon trung tính + tiêu đề lớn + mô tả (kiểu app ngân hàng).
 * - ResendLine: "Không nhận được mã?" + đang chờ thì đếm giây, hết chờ thành
 *   link gửi lại (thay nút xám to).
 */
import { type ComponentType, memo, type ReactNode } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'

import { txIconTone } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export const OtpHero = memo(function OtpHero({
  Icon,
  title,
  isDark,
  children,
}: {
  Icon: ComponentType<{ size?: number; color?: string }>
  title: string
  isDark: boolean
  children: ReactNode
}) {
  const tone = txIconTone(isDark)
  return (
    <View style={s.hero}>
      <View style={[s.heroDot, { backgroundColor: tone.bg }]}>
        <Icon size={26} color={tone.fg} />
      </View>
      <Text
        className="font-sans-bold"
        style={[
          s.heroTitle,
          { color: isDark ? colors.foreground.dark : colors.foreground.light },
        ]}
      >
        {title}
      </Text>
      {children}
    </View>
  )
})

export const ResendLine = memo(function ResendLine({
  noCodeLabel,
  resendLabel,
  waitLabel,
  canResend,
  isResending,
  onResend,
  isDark,
}: {
  noCodeLabel: string
  resendLabel: string
  /** Chữ khi còn phải chờ, vd. "Gửi lại sau 45s". */
  waitLabel: string
  canResend: boolean
  isResending: boolean
  onResend: () => void
  isDark: boolean
}) {
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const primary = isDark ? colors.primary.dark : colors.primary.light
  return (
    <View style={s.resendRow}>
      <Text style={[s.body, { color: subColor }]}>{noCodeLabel}</Text>
      {isResending ? (
        <ActivityIndicator size="small" color={primary} />
      ) : canResend ? (
        <TouchableOpacity
          onPress={onResend}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text
            className="font-sans-semibold"
            style={[s.body, { color: primary }]}
          >
            {resendLabel}
          </Text>
        </TouchableOpacity>
      ) : (
        <Text style={[s.body, { color: subColor }]}>{waitLabel}</Text>
      )}
    </View>
  )
})

export const otpStyles = StyleSheet.create({
  body: { fontSize: 14 },
  small: { fontSize: 12 },
  center: { textAlign: 'center' },
  sentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  card: { borderRadius: 16, padding: 16, gap: 8 },
})

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, marginBottom: 8 },
  heroDot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  heroTitle: { fontSize: 18 },
  body: { fontSize: 14 },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
})
