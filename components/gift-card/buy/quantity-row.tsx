/** Bộ đếm số lượng (≥ 1, ≤ max) kèm dòng gợi ý xám bên dưới. */
import { Minus, Plus } from 'lucide-react-native'
import { memo } from 'react'
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

interface QuantityRowProps {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
  hint?: string
}

export const QuantityRow = memo(function QuantityRow({
  label,
  value,
  max,
  onChange,
  hint,
}: QuantityRowProps) {
  const isDark = useColorScheme() === 'dark'
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const border = isDark ? colors.border.dark : colors.gray[200]
  const canDec = value > 1
  const canInc = value < max

  return (
    <View style={s.wrap}>
      <View style={s.row}>
        <Text
          className="font-sans-medium"
          style={[s.label, { color: textColor }]}
        >
          {label}
        </Text>
        <View style={s.stepper}>
          <Pressable
            testID="qty-dec"
            onPress={() => {
              if (canDec) onChange(value - 1)
            }}
            disabled={!canDec}
            hitSlop={6}
            accessibilityRole="button"
            style={[s.btn, { borderColor: border }, !canDec && s.off]}
          >
            <Minus size={16} color={textColor} />
          </Pressable>
          <Text
            testID="qty-value"
            className="font-sans-bold"
            style={[s.value, { color: textColor }]}
          >
            {value}
          </Text>
          <Pressable
            testID="qty-inc"
            onPress={() => {
              if (canInc) onChange(value + 1)
            }}
            disabled={!canInc}
            hitSlop={6}
            accessibilityRole="button"
            style={[s.btn, { borderColor: border }, !canInc && s.off]}
          >
            <Plus size={16} color={textColor} />
          </Pressable>
        </View>
      </View>
      {!!hint && <Text style={[s.hint, { color: subColor }]}>{hint}</Text>}
    </View>
  )
})

const s = StyleSheet.create({
  wrap: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: { fontSize: 15 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  btn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.35 },
  value: { fontSize: 17, minWidth: 22, textAlign: 'center' },
  hint: { fontSize: 12, lineHeight: 17 },
})
