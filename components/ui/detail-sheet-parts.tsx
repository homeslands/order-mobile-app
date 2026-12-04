/**
 * Khối dùng chung của sheet chi tiết giao dịch (điểm tích luỹ, xu) — khớp
 * dòng danh sách mới (RecentListSection / InsetListItem):
 * - DetailHero: vòng icon trung tính (như dòng danh sách), nhãn loại, số có
 *   dấu mang màu loại, dòng phụ
 * - DetailGroup: nhóm thông tin là một thẻ trắng (viền ở chế độ tối)
 * - DetailRow: nhãn trái / giá trị phải, kẻ thụt kiểu iOS (không ở dòng đầu)
 * - StatusPill: nhãn trạng thái nền tô nhạt cùng màu chữ
 */
import { type ComponentType, memo, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { txIconTone } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export const DetailHero = memo(function DetailHero({
  Icon,
  color,
  title,
  amount,
  sub,
  isDark = false,
  testID,
}: {
  Icon: ComponentType<{ size?: number; color?: string }>
  /** Màu số tiền (vào xanh, ra màu chữ thường). */
  color: string
  title: string
  amount: string
  sub?: string
  isDark?: boolean
  testID?: string
}) {
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const tone = txIconTone(isDark)
  return (
    <View testID={testID} style={s.hero}>
      <View
        testID={testID ? `${testID}-icon` : undefined}
        style={[s.heroIcon, { backgroundColor: tone.bg }]}
      >
        <Icon size={26} color={tone.fg} />
      </View>
      <Text
        className="font-sans-medium"
        style={[s.heroTitle, { color: textColor }]}
      >
        {title}
      </Text>
      <Text className="font-sans-bold" style={[s.heroAmount, { color }]}>
        {amount}
      </Text>
      {!!sub && <Text style={[s.heroSub, { color: subColor }]}>{sub}</Text>}
    </View>
  )
})

export const DetailGroup = memo(function DetailGroup({
  isDark,
  children,
}: {
  isDark: boolean
  children: ReactNode
}) {
  return (
    <View
      style={[
        s.group,
        {
          backgroundColor: isDark ? colors.card.dark : colors.card.light,
          borderWidth: isDark ? 1 : 0,
          borderColor: isDark ? colors.border.dark : colors.border.light,
        },
      ]}
    >
      {children}
    </View>
  )
})

export const DetailRow = memo(function DetailRow({
  label,
  first = false,
  isDark,
  testID,
  children,
}: {
  label: string
  /** Dòng đầu nhóm — không kẻ phía trên. */
  first?: boolean
  isDark: boolean
  testID?: string
  children: ReactNode
}) {
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const sepColor = isDark ? colors.separator.dark : colors.separator.light
  return (
    <View testID={testID} style={s.row}>
      {!first && (
        <View
          testID={testID ? `${testID}-separator` : undefined}
          style={[s.separator, { backgroundColor: sepColor }]}
        />
      )}
      <Text style={[s.label, { color: subColor }]}>{label}</Text>
      <View style={s.value}>{children}</View>
    </View>
  )
})

export const StatusPill = memo(function StatusPill({
  label,
  color,
  testID,
}: {
  label: string
  color: string
  testID?: string
}) {
  return (
    <View testID={testID} style={[s.pill, { backgroundColor: `${color}1F` }]}>
      <Text className="font-sans-semibold" style={[s.pillText, { color }]}>
        {label}
      </Text>
    </View>
  )
})

const ROW_PAD = 16

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, paddingTop: 8, paddingBottom: 20 },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroTitle: { fontSize: 15 },
  heroAmount: {
    fontSize: 30,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  heroSub: { fontSize: 13 },
  group: { borderRadius: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: ROW_PAD,
    paddingVertical: 14,
    gap: 12,
  },
  // Kẻ kiểu iOS: thụt từ lề chữ
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: ROW_PAD,
    height: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 14 },
  value: { flexShrink: 1, alignItems: 'flex-end' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12 },
})
