/**
 * Danh sách người nhận khi tặng thẻ qua số điện thoại — mỗi người một dòng gọn
 * (avatar chữ cái, tên, số che giữa, lời nhắn trích, bộ đếm). Thêm / sửa nằm
 * trong RecipientSheet; dòng này chỉ đổi số lượng và xoá.
 */
import { MessageSquareText, Minus, Plus } from 'lucide-react-native'
import { memo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Pressable,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'

import { CartSwipeable } from '@/components/cart/cart-swipeable'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { cleanPersonName } from '@/utils/card-order-display'
import { maskPhone, nameInitials } from '@/utils/recipient-display'

export interface RecipientValue {
  recipientSlug: string
  phone: string
  name?: string
  quantity: number
  message?: string
}

interface RecipientListProps {
  recipients: RecipientValue[]
  /** Số thẻ tối đa mỗi người nhận (trần tiền mỗi người / giá thẻ). */
  maxQty: number
  /** false khi không có trần phía app (tặng vào ví dựa vào lỗi số dư tối đa
   *  của BE) — ẩn câu "Tối đa N thẻ", giữ cách xoá. */
  showLimit?: boolean
  primaryColor: string
  onAdd: () => void
  onEdit: (index: number) => void
  onRemove: (index: number) => void
  onChangeQty: (index: number, qty: number) => void
}

export const RecipientList = memo(function RecipientList({
  recipients,
  maxQty,
  showLimit = true,
  primaryColor,
  onAdd,
  onEdit,
  onRemove,
  onChangeQty,
}: RecipientListProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const cardBg = isDark ? colors.card.dark : colors.white.light
  const separator = isDark ? colors.separator.dark : colors.separator.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  // Chú thích kiểu iOS dưới nhóm: trần tính theo SỐ THẺ (đúng thứ bộ đếm chặn)
  // và cách xoá — chỉ nói cách xoá khi đã có dòng để xoá
  const footer = [
    showLimit ? t('recipientForm.limitNote', { count: maxQty }) : null,
    recipients.length > 0 ? t('recipientForm.swipeHint') : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <View>
      <View style={[s.group, { backgroundColor: cardBg }]}>
        {recipients.map((r, i) => (
          <RecipientRow
            key={`${r.recipientSlug}-${i}`}
            index={i}
            item={r}
            maxQty={maxQty}
            primaryColor={primaryColor}
            isDark={isDark}
            separator={i > 0 ? separator : undefined}
            onEdit={onEdit}
            onRemove={onRemove}
            onChangeQty={onChangeQty}
          />
        ))}
        {/* TouchableOpacity + style TĨNH: Pressable với style dạng hàm mất
          toàn bộ bố cục trên máy thật (NativeWind / css-interop) */}
        <TouchableOpacity
          testID="recipient-add"
          onPress={onAdd}
          accessibilityRole="button"
          activeOpacity={0.6}
          style={s.addRow}
        >
          {recipients.length > 0 && (
            <View style={[s.separator, { backgroundColor: separator }]} />
          )}
          <View style={[s.addIcon, { borderColor: primaryColor }]}>
            <Plus size={14} color={primaryColor} />
          </View>
          <Text style={[s.addText, { color: primaryColor }]}>
            {t('checkout.addRecipient')}
          </Text>
        </TouchableOpacity>
      </View>
      {!!footer && (
        <Text style={[s.footer, { color: subColor }]}>{footer}</Text>
      )}
    </View>
  )
})

interface RecipientRowProps {
  index: number
  item: RecipientValue
  maxQty: number
  primaryColor: string
  isDark: boolean
  /** Màu đường kẻ phía trên dòng (không có ở dòng đầu). */
  separator?: string
  onEdit: (index: number) => void
  onRemove: (index: number) => void
  onChangeQty: (index: number, qty: number) => void
}

const RecipientRow = memo(function RecipientRow({
  index,
  item,
  maxQty,
  primaryColor,
  isDark,
  separator,
  onEdit,
  onRemove,
  onChangeQty,
}: RecipientRowProps) {
  const { t } = useTranslation('giftCard')
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const stepBorder = isDark ? colors.border.dark : colors.gray[200]
  // Nền đặc — nút xoá đỏ của CartSwipeable nằm khuất bên dưới tới khi vuốt
  const rowBg = isDark ? colors.card.dark : colors.white.light

  const name = cleanPersonName(item.name)
  const message = item.message?.trim() ?? ''
  const hasMessage = message.length > 0
  const qty = item.quantity
  const canDec = qty > 1
  const canInc = qty < maxQty

  const handleEdit = useCallback(() => onEdit(index), [index, onEdit])
  const handleRemove = useCallback(() => onRemove(index), [index, onRemove])
  const swipeId = `${item.recipientSlug}-${index}`
  const handleDec = useCallback(() => {
    if (canDec) onChangeQty(index, qty - 1)
  }, [canDec, index, onChangeQty, qty])
  const handleInc = useCallback(() => {
    if (canInc) onChangeQty(index, qty + 1)
  }, [canInc, index, onChangeQty, qty])

  return (
    // Vuốt sang trái để xoá — cùng cử chỉ với giỏ hàng / giỏ thẻ
    <CartSwipeable itemId={swipeId} onDelete={handleRemove} cardMargin={0}>
      {/* Style TĨNH (xem dòng thêm phía trên) — style dạng hàm làm dòng mất
          flexDirection: 'row' trên máy thật */}
      <TouchableOpacity
        testID={`recipient-row-${index}`}
        onPress={handleEdit}
        activeOpacity={0.6}
        style={[s.row, { backgroundColor: rowBg }]}
      >
        {!!separator && (
          <View style={[s.separator, { backgroundColor: separator }]} />
        )}
        <View
          testID={`recipient-avatar-${index}`}
          style={[s.avatar, { backgroundColor: `${primaryColor}22` }]}
        >
          <Text style={[s.avatarText, { color: primaryColor }]}>
            {nameInitials(item.name)}
          </Text>
        </View>

        <View style={s.info}>
          {!!name && (
            <Text style={[s.name, { color: textColor }]} numberOfLines={1}>
              {name}
            </Text>
          )}
          <Text style={[s.sub, { color: subColor }]}>
            {maskPhone(item.phone)}
          </Text>
          {/* Lời nhắn: biểu tượng tin nhắn dẫn đầu — xám khi đã có, màu chính
              (mời bấm) khi chưa có */}
          <View style={s.messageLine}>
            <MessageSquareText
              testID={`recipient-message-icon-${index}`}
              size={14}
              color={hasMessage ? subColor : primaryColor}
            />
            <Text
              style={[
                s.sub,
                s.messageText,
                { color: hasMessage ? subColor : primaryColor },
              ]}
              numberOfLines={1}
            >
              {hasMessage ? message : t('recipientForm.addMessage')}
            </Text>
          </View>
        </View>

        <View style={s.stepper}>
          <Pressable
            testID={`recipient-dec-${index}`}
            onPress={handleDec}
            disabled={!canDec}
            hitSlop={6}
            style={[
              s.stepBtn,
              { borderColor: stepBorder },
              !canDec && s.stepOff,
            ]}
          >
            <Minus size={16} color={textColor} />
          </Pressable>
          <Text
            testID={`recipient-qty-${index}`}
            style={[s.qty, { color: textColor }]}
          >
            {qty}
          </Text>
          <Pressable
            testID={`recipient-inc-${index}`}
            onPress={handleInc}
            disabled={!canInc}
            hitSlop={6}
            style={[
              s.stepBtn,
              { borderColor: stepBorder },
              !canInc && s.stepOff,
            ]}
          >
            <Plus size={16} color={textColor} />
          </Pressable>
        </View>
      </TouchableOpacity>
    </CartSwipeable>
  )
})

const ROW_PAD = 12
// Cỡ theo danh sách iOS — bản trước 32 / 14 / 12 nhỏ quá trên máy thật
const AVATAR = 40

const s = StyleSheet.create({
  group: { borderRadius: 14, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: ROW_PAD,
    paddingVertical: 12,
  },
  // Kẻ kiểu iOS: bắt đầu từ cột chữ (sau avatar), không chạy suốt mép
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: ROW_PAD + AVATAR + 10,
    height: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800' },
  info: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 16, fontWeight: '600' },
  sub: { fontSize: 14 },
  messageLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  messageText: { flexShrink: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: { opacity: 0.35 },
  qty: { fontSize: 17, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: ROW_PAD,
    paddingVertical: 12,
  },
  addIcon: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 16, fontWeight: '700' },
  // Lề trái khớp lề trong của dòng — như chú thích nhóm của iOS
  footer: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    paddingHorizontal: ROW_PAD,
  },
})
