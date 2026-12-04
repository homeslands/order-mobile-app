/**
 * Mục "… gần đây" dùng chung — giao dịch xu ở tab ví, đơn hàng ở Home.
 *
 * Theo ngôn ngữ Home: tiêu đề 18 đậm + link màu chính, thẻ trắng phẳng (viền
 * ở chế độ tối, không đổ bóng). Mỗi dòng: vòng icon 36 trung tính (kiểu ví /
 * ngân hàng — icon nói nguồn, màu chỉ ở số tiền / chú thích), tiêu đề + dòng
 * phụ, giá trị (+ chú thích) bên phải; đường kẻ kiểu iOS thụt từ cột chữ.
 * Đủ ba trạng thái: đang tải (khung xám), lỗi + Thử lại, trống.
 */
import { ChevronRight } from 'lucide-react-native'
import { type ComponentType, memo, type ReactNode } from 'react'
import { Pressable, StyleSheet, TouchableOpacity, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export interface RecentListRow {
  key: string
  Icon: ComponentType<{ size?: number; color?: string }>
  title: string
  subtitle?: string
  value: string
  valueColor: string
  /** Dòng nhỏ dưới giá trị (ví dụ trạng thái đơn). */
  caption?: string
  captionColor?: string
  onPress: () => void
}

interface RecentListSectionProps {
  title: string
  seeAllLabel?: string
  onSeeAll?: () => void
  /** Dòng dưới tiêu đề — ví dụ nút gạt Xu / Điểm ở Trang chủ. */
  accessory?: ReactNode
  /** Che số tiền mỗi dòng (nút mắt ở Trang chủ). */
  masked?: boolean
  /** undefined = chưa tải xong / không tải được. */
  rows?: RecentListRow[]
  loading: boolean
  error: boolean
  emptyText: string
  errorText: string
  retryLabel: string
  onRetry: () => void
  isDark: boolean
  /** Tiền tố testID: `<p>-card`, `<p>-row-<i>`, `<p>-dot-<i>`. */
  testIDPrefix: string
}

const ROW_PAD = 16
const DOT = 36
const GAP = 12

/** Vòng icon trung tính dùng chung — dòng danh sách và sheet chi tiết. */
export function txIconTone(isDark: boolean) {
  return {
    bg: isDark ? `${colors.foreground.dark}14` : `${colors.foreground.light}0D`,
    fg: isDark ? colors.gray[300] : colors.gray[700],
  }
}

export const RecentListSection = memo(function RecentListSection({
  title,
  seeAllLabel,
  onSeeAll,
  accessory,
  masked = false,
  rows,
  loading,
  error,
  emptyText,
  errorText,
  retryLabel,
  onRetry,
  isDark,
  testIDPrefix,
}: RecentListSectionProps) {
  const primary = isDark ? colors.primary.dark : colors.primary.light
  const foreground = isDark ? colors.foreground.dark : colors.foreground.light
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  let body: React.ReactNode
  if (rows === undefined && error) {
    body = (
      <View style={s.message}>
        <Text style={[s.messageText, { color: subColor }]}>{errorText}</Text>
        <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button">
          <Text
            className="font-sans-semibold"
            style={[s.retry, { color: primary }]}
          >
            {retryLabel}
          </Text>
        </Pressable>
      </View>
    )
  } else if (rows === undefined || loading) {
    body = [0, 1, 2].map((i) => (
      <SkeletonRow key={i} separator={i > 0} isDark={isDark} />
    ))
  } else if (rows.length === 0) {
    body = (
      <View style={s.message}>
        <Text style={[s.messageText, { color: subColor }]}>{emptyText}</Text>
      </View>
    )
  } else {
    body = rows.map((r, i) => (
      <RecentRow
        key={r.key}
        row={r}
        separator={i > 0}
        isDark={isDark}
        masked={masked}
        testID={`${testIDPrefix}-row-${i}`}
        dotTestID={`${testIDPrefix}-dot-${i}`}
      />
    ))
  }

  return (
    <View style={s.section}>
      <View style={s.header}>
        <Text
          className="font-sans-semibold"
          style={[s.heading, { color: foreground }]}
        >
          {title}
        </Text>
        {onSeeAll && seeAllLabel ? (
          <TouchableOpacity
            onPress={onSeeAll}
            activeOpacity={0.6}
            hitSlop={8}
            accessibilityRole="button"
            style={s.seeAll}
          >
            <Text
              className="font-sans-medium"
              style={[s.seeAllText, { color: primary }]}
            >
              {seeAllLabel}
            </Text>
            <ChevronRight size={14} color={primary} />
          </TouchableOpacity>
        ) : null}
      </View>
      {!!accessory && (
        <View testID={`${testIDPrefix}-accessory`} style={s.accessory}>
          {accessory}
        </View>
      )}
      <View
        testID={`${testIDPrefix}-card`}
        style={[
          s.card,
          {
            backgroundColor: cardBg,
            borderWidth: isDark ? 1 : 0,
            borderColor: border,
          },
        ]}
      >
        {body}
      </View>
    </View>
  )
})

/** Một dòng: chấm icon, tiêu đề + dòng phụ, giá trị (+ chú thích). */
const RecentRow = memo(function RecentRow({
  row: r,
  separator,
  isDark,
  masked = false,
  testID,
  dotTestID,
  separatorTestID,
}: {
  row: RecentListRow
  /** Kẻ kiểu iOS phía trên dòng (không có ở dòng đầu nhóm). */
  separator: boolean
  isDark: boolean
  masked?: boolean
  testID?: string
  dotTestID?: string
  separatorTestID?: string
}) {
  const foreground = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const sepColor = isDark ? colors.separator.dark : colors.separator.light
  const tone = txIconTone(isDark)
  return (
    <TouchableOpacity
      testID={testID}
      onPress={r.onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      style={s.row}
    >
      {separator && (
        <View
          testID={separatorTestID}
          style={[s.separator, { backgroundColor: sepColor }]}
        />
      )}
      <View testID={dotTestID} style={[s.dot, { backgroundColor: tone.bg }]}>
        <r.Icon size={17} color={tone.fg} />
      </View>
      <View style={s.info}>
        <Text
          className="font-sans-medium"
          style={[s.title, { color: foreground }]}
          numberOfLines={1}
        >
          {r.title}
        </Text>
        {!!r.subtitle && (
          <Text style={[s.subtitle, { color: subColor }]} numberOfLines={1}>
            {r.subtitle}
          </Text>
        )}
      </View>
      <View style={s.valueCol}>
        <Text
          className="font-sans-semibold"
          style={[s.value, { color: r.valueColor }]}
        >
          {masked ? MASKED_VALUE : r.value}
        </Text>
        {!!r.caption && (
          <Text style={[s.caption, { color: r.captionColor ?? subColor }]}>
            {r.caption}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  )
})

/**
 * Một dòng của danh sách dài (FlashList) theo kiểu nhóm iOS: các dòng liền
 * nhau thành một thẻ trắng — dòng đầu bo trên, dòng cuối bo dưới, kẻ thụt
 * giữa các dòng. Cùng kiểu dòng với RecentListSection.
 */
export const InsetListItem = memo(function InsetListItem({
  row,
  first,
  last,
  isDark,
  testID,
}: {
  row: RecentListRow
  first: boolean
  last: boolean
  isDark: boolean
  testID?: string
}) {
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const r = first ? RADIUS : 0
  const rb = last ? RADIUS : 0
  return (
    <View
      testID={testID}
      style={[
        s.inset,
        {
          backgroundColor: cardBg,
          borderTopLeftRadius: r,
          borderTopRightRadius: r,
          borderBottomLeftRadius: rb,
          borderBottomRightRadius: rb,
          // Chế độ tối: viền quanh cả nhóm (trái / phải mỗi dòng, trên ở dòng
          // đầu, dưới ở dòng cuối)
          borderColor: border,
          borderLeftWidth: isDark ? 1 : 0,
          borderRightWidth: isDark ? 1 : 0,
          borderTopWidth: isDark && first ? 1 : 0,
          borderBottomWidth: isDark && last ? 1 : 0,
        },
      ]}
    >
      <RecentRow
        row={row}
        separator={!first}
        isDark={isDark}
        testID={testID ? `${testID}-row` : undefined}
        separatorTestID={testID ? `${testID}-separator` : undefined}
      />
    </View>
  )
})

/** Một dòng khung chờ cùng dáng RecentRow: chấm tròn, hai vạch chữ, vạch số. */
const SkeletonRow = memo(function SkeletonRow({
  separator,
  isDark,
  testID,
}: {
  separator: boolean
  isDark: boolean
  testID?: string
}) {
  const bg = isDark ? colors.border.dark : colors.gray[100]
  const sepColor = isDark ? colors.separator.dark : colors.separator.light
  return (
    <View testID={testID} style={s.row}>
      {separator && (
        <View style={[s.separator, { backgroundColor: sepColor }]} />
      )}
      <View style={[s.dot, { backgroundColor: bg }]} />
      <View style={s.info}>
        <View style={[s.skLine, { backgroundColor: bg }]} />
        <View style={[s.skLineShort, { backgroundColor: bg }]} />
      </View>
      <View style={[s.skValue, { backgroundColor: bg }]} />
    </View>
  )
})

/**
 * Khung chờ của danh sách dài (ví xu, điểm tích luỹ): vạch tiêu đề + các dòng
 * gom trong một thẻ trắng — cùng dáng InsetListItem khi đã có dữ liệu.
 */
export const InsetListSkeleton = memo(function InsetListSkeleton({
  rows = 6,
  isDark,
}: {
  rows?: number
  isDark: boolean
}) {
  const bg = isDark ? colors.border.dark : colors.gray[100]
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  return (
    <View style={s.skWrap}>
      <View style={[s.skTitle, { backgroundColor: bg }]} />
      <View
        testID="inset-skeleton-card"
        style={[
          s.card,
          {
            backgroundColor: cardBg,
            borderWidth: isDark ? 1 : 0,
            borderColor: border,
          },
        ]}
      >
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonRow
            key={i}
            separator={i > 0}
            isDark={isDark}
            testID={`inset-skeleton-row-${i}`}
          />
        ))}
      </View>
    </View>
  )
})

/** Tiêu đề danh sách như tiêu đề mục ở Home (18, đậm qua họ font). */
export const ListTitle = memo(function ListTitle({
  title,
  isDark,
}: {
  title: string
  isDark: boolean
}) {
  return (
    <Text
      className="font-sans-semibold"
      style={[
        s.heading,
        s.listTitle,
        { color: isDark ? colors.foreground.dark : colors.foreground.light },
      ]}
    >
      {title}
    </Text>
  )
})

/** Số tiền khi bị che (nút mắt). */
export const MASKED_VALUE = '••••'

/** Chiều cao một dòng (đệm 16 × 2 + hai dòng chữ) — cho FlashList. */
export const INSET_ROW_HEIGHT = 72
const RADIUS = 16

const s = StyleSheet.create({
  section: { marginTop: 24 },
  // Như tiêu đề mục ở Home (app/(tabs)/home.tsx)
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  heading: { fontSize: 18 },
  accessory: {
    paddingHorizontal: 16,
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  listTitle: { paddingHorizontal: 16, marginBottom: 12 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontSize: 14 },
  card: { marginHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  inset: { marginHorizontal: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: ROW_PAD,
    // Góp ý trên máy: chữ nhỏ một nấc + đệm dọc 16 cho dòng đỡ chật
    paddingVertical: 16,
  },
  // Kẻ kiểu iOS: bắt đầu từ cột chữ (sau chấm icon)
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: ROW_PAD + DOT + GAP,
    height: StyleSheet.hairlineWidth,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: 14 },
  subtitle: { fontSize: 12 },
  valueCol: { alignItems: 'flex-end', gap: 3, marginLeft: 4 },
  value: { fontSize: 14 },
  caption: { fontSize: 11 },
  skLine: { height: 12, width: '60%', borderRadius: 4 },
  skLineShort: { height: 10, width: '35%', borderRadius: 4 },
  skValue: { height: 12, width: 56, borderRadius: 4 },
  skWrap: { marginTop: 8, gap: 12 },
  skTitle: { height: 18, width: 150, borderRadius: 6, marginHorizontal: 16 },
  message: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  messageText: { fontSize: 14, textAlign: 'center' },
  retry: { fontSize: 14 },
})
