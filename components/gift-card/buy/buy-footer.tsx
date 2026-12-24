/**
 * Chân màn Nạp xu / Tặng xu — luôn hiện: tổng tiền + một dòng tóm tắt, nút
 * "Tiếp tục" (mờ tới khi đủ điều kiện).
 */
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { formatCurrency } from '@/utils/format'

interface BuyFooterProps {
  total: number
  summary: string
  disabled: boolean
  loading: boolean
  onContinue: () => void
  primaryColor?: string
  /** Chữ trên nút; mặc định "Tiếp tục". */
  label?: string
}

export const BuyFooter = memo(function BuyFooter({
  total,
  summary,
  disabled,
  loading,
  onContinue,
  primaryColor,
  label,
}: BuyFooterProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const primary =
    primaryColor ?? (isDark ? colors.primary.dark : colors.primary.light)
  const bg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const off = disabled || loading

  return (
    <View
      style={[
        s.bar,
        {
          backgroundColor: bg,
          borderTopColor: border,
          paddingBottom: bottom + 12,
        },
      ]}
    >
      <View style={s.info}>
        <Text style={[s.label, { color: subColor }]}>
          {t('buy.totalLabel')}
        </Text>
        <Text
          className="font-sans-bold"
          style={[s.total, { color: textColor }]}
        >
          {formatCurrency(total)}
        </Text>
        {!!summary && (
          <Text style={[s.summary, { color: subColor }]} numberOfLines={1}>
            {summary}
          </Text>
        )}
      </View>
      <TouchableOpacity
        testID="buy-continue"
        onPress={() => {
          if (!off) onContinue()
        }}
        disabled={off}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityState={{ disabled: off }}
        style={[s.btn, { backgroundColor: primary }, off && s.off]}
      >
        {loading ? (
          <ActivityIndicator color={colors.white.light} />
        ) : (
          <Text className="font-sans-bold" style={s.btnText}>
            {label ?? t('buy.continue')}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
})

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  info: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontSize: 12 },
  total: { fontSize: 20 },
  summary: { fontSize: 13 },
  btn: {
    minWidth: 128,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  off: { opacity: 0.4 },
  btnText: { color: colors.white.light, fontSize: 15 },
})
