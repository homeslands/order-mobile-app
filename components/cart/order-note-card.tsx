/**
 * Ô ghi chú đơn — chỉ hiển thị; giỏ hàng (CartOrderNote) và sửa đơn cấp giá
 * trị + ghi (debounce) theo store của mình, hai màn cùng một giao diện.
 */
import { NotebookText } from 'lucide-react-native'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export const OrderNoteCard = memo(function OrderNoteCard({
  value,
  onChangeText,
  onBlur,
  isDark,
  primaryColor,
}: {
  value: string
  onChangeText: (text: string) => void
  onBlur?: () => void
  isDark: boolean
  primaryColor: string
}) {
  const { t } = useTranslation('menu')

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.container,
          { backgroundColor: isDark ? colors.card.dark : colors.white.light },
        ]}
      >
        <View style={styles.titleRow}>
          {/* Cùng kiểu dòng Voucher ngay trên: biểu tượng màu chính, chữ đậm */}
          <NotebookText size={18} color={primaryColor} />
          <Text
            style={[
              styles.title,
              { color: isDark ? colors.gray[50] : colors.gray[900] },
            ]}
          >
            {t('order.orderNote')}
          </Text>
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          placeholder={t('cart.orderNotePlaceholder')}
          placeholderTextColor={isDark ? colors.gray[600] : colors.gray[400]}
          style={[
            styles.input,
            {
              color: isDark ? colors.gray[200] : colors.gray[700],
              borderColor: isDark ? colors.gray[700] : colors.gray[200],
              backgroundColor: isDark
                ? colors.background.dark
                : colors.gray[50],
            },
          ]}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />
      </View>
    </View>
  )
})

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 16,
  },
  container: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    fontSize: 13,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 60,
    fontFamily: 'BeVietnamPro_400Regular',
  },
})
