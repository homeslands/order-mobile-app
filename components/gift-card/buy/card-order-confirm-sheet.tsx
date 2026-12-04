/**
 * Sheet "Xác nhận mua thẻ" (spec 5.4): loại đơn · thẻ × số lượng · giá thẻ ·
 * xu nhận được (nạp cho mình) hoặc người nhận + lời nhắn (tặng vào ví) · tổng
 * thanh toán; khối "Chuyển khoản qua mã QR — có 15 phút…"; lời lưu ý. Nút
 * "Huỷ" / "Đặt và lấy mã QR".
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetFooter,
  type BottomSheetFooterProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import { QrCode } from 'lucide-react-native'
import { memo, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { cleanPersonName } from '@/utils/card-order-display'
import { formatCurrency, formatPoints } from '@/utils/format'
import { maskPhone } from '@/utils/recipient-display'

export interface ConfirmRecipient {
  name?: string
  phone: string
  quantity: number
  message?: string
}

interface CardOrderConfirmSheetProps {
  visible: boolean
  onDismiss: () => void
  typeLabel: string
  cardTitle: string
  unitPrice: number
  qty: number
  /** Nạp cho mình: số xu vào ví. */
  coins?: number
  /** Tặng vào ví: người nhận. */
  recipients?: ConfirmRecipient[]
  total: number
  submitting: boolean
  onSubmit: () => void
}

const SNAP_POINTS = ['78%']

export const CardOrderConfirmSheet = memo(function CardOrderConfirmSheet({
  visible,
  onDismiss,
  typeLabel,
  cardTitle,
  unitPrice,
  qty,
  coins,
  recipients,
  total,
  submitting,
  onSubmit,
}: CardOrderConfirmSheetProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const ref = useRef<BottomSheetModal>(null)

  useEffect(() => {
    if (visible) ref.current?.present()
    else ref.current?.dismiss()
  }, [visible])

  const primary = isDark ? colors.primary.dark : colors.primary.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const groupBg = isDark ? colors.card.dark : colors.card.light
  const separator = isDark ? colors.separator.dark : colors.separator.light
  const barBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const cancelBg = isDark ? colors.border.dark : colors.gray[100]

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.4}
        pressBehavior="close"
      />
    ),
    [],
  )

  const handleSubmit = useCallback(() => {
    if (!submitting) onSubmit()
  }, [submitting, onSubmit])

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={bottom}>
        <View
          style={[s.footer, { backgroundColor: barBg, borderTopColor: border }]}
        >
          <TouchableOpacity
            onPress={onDismiss}
            disabled={submitting}
            activeOpacity={0.7}
            accessibilityRole="button"
            style={[s.cancel, { backgroundColor: cancelBg }]}
          >
            <Text
              className="font-sans-semibold"
              style={[s.cancelText, { color: textColor }]}
            >
              {t('buy.cancel')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="confirm-place"
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitting }}
            style={[s.place, { backgroundColor: primary }, submitting && s.dim]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white.light} />
            ) : (
              <Text className="font-sans-bold" style={s.placeText}>
                {t('buy.placeAndPay')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheetFooter>
    ),
    [
      bottom,
      barBg,
      border,
      onDismiss,
      submitting,
      cancelBg,
      textColor,
      t,
      handleSubmit,
      primary,
    ],
  )

  const row = (label: string, value: string, first = false, strong = false) => (
    <View style={s.row}>
      {!first && <View style={[s.sep, { backgroundColor: separator }]} />}
      <Text style={[s.rowLabel, { color: subColor }]}>{label}</Text>
      <Text
        className={strong ? 'font-sans-bold' : 'font-sans-medium'}
        style={[s.rowValue, { color: strong ? primary : textColor }]}
      >
        {value}
      </Text>
    </View>
  )

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={SNAP_POINTS}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      footerComponent={renderFooter}
      onDismiss={onDismiss}
    >
      <BottomSheetScrollView contentContainerStyle={s.content}>
        <Text
          className="font-sans-bold"
          style={[s.title, { color: textColor }]}
        >
          {t('buy.confirmTitle')}
        </Text>

        <View style={[s.group, { backgroundColor: groupBg }]}>
          {row(t('checkout.confirm.typeLabel'), typeLabel, true)}
          {row(t('checkout.cardPrice'), formatCurrency(unitPrice))}
          {row(t('checkout.quantity'), `${cardTitle} × ${qty}`)}
          {coins !== undefined &&
            row(t('checkout.confirm.pointsEarned'), `+${formatPoints(coins)}`)}
        </View>

        {!!recipients?.length && (
          <View style={[s.group, { backgroundColor: groupBg }]}>
            {recipients.map((r, i) => (
              <View key={`${r.phone}-${i}`} style={s.recipient}>
                {i > 0 && (
                  <View style={[s.sep, { backgroundColor: separator }]} />
                )}
                <View style={s.recipientTop}>
                  <Text
                    className="font-sans-medium"
                    style={[s.recipientName, { color: textColor }]}
                    numberOfLines={1}
                  >
                    {cleanPersonName(r.name) || maskPhone(r.phone)}
                  </Text>
                  <Text style={[s.rowLabel, { color: subColor }]}>
                    {`× ${r.quantity}`}
                  </Text>
                </View>
                {!!r.message?.trim() && (
                  <Text
                    style={[s.message, { color: subColor }]}
                    numberOfLines={2}
                  >
                    {`“${r.message.trim()}”`}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={[s.group, { backgroundColor: groupBg }]}>
          {row(
            t('checkout.confirm.totalPayment'),
            formatCurrency(total),
            true,
            true,
          )}
        </View>

        <View style={[s.qrNote, { backgroundColor: `${primary}14` }]}>
          <QrCode size={18} color={primary} />
          <Text style={[s.qrText, { color: textColor }]}>
            {t('buy.qrNote')}
          </Text>
        </View>

        <Text style={[s.disclaimer, { color: subColor }]}>
          {t('checkout.disclaimer')}
        </Text>
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
})

const s = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 120,
    gap: 12,
  },
  title: { fontSize: 18, marginBottom: 4 },
  group: { borderRadius: 14, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  // Kẻ kiểu iOS: thụt từ lề chữ
  sep: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 14 },
  rowValue: { fontSize: 14, flexShrink: 1, textAlign: 'right' },
  recipient: { paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  recipientTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  recipientName: { fontSize: 14, flexShrink: 1 },
  message: { fontSize: 13 },
  qrNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    padding: 12,
  },
  qrText: { flex: 1, fontSize: 13, lineHeight: 18 },
  disclaimer: { fontSize: 12, lineHeight: 17 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cancel: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 15 },
  place: {
    flex: 2,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeText: { color: colors.white.light, fontSize: 15 },
  dim: { opacity: 0.7 },
})
