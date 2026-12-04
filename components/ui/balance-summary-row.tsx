/**
 * Số dư ở màn lịch sử xu / điểm — một dòng gọn trong thẻ trắng: nhãn trái, số
 * + đơn vị phải. Trang chủ đã có thẻ ví to (kèm nút ẩn số), màn lịch sử không
 * lặp lại. Chưa có số: khung chờ khi đang tải, "—" + Thử lại khi lỗi — không 0.
 */
import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Skeleton } from '@/components/ui/skeleton'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { formatPoints } from '@/utils/format'

export const BalanceSummaryRow = memo(function BalanceSummaryRow({
  label,
  value,
  unit,
  loading,
  error,
  onRetry,
  retryLabel,
  isDark,
}: {
  label: string
  value?: number
  unit: string
  loading: boolean
  error: boolean
  onRetry: () => void
  retryLabel: string
  isDark: boolean
}) {
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const primary = isDark ? colors.primary.dark : colors.primary.light
  const hasValue = typeof value === 'number'

  let right: React.ReactNode
  if (hasValue) {
    right = (
      <View style={s.valueRow}>
        <Text
          className="font-sans-bold"
          style={[s.value, { color: textColor }]}
        >
          {formatPoints(value)}
        </Text>
        <Text style={[s.unit, { color: subColor }]}>{unit}</Text>
      </View>
    )
  } else if (loading) {
    right = (
      <Skeleton
        testID="balance-summary-skeleton"
        style={[
          s.skeleton,
          { backgroundColor: isDark ? colors.border.dark : colors.gray[200] },
        ]}
      />
    )
  } else if (error) {
    right = (
      <View style={s.valueRow}>
        <Text style={[s.value, { color: subColor }]}>—</Text>
        <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button">
          <Text
            className="font-sans-semibold"
            style={[s.unit, { color: primary }]}
          >
            {retryLabel}
          </Text>
        </Pressable>
      </View>
    )
  } else {
    right = <Text style={[s.value, { color: subColor }]}>—</Text>
  }

  return (
    <View
      style={[
        s.row,
        {
          backgroundColor: isDark ? colors.card.dark : colors.card.light,
          borderWidth: isDark ? 1 : 0,
          borderColor: colors.border.dark,
        },
      ]}
    >
      <Text style={[s.label, { color: subColor }]}>{label}</Text>
      {right}
    </View>
  )
})

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  label: { fontSize: 14 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  value: { fontSize: 18, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 14 },
  skeleton: { width: 96, height: 20, borderRadius: 6 },
})
