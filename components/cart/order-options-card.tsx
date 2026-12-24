/**
 * Khối tuỳ chọn đơn — loại đơn, bàn, thông tin giao hàng, giờ lấy, voucher.
 * Chỉ hiển thị; giỏ hàng (CartOrderOptions) và sửa đơn (UpdateOrderOptions)
 * cấp dữ liệu và hành động, để hai màn cùng một giao diện.
 */
import { formatCurrencyNative } from 'cart-price-calc'
import { ChevronRight, ShoppingBag, Ticket } from 'lucide-react-native'
import { memo, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import { DeliveryInfoRow } from '@/components/delivery'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export const OrderOptionsCard = memo(function OrderOptionsCard({
  isDark,
  primaryColor,
  orderType,
  tableName,
  deliveryAddress,
  deliveryPhone,
  voucherTitle,
  voucherDiscount,
  pickupTime,
  onOpenOrderType,
  onOpenTable,
  onOpenDelivery,
  onOpenVoucher,
  showVoucher = true,
}: {
  isDark: boolean
  primaryColor: string
  orderType: string | undefined
  tableName: string | undefined
  deliveryAddress: string | undefined
  deliveryPhone: string | undefined
  voucherTitle: string | undefined
  voucherDiscount: number
  /** Chọn giờ lấy (tự ẩn khi không phải mang đi) — mỗi màn một nguồn dữ liệu */
  pickupTime: ReactNode
  onOpenOrderType: () => void
  onOpenTable: () => void
  onOpenDelivery: () => void
  onOpenVoucher: () => void
  /** false: ẩn dòng voucher (giỏ gói không dùng voucher) */
  showVoucher?: boolean
}) {
  const { t } = useTranslation('menu')

  const orderTypeLabel =
    orderType === 'take-out'
      ? t('menu.takeAway')
      : orderType === 'delivery'
        ? t('menu.delivery')
        : t('menu.dineIn')

  const c = useMemo(
    () => ({
      cardBg: isDark ? colors.card.dark : colors.white.light,
      border: isDark ? colors.border.dark : colors.gray[200],
      text: isDark ? colors.gray[50] : colors.gray[900],
      muted: isDark ? colors.gray[400] : colors.gray[500],
      // Chưa chọn bàn: viền đỏ nhạt để khách thấy còn thiếu
      missing: isDark ? colors.destructive.dark : colors.destructive.light,
    }),
    [isDark],
  )

  return (
    <View style={s.wrapper}>
      <View style={[s.card, { backgroundColor: c.cardBg }]}>
        <View style={s.selectRow}>
          <Pressable
            onPress={onOpenOrderType}
            accessibilityRole="button"
            style={[s.selectBtn, { borderColor: c.border }]}
          >
            <ShoppingBag size={14} color={c.muted} />
            <Text style={[s.selectText, { color: c.text }]} numberOfLines={1}>
              {orderTypeLabel}
            </Text>
            <ChevronRight size={14} color={c.muted} />
          </Pressable>
          {orderType === 'at-table' && (
            <Pressable
              onPress={onOpenTable}
              accessibilityRole="button"
              style={[
                s.selectBtn,
                { borderColor: tableName ? c.border : c.missing },
              ]}
            >
              <Text
                style={[s.selectText, { color: tableName ? c.text : c.muted }]}
                numberOfLines={1}
              >
                {tableName || t('menu.selectTable', 'Chọn bàn')}
              </Text>
              <ChevronRight size={14} color={c.muted} />
            </Pressable>
          )}
        </View>

        {orderType === 'delivery' && (
          <DeliveryInfoRow
            address={deliveryAddress ?? ''}
            phone={deliveryPhone ?? ''}
            onPress={onOpenDelivery}
            isDark={isDark}
          />
        )}

        {pickupTime}

        {showVoucher && (
          <Pressable
            onPress={onOpenVoucher}
            accessibilityRole="button"
            style={[s.voucherRow, { borderTopColor: c.border }]}
          >
            <Ticket size={18} color={primaryColor} />
            <Text style={[s.voucherLabel, { color: c.text }]}>
              {t('menu.voucher', 'Mã giảm giá')}
            </Text>
            {voucherTitle ? (
              <View style={s.voucherRight}>
                <Text
                  style={[s.voucherName, { color: primaryColor }]}
                  numberOfLines={1}
                >
                  {voucherTitle}
                </Text>
                {voucherDiscount > 0 && (
                  <Text style={[s.voucherDiscount, { color: primaryColor }]}>
                    -{formatCurrencyNative(voucherDiscount)}
                  </Text>
                )}
              </View>
            ) : (
              <Text style={[s.voucherHint, { color: c.muted }]}>
                {t('menu.selectVoucher')}
              </Text>
            )}
            <ChevronRight size={18} color={c.muted} />
          </Pressable>
        )}
      </View>
    </View>
  )
})

const s = StyleSheet.create({
  wrapper: { marginTop: 16 },
  card: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  selectRow: { flexDirection: 'row', gap: 8 },
  selectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  selectText: { flex: 1, fontSize: 13, fontWeight: '500' },
  voucherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  voucherLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
  voucherRight: { alignItems: 'flex-end', maxWidth: 160 },
  voucherName: { fontSize: 13, fontWeight: '600' },
  voucherDiscount: { fontSize: 11, fontWeight: '700' },
  voucherHint: { fontSize: 13 },
})
