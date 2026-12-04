/**
 * Giỏ hàng trống — bản gọn: vòng icon trung tính 56 (cùng kiểu dòng giao dịch
 * / xác minh email), tiêu đề 18, một dòng mô tả, nút màu chính cao 48 bo tròn
 * như chân màn khác.
 */
import { ShoppingBag } from 'lucide-react-native'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { txIconTone } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { navigateNative } from '@/lib/navigation'

// Chuyển tab bằng navigate — replace giữa hai tab bị bộ điều hướng tab bỏ qua
// (nút bấm không có gì xảy ra)
const openMenu = () => navigateNative.navigate('/(tabs)/menu')

export function CartEmpty({
  isDark,
  browseLabel,
  emptyText,
  hintText,
}: {
  isDark: boolean
  browseLabel: string
  emptyText: string
  hintText: string
}) {
  const tone = txIconTone(isDark)
  return (
    <View style={s.container}>
      <View
        testID="cart-empty-icon"
        style={[s.dot, { backgroundColor: tone.bg }]}
      >
        <ShoppingBag size={26} color={tone.fg} />
      </View>
      <Text
        className="font-sans-bold"
        style={[
          s.title,
          { color: isDark ? colors.foreground.dark : colors.foreground.light },
        ]}
      >
        {emptyText}
      </Text>
      <Text
        style={[
          s.hint,
          { color: isDark ? colors.gray[400] : colors.gray[500] },
        ]}
      >
        {hintText}
      </Text>
      <TouchableOpacity
        testID="cart-empty-browse"
        onPress={openMenu}
        activeOpacity={0.8}
        accessibilityRole="button"
        style={[
          s.btn,
          {
            backgroundColor: isDark
              ? colors.primary.dark
              : colors.primary.light,
          },
        ]}
      >
        <Text className="font-sans-semibold" style={s.btnText}>
          {browseLabel}
        </Text>
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 72,
  },
  dot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 18, textAlign: 'center' },
  hint: { fontSize: 14, textAlign: 'center', marginTop: 4, marginBottom: 20 },
  btn: {
    minHeight: 48,
    borderRadius: 9999,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 14, color: colors.white.light },
})
