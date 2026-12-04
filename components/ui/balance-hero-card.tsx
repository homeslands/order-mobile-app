/**
 * Thẻ số dư gradient màu chính — dùng chung cho tab Thẻ quà (ví xu), ví xu
 * đầy đủ và điểm tích luỹ, như thẻ Xu ở Home. Nhãn + nút ẩn / hiện, con số
 * kèm đơn vị, một dòng gợi ý; chưa tải được thì "—" + Thử lại (không 0 giả).
 */
import { LinearGradient } from 'expo-linear-gradient'
import { Eye, EyeOff } from 'lucide-react-native'
import { memo, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
  type ViewStyle,
} from 'react-native'

import { formatLoadedValue } from '@/components/ui/query-error-state'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { formatPoints } from '@/utils/format'

interface BalanceHeroCardProps {
  label: string
  /** undefined = chưa tải được — hiện "—". */
  value?: number
  unit: string
  hint?: string
  toggleLabel: string
  loading: boolean
  error: boolean
  onRetry: () => void
  style?: ViewStyle
}

const WHITE = colors.white.light
// Lớp trắng mờ trên nền màu chính (hậu tố alpha trên token trắng)
const WHITE_SOFT = `${WHITE}33`
const WHITE_DIM = `${WHITE}E6`

export const BalanceHeroCard = memo(function BalanceHeroCard({
  label,
  value,
  unit,
  hint,
  toggleLabel,
  loading,
  error,
  onRetry,
  style,
}: BalanceHeroCardProps) {
  const { t: tCommon } = useTranslation('common')
  const isDark = useColorScheme() === 'dark'
  const [visible, setVisible] = useState(true)
  const toggle = useCallback(() => setVisible((v) => !v), [])

  // Như thẻ Xu ở Home: gradient sáng → đậm, chế độ tối nền đặc
  const gradient = isDark
    ? ([colors.primary.dark, colors.primary.dark] as const)
    : ([colors.primary.light, colors.primary.dark] as const)

  return (
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[s.hero, style]}
    >
      <View style={s.labelRow}>
        <Text className="font-sans-medium" style={s.label}>
          {label}
        </Text>
        <Pressable
          onPress={toggle}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel={toggleLabel}
        >
          {visible ? (
            <Eye size={16} color={WHITE_DIM} />
          ) : (
            <EyeOff size={16} color={WHITE_DIM} />
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={[s.skeleton, { backgroundColor: WHITE_SOFT }]} />
      ) : (
        <View style={s.valueRow}>
          <Text className="font-sans-bold" style={s.value}>
            {visible ? formatLoadedValue(value, formatPoints) : '••••••'}
          </Text>
          {visible && value !== undefined && (
            <Text className="font-sans-semibold" style={s.unit}>
              {unit}
            </Text>
          )}
        </View>
      )}

      {error && value === undefined ? (
        <Pressable
          onPress={onRetry}
          hitSlop={8}
          accessibilityRole="button"
          style={[s.retry, { backgroundColor: WHITE_SOFT }]}
        >
          <Text className="font-sans-semibold" style={s.retryText}>
            {tCommon('common.loadError.retry')}
          </Text>
        </Pressable>
      ) : hint ? (
        <Text className="font-sans" style={s.hint}>
          {hint}
        </Text>
      ) : null}
    </LinearGradient>
  )
})

const s = StyleSheet.create({
  hero: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 14, color: WHITE_DIM },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 6,
  },
  value: {
    fontSize: 32,
    color: WHITE,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 15, color: WHITE_DIM },
  skeleton: { height: 38, width: 160, borderRadius: 10, marginTop: 6 },
  hint: { fontSize: 13, color: WHITE_DIM, marginTop: 4 },
  retry: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  retryText: { fontSize: 13, color: WHITE },
})
