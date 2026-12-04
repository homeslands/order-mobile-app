/**
 * Một dòng ở màn Thông tin cá nhân — cùng kiểu với dòng giao dịch: vòng icon
 * trung tính 36, nhãn trái, giá trị phải một dòng (trống → chữ "Thêm" màu
 * chính), nhãn xác thực nhỏ dưới giá trị, `›` chỉ khi bấm được; kẻ thụt từ
 * cột chữ (không ở dòng đầu nhóm).
 */
import { ChevronRight } from 'lucide-react-native'
import { type ComponentType, memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { txIconTone } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export interface ProfileInfoTag {
  text: string
  tone: 'ok' | 'warn'
}

const PAD = 16
const DOT = 36
const GAP = 12

export const ProfileInfoRow = memo(function ProfileInfoRow({
  Icon,
  label,
  value,
  emptyLabel,
  tag,
  onPress,
  first,
  isDark,
  testID,
}: {
  Icon: ComponentType<{ size?: number; color?: string }>
  label: string
  value?: string | null
  emptyLabel: string
  tag?: ProfileInfoTag
  onPress?: () => void
  first: boolean
  isDark: boolean
  testID: string
}) {
  const tone = txIconTone(isDark)
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const primary = isDark ? colors.primary.dark : colors.primary.light
  const sepColor = isDark ? colors.separator.dark : colors.separator.light
  const tagColor =
    tag?.tone === 'ok'
      ? isDark
        ? colors.success.dark
        : colors.success.solid
      : isDark
        ? colors.warning.textDark
        : colors.warning.textLight
  const hasValue = !!value?.trim()

  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}, ${hasValue ? value : emptyLabel}${tag ? `, ${tag.text}` : ''}`}
      style={s.row}
    >
      {!first && (
        <View
          testID={`${testID}-separator`}
          style={[s.separator, { backgroundColor: sepColor }]}
        />
      )}
      <View
        testID={`${testID}-dot`}
        style={[s.dot, { backgroundColor: tone.bg }]}
      >
        <Icon size={17} color={tone.fg} />
      </View>
      <Text
        className="font-sans-medium"
        style={[s.label, { color: textColor }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={s.valueCol}>
        <Text
          className={hasValue ? 'font-sans' : 'font-sans-semibold'}
          style={[s.value, { color: hasValue ? subColor : primary }]}
          numberOfLines={1}
        >
          {hasValue ? value : emptyLabel}
        </Text>
        {!!tag && (
          <Text
            className="font-sans-semibold"
            style={[s.tag, { color: tagColor }]}
          >
            {tag.text}
          </Text>
        )}
      </View>
      {!!onPress && (
        <View testID={`${testID}-chevron`}>
          <ChevronRight size={16} color={subColor} />
        </View>
      )}
    </TouchableOpacity>
  )
})

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: PAD,
    minHeight: 56,
    paddingVertical: 8,
  },
  separator: {
    position: 'absolute',
    top: 0,
    left: PAD + DOT + GAP,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 14 },
  valueCol: { flex: 1, alignItems: 'flex-end' },
  value: { fontSize: 14, textAlign: 'right' },
  tag: { fontSize: 12, marginTop: 2 },
})
