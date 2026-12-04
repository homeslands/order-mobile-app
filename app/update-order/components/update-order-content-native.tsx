/**
 * Danh sách món của đơn đang sửa — cùng giao diện với giỏ: thẻ món dùng chung
 * CartItemRow (ảnh 88, nút −/+ tròn, ghi chú bấm để sửa, vuốt để xoá), dưới
 * danh sách là khối tuỳ chọn đơn rồi ghi chú đơn.
 */
import { FlashList } from '@shopify/flash-list'
import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'

import { CartItemRow } from '@/components/cart/cart-item-row'
import {
  toDisplayItem,
  type CartDisplayItem,
} from '@/components/cart/cart-display-item'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { useUpdateOrderTotals } from '@/hooks'
import { scheduleStoreUpdate } from '@/lib/navigation'
import { useOrderFlowStore } from '@/stores'
import type { IOrderItem } from '@/types'

import OrderNoteInUpdateOrderInput from './order-note-in-update-order-input'
import { UpdateOrderOptions } from './update-order-options'

// Sửa đơn chưa có sheet đổi size — tắt chip đổi size (bấm không làm gì).
// Cache theo món như toDisplayItem để thẻ memo không vẽ lại khi món khác đổi.
const rowItemCache = new WeakMap<IOrderItem, CartDisplayItem>()
function toRowItem(item: IOrderItem): CartDisplayItem {
  const cached = rowItemCache.get(item)
  if (cached) return cached
  const row = { ...toDisplayItem(item), hasSizeChoice: false }
  rowItemCache.set(item, row)
  return row
}

const ItemSeparator = () => <View style={s.separator} />
const getItemType = () => 'orderItem'

interface UpdateOrderContentNativeProps {
  isDark: boolean
  primaryColor: string
}

export default function UpdateOrderContentNative({
  isDark,
  primaryColor,
}: UpdateOrderContentNativeProps) {
  const { t } = useTranslation('menu')
  // Theo dõi từng phần — không cả updatingData (đổi ghi chú đơn / loại đơn
  // cũng vẽ lại cả danh sách)
  const draftItems = useOrderFlowStore(
    (st) => st.updatingData?.updateDraft?.orderItems,
  )
  const updateDraftItemQuantity = useOrderFlowStore(
    (st) => st.updateDraftItemQuantity,
  )
  const addDraftNote = useOrderFlowStore((st) => st.addDraftNote)
  const removeDraftItem = useOrderFlowStore((st) => st.removeDraftItem)

  const orderItems = useMemo(() => draftItems ?? [], [draftItems])
  const draftId = useOrderFlowStore((st) => st.updatingData?.updateDraft?.id)

  // Đơn giá cuối từng món theo id — displayItems cùng thứ tự với món
  const { displayItems } = useUpdateOrderTotals()
  const finalPriceById = useMemo(() => {
    const m = new Map<string, number>()
    orderItems.forEach((it, i) => {
      const price = displayItems[i]?.finalPrice
      if (it.id && price != null) m.set(it.id, price)
    })
    return m
  }, [orderItems, displayItems])

  const handleQtyChange = useCallback(
    (id: string, qty: number) => {
      scheduleStoreUpdate(() => updateDraftItemQuantity(id, qty))
    },
    [updateDraftItemQuantity],
  )
  const handleNoteChange = useCallback(
    (id: string, note: string) => {
      scheduleStoreUpdate(() => addDraftNote(id, note))
    },
    [addDraftNote],
  )
  // Vuốt xoá đã chạy xong hiệu ứng thu gọn ô — xoá luôn
  const handleDelete = useCallback(
    (id?: string) => {
      if (id) removeDraftItem(id)
    },
    [removeDraftItem],
  )

  const renderItem = useCallback(
    ({ item }: { item: IOrderItem }) => (
      <CartItemRow
        item={toRowItem(item)}
        primaryColor={primaryColor}
        isDark={isDark}
        finalPrice={item.id ? finalPriceById.get(item.id) : undefined}
        onQuantityChange={handleQtyChange}
        onNoteChange={handleNoteChange}
        onDelete={handleDelete}
        // Còn một món thì không vuốt xoá: đơn 0 món không lưu được
        deletable={orderItems.length > 1}
      />
    ),
    [
      primaryColor,
      isDark,
      finalPriceById,
      handleQtyChange,
      handleNoteChange,
      handleDelete,
      orderItems.length,
    ],
  )

  const keyExtractor = useCallback(
    (item: IOrderItem) => item.id ?? item.slug,
    [],
  )

  const titleColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  const listHeader = useMemo(
    () => (
      <View style={s.listHeader}>
        <Text style={[s.headerTitle, { color: titleColor }]}>
          {t('order.orderItemList')}
        </Text>
        <Text style={[s.headerSub, { color: subColor }]}>
          {t('order.itemCount', { count: orderItems.length })}
        </Text>
      </View>
    ),
    [titleColor, subColor, orderItems.length, t],
  )

  // Như giỏ: dưới danh sách món là tuỳ chọn đơn rồi ghi chú — thanh dưới chỉ
  // còn tổng tiền + Lưu. Truyền element (FlashList v2 createElement hàm mới =
  // dựng lại cả phần, ô ghi chú mất focus).
  const listFooter = useMemo(
    () => (
      <>
        <UpdateOrderOptions isDark={isDark} primaryColor={primaryColor} />
        {/* key theo bản nháp: dựng lại bản nháp (lưu hỏng giữa chừng) thì ô
            lấy lại ghi chú mới thay vì giữ chữ cũ */}
        <OrderNoteInUpdateOrderInput
          key={draftId}
          isDark={isDark}
          primaryColor={primaryColor}
        />
      </>
    ),
    [isDark, primaryColor, draftId],
  )

  return (
    <FlashList
      data={orderItems}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      getItemType={getItemType}
      ListHeaderComponent={listHeader}
      ListFooterComponent={listFooter}
      ItemSeparatorComponent={ItemSeparator}
      contentContainerStyle={s.listContent}
      showsVerticalScrollIndicator={false}
      // Ô ghi chú cuối danh sách: chừa chỗ bàn phím và cuộn tới ô đang nhập
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
    />
  )
}

const s = StyleSheet.create({
  listContent: { paddingTop: 16, paddingBottom: 24 },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 10,
  },
  headerTitle: { fontSize: 15, fontWeight: '700' },
  headerSub: { fontSize: 12 },
  separator: { height: 10 },
})
