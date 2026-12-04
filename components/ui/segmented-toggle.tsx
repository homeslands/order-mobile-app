/**
 * Nút gạt nhỏ nhiều lựa chọn kiểu iOS (UISegmentedControl) — ví dụ Xu / Điểm
 * ở "Giao dịch gần đây" của Trang chủ. Màu từ token; ô đang chọn nền thẻ.
 */
import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

interface SegmentedToggleProps<T extends string> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  isDark: boolean
  testID?: string
}

function SegmentedToggleInner<T extends string>({
  options,
  value,
  onChange,
  isDark,
  testID,
}: SegmentedToggleProps<T>) {
  const trackBg = isDark ? colors.border.dark : colors.gray[200]
  const thumbBg = isDark ? colors.gray[600] : colors.card.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  return (
    <View testID={testID} style={[s.track, { backgroundColor: trackBg }]}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <TouchableOpacity
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            onPress={() => {
              if (!selected) onChange(o.value)
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[s.item, selected && { backgroundColor: thumbBg }]}
          >
            <Text
              className="font-sans-semibold"
              style={[
                s.label,
                { color: textColor, opacity: selected ? 1 : 0.6 },
              ]}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export const SegmentedToggle = memo(
  SegmentedToggleInner,
) as typeof SegmentedToggleInner

const s = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  item: { borderRadius: 7, paddingHorizontal: 14, paddingVertical: 4 },
  label: { fontSize: 13 },
})
