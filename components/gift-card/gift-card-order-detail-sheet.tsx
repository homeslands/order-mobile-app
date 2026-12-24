/**
 * GiftCardOrderDetailSheet — ZaloPay-style chi tiết đơn mua thẻ quà tặng.
 * Hero căn giữa → info card → gift cards list (nếu có)
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import dayjs from 'dayjs'
import {
  Check,
  Clipboard as ClipboardIcon,
  CreditCard,
  Gift,
  Share2,
  ShoppingBag,
  UserRound,
  Users,
} from 'lucide-react-native'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Clipboard,
  Pressable,
  Share,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { colors, GiftCardType } from '@/constants'
import { useCardOrderBySlug } from '@/hooks/use-card-order'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { navigateNative } from '@/lib/navigation'
import { formatCurrency } from '@/utils'
import {
  canNotifyRecipients,
  buildGiftNotifyMessage,
  cardOrderAmountSign,
  cleanPersonName,
  isCardOrderPending,
  personLabel,
  isCardOrderUncharged,
} from '@/utils/card-order-display'
import type { IReceiverGiftCardResponse } from '@/types'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'

// ─── Constants ────────────────────────────────────────────────────────────────

const SNAP_POINTS = ['80%']

function getPaymentStatusColors(
  isDark: boolean,
): Record<string, { bg: string; text: string }> {
  return {
    COMPLETED: {
      bg: isDark ? '#14532d' : '#dcfce7',
      text: isDark ? '#86efac' : '#16a34a',
    },
    PAID: {
      bg: isDark ? '#14532d' : '#dcfce7',
      text: isDark ? '#86efac' : '#16a34a',
    },
    PENDING: {
      bg: isDark ? '#713f12' : '#fef9c3',
      text: isDark ? '#fde68a' : '#b45309',
    },
    FAILED: {
      bg: isDark ? '#7f1d1d' : '#fee2e2',
      text: isDark ? '#fca5a5' : '#dc2626',
    },
    CANCELLED: {
      bg: isDark ? '#7f1d1d' : '#fee2e2',
      text: isDark ? '#fca5a5' : '#dc2626',
    },
  }
}

// ─── CopyableInline ───────────────────────────────────────────────────────────

function CopyableInline({
  value,
  primaryColor,
  textColor,
}: {
  value: string
  primaryColor: string
  textColor: string
}) {
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleCopy = useCallback(() => {
    Clipboard.setString(value)
    setCopied(true)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => {
      setCopied(false)
      copyTimerRef.current = null
    }, 1500)
  }, [value])
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  return (
    <View style={ci.row}>
      <Text style={[ci.val, { color: textColor }]} numberOfLines={1} selectable>
        {value}
      </Text>
      <Pressable onPress={handleCopy} hitSlop={10}>
        {copied ? (
          <Check size={13} color="#16a34a" />
        ) : (
          <ClipboardIcon size={13} color={primaryColor} />
        )}
      </Pressable>
    </View>
  )
}

const ci = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  val: { fontSize: 13, fontWeight: '600', maxWidth: 160 },
})

// ─── InfoRow ──────────────────────────────────────────────────────────────────

function InfoRow({
  label,
  subColor,
  children,
}: {
  label: string
  subColor: string
  children: React.ReactNode
}) {
  return (
    <View style={ir.row}>
      <Text style={[ir.label, { color: subColor }]}>{label}</Text>
      <View style={ir.right}>{children}</View>
    </View>
  )
}

const ir = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  label: { fontSize: 13 },
  right: { flexShrink: 1, marginLeft: 12, alignItems: 'flex-end' },
})

// ─── Props ────────────────────────────────────────────────────────────────────

interface GiftCardOrderDetailSheetProps {
  visible: boolean
  orderSlug: string | null
  onClose: () => void
}

// ─── Sheet ────────────────────────────────────────────────────────────────────

export const GiftCardOrderDetailSheet = memo(function GiftCardOrderDetailSheet({
  visible,
  orderSlug,
  onClose,
}: GiftCardOrderDetailSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null)
  const { bottom } = useSafeAreaInsets()
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { t } = useTranslation('giftCard')

  const { data: order, isPending: isLoading } = useCardOrderBySlug(
    visible ? orderSlug : null,
  )

  useEffect(() => {
    if (visible) sheetRef.current?.present()
    else sheetRef.current?.dismiss()
  }, [visible])

  const handlePayNow = useCallback(() => {
    if (!orderSlug) return
    onClose()
    // Delay để sheet dismiss animation hoàn tất trước khi push screen mới
    setTimeout(() => {
      navigateNative.push(
        `/gift-card/checkout/${orderSlug}` as Parameters<
          typeof navigateNative.push
        >[0],
      )
    }, 300)
  }, [orderSlug, onClose])

  // Bảng chia sẻ của hệ điều hành với tin nhắn soạn sẵn — người gửi tự báo
  // người nhận (BE không gửi SMS / thông báo cho người được tặng)
  const shareGiftNotice = useCallback(
    (r: IReceiverGiftCardResponse) => {
      if (!order) return
      void Share.share({
        message: buildGiftNotifyMessage(
          {
            senderName: personLabel(order.customerName, order.customerPhone),
            coins: r.quantity * order.cardPoint,
            message: r.message,
          },
          t,
        ),
      })
    },
    [order, t],
  )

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

  // Derived
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const borderColor = isDark ? colors.border.dark : colors.gray[200]
  const separatorColor = isDark ? colors.separator.dark : colors.separator.light
  const cardBg = isDark ? colors.background.dark : colors.gray[50]

  const paymentStatusLabelMap = useMemo(
    () => ({
      COMPLETED: t('paymentStatus.completed'),
      PAID: t('paymentStatus.completed'),
      PENDING: t('paymentStatus.pending'),
      FAILED: t('paymentStatus.failed'),
      CANCELLED: t('paymentStatus.cancelled'),
    }),
    [t],
  )

  const paymentMethodLabelMap = useMemo(
    () => ({
      ZALOPAY: t('paymentMethod.zalopay'),
      CASH: t('paymentMethod.cash'),
      VNPAY: t('paymentMethod.vnpay'),
      MOMO: t('paymentMethod.momo'),
      BANKING: t('paymentMethod.banking'),
      'BANK-TRANSFER': t('payment.bankTransfer'),
    }),
    [t],
  )

  const statusCfg = useMemo(() => {
    if (!order) return null
    const raw = (order.paymentStatus ?? '').toUpperCase()
    // Server trả 'fail' (CardOrderStatus.FAILED) — quy về khoá FAILED
    const key = raw === 'FAIL' ? 'FAILED' : raw
    const statusColors = getPaymentStatusColors(isDark)
    const cfg = statusColors[key]
    return cfg
      ? {
          ...cfg,
          label:
            paymentStatusLabelMap[key as keyof typeof paymentStatusLabelMap] ??
            order.paymentStatus,
        }
      : { bg: cardBg, text: subColor, label: order.paymentStatus }
  }, [order, isDark, paymentStatusLabelMap, cardBg, subColor])

  const typeLabel =
    order?.type === GiftCardType.GIFT
      ? t('type.gift')
      : order?.type === GiftCardType.BUY
        ? t('type.buy')
        : t('type.self')

  const TypeIcon =
    order?.type === GiftCardType.GIFT
      ? Users
      : order?.type === GiftCardType.BUY
        ? ShoppingBag
        : UserRound

  const formattedDate = order?.orderDate
    ? dayjs(order.orderDate).format('HH:mm · DD/MM/YYYY')
    : order?.createdAt
      ? dayjs(order.createdAt).format('HH:mm · DD/MM/YYYY')
      : '—'

  const paymentMethodLabel = useMemo(() => {
    if (!order?.paymentMethod) return '—'
    const key = (order.paymentMethod ?? '').toUpperCase()
    return (
      paymentMethodLabelMap[key as keyof typeof paymentMethodLabelMap] ??
      order.paymentMethod
    )
  }, [order?.paymentMethod, paymentMethodLabelMap])

  const giftCards = order?.giftCards ?? []
  const hasGiftCards = giftCards.length > 0 && order?.type === GiftCardType.BUY
  // "receipients" is a typo in the backend contract — mirrors API field name exactly
  const recipients = useMemo(
    () => order?.receipients ?? [],
    [order?.receipients],
  )
  const isGiftType = order?.type === GiftCardType.GIFT

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={SNAP_POINTS}
      enablePanDownToClose
      enableDynamicSizing={false}
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      handleIndicatorStyle={{
        backgroundColor: isDark ? colors.gray[600] : colors.gray[300],
      }}
      onDismiss={onClose}
    >
      <BottomSheetScrollView
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <ActivityIndicator
            color={primaryColor}
            style={{ paddingVertical: 48 }}
          />
        ) : !order ? (
          <View style={s.emptyWrap}>
            <Gift size={32} color={colors.gray[400]} />
            <Text style={[s.emptyText, { color: subColor }]}>
              {t('orderDetail.notFound')}
            </Text>
          </View>
        ) : (
          <>
            {/* ── Hero ─────────────────────────────────────────────── */}
            <View style={s.hero}>
              <View
                style={[s.heroCircle, { backgroundColor: `${primaryColor}15` }]}
              >
                <Gift size={26} color={primaryColor} />
              </View>
              <Text style={[s.heroTitle, { color: textColor }]}>
                {t('orderDetail.title')}
              </Text>
              {/* Dấu trừ chỉ khi đã trả — đơn huỷ / thất bại chưa trừ tiền */}
              <Text style={[s.heroAmount, { color: textColor }]}>
                {cardOrderAmountSign(order.paymentStatus)}
                {formatCurrency(order.totalAmount)}
              </Text>
              {isCardOrderUncharged(order.paymentStatus) && (
                <Text style={[s.heroSub, { color: subColor }]}>
                  {t('orderDetail.notCharged')}
                </Text>
              )}
              <Text style={[s.heroSub, { color: subColor }]}>
                {order.cardTitle}
              </Text>

              {/* Type badge */}
              <View
                style={[s.typeBadge, { backgroundColor: `${primaryColor}15` }]}
              >
                <TypeIcon size={11} color={primaryColor} />
                <Text style={[s.typeBadgeText, { color: primaryColor }]}>
                  {typeLabel}
                </Text>
              </View>
            </View>

            {/* ── Info card ────────────────────────────────────────── */}
            <View style={[s.card, { backgroundColor: cardBg, borderColor }]}>
              {/* Trạng thái */}
              {statusCfg && (
                <>
                  <InfoRow label={t('orderDetail.status')} subColor={subColor}>
                    <View style={[s.badge, { backgroundColor: statusCfg.bg }]}>
                      <Text style={[s.badgeText, { color: statusCfg.text }]}>
                        {statusCfg.label}
                      </Text>
                    </View>
                  </InfoRow>
                  <View
                    style={[s.divider, { backgroundColor: separatorColor }]}
                  />
                </>
              )}

              {/* Ngày đặt hàng */}
              <InfoRow label={t('orderDetail.orderDate')} subColor={subColor}>
                <Text style={[s.rowVal, { color: textColor }]}>
                  {formattedDate}
                </Text>
              </InfoRow>

              <View style={[s.divider, { backgroundColor: separatorColor }]} />

              {/* Phương thức TT */}
              <InfoRow
                label={t('orderDetail.paymentMethod')}
                subColor={subColor}
              >
                <Text style={[s.rowVal, { color: textColor }]}>
                  {paymentMethodLabel}
                </Text>
              </InfoRow>

              <View style={[s.divider, { backgroundColor: separatorColor }]} />

              {/* Số lượng */}
              <InfoRow label={t('orderDetail.quantity')} subColor={subColor}>
                <Text style={[s.rowVal, { color: textColor }]}>
                  {t('orders.cards', { count: order.quantity })}
                </Text>
              </InfoRow>

              <View style={[s.divider, { backgroundColor: separatorColor }]} />

              {/* Mã đơn hàng */}
              <InfoRow label={t('orderDetail.orderCode')} subColor={subColor}>
                <CopyableInline
                  value={order.code || order.slug}
                  primaryColor={primaryColor}
                  textColor={textColor}
                />
              </InfoRow>
            </View>

            {/* ── Sender + Recipients (GIFT type) ──────────────────── */}
            {isGiftType && (
              <>
                <Text style={[s.sectionTitle, { color: subColor }]}>
                  {t('orderDetail.sender')}
                </Text>
                <View
                  style={[s.card, { backgroundColor: cardBg, borderColor }]}
                >
                  <View style={s.personRow}>
                    <View style={s.personTopLine}>
                      <Text style={[s.personName, { color: textColor }]}>
                        {personLabel(order.customerName, order.customerPhone)}
                      </Text>
                      <Text style={[s.personPhone, { color: subColor }]}>
                        {order.customerPhone}
                      </Text>
                    </View>
                  </View>
                </View>

                {recipients.length > 0 && (
                  <>
                    <Text style={[s.sectionTitle, { color: subColor }]}>
                      {t('orderDetail.recipientsSection')}
                    </Text>
                    <View
                      style={[s.card, { backgroundColor: cardBg, borderColor }]}
                    >
                      {recipients.map((r, i) => (
                        <View key={r.slug}>
                          <View style={s.personRow}>
                            <View style={s.personTopLine}>
                              <Text
                                style={[s.personName, { color: textColor }]}
                              >
                                {cleanPersonName(r.name)}
                              </Text>
                              <Text
                                style={[s.personPhone, { color: subColor }]}
                              >
                                {r.phone}
                              </Text>
                            </View>
                            {!!r.message && (
                              <Text
                                style={[s.personMessage, { color: subColor }]}
                              >
                                {r.message}
                              </Text>
                            )}
                            {/* BE không báo cho người được tặng — người gửi
                                tự báo bằng tin nhắn soạn sẵn */}
                            {canNotifyRecipients(order) && (
                              <Pressable
                                onPress={() => shareGiftNotice(r)}
                                hitSlop={8}
                                accessibilityRole="button"
                                style={s.notifyBtn}
                              >
                                <Share2 size={14} color={primaryColor} />
                                <Text
                                  style={[
                                    s.notifyText,
                                    { color: primaryColor },
                                  ]}
                                >
                                  {t('orderDetail.notifyRecipient')}
                                </Text>
                              </Pressable>
                            )}
                          </View>
                          {i < recipients.length - 1 && (
                            <View
                              style={[
                                s.divider,
                                { backgroundColor: separatorColor },
                              ]}
                            />
                          )}
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </>
            )}

            {/* ── Gift cards list ───────────────────────────────────── */}
            {hasGiftCards && (
              <>
                <Text style={[s.sectionTitle, { color: subColor }]}>
                  {t('orderDetail.giftCardsSection', {
                    count: giftCards.length,
                  })}
                </Text>
                <View
                  style={[s.card, { backgroundColor: cardBg, borderColor }]}
                >
                  {giftCards.map((gc, i) => (
                    <View key={gc.slug}>
                      <View style={s.gcRow}>
                        <View style={s.gcLeft}>
                          <Text style={[s.gcSerial, { color: subColor }]}>
                            {t('orderSuccess.codeItem.serial')}
                          </Text>
                          <Text
                            style={[s.gcVal, { color: textColor }]}
                            selectable
                          >
                            {gc.serial}
                          </Text>
                        </View>
                        <View style={s.gcRight}>
                          <Text style={[s.gcSerial, { color: subColor }]}>
                            {t('orderSuccess.codeItem.code')}
                          </Text>
                          <Text
                            style={[s.gcVal, { color: textColor }]}
                            selectable
                          >
                            {gc.code}
                          </Text>
                        </View>
                      </View>
                      {i < giftCards.length - 1 && (
                        <View
                          style={[
                            s.divider,
                            { backgroundColor: separatorColor },
                          ]}
                        />
                      )}
                    </View>
                  ))}
                </View>
              </>
            )}
            {/* Nút thanh toán — chỉ hiện khi đơn chưa thanh toán */}
            {isCardOrderPending(order.paymentStatus) && (
              <Pressable
                style={[s.payNowBtn, { backgroundColor: primaryColor }]}
                onPress={handlePayNow}
              >
                <CreditCard size={16} color="#fff" />
                <Text style={s.payNowBtnText}>{t('orderDetail.payNow')}</Text>
              </Pressable>
            )}
          </>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
})

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },

  // Empty
  emptyWrap: { paddingVertical: 48, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 14 },

  // Hero
  hero: { alignItems: 'center', paddingVertical: 20, gap: 6 },
  heroCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroTitle: { fontSize: 14, fontWeight: '500' },
  heroAmount: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { fontSize: 13 },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 4,
  },
  typeBadgeText: { fontSize: 12, fontWeight: '600' },

  // Card
  card: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  // Kiểu iOS: thụt vào bằng lề trái của dòng (16), không chạy suốt mép
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 16 },

  // Rows
  rowVal: { fontSize: 13, fontWeight: '600' },

  // Badge
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },

  // Section title
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 4,
  },

  // Gift card row
  gcRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 16,
  },
  gcLeft: { flex: 1, gap: 2 },
  gcRight: { flex: 1, gap: 2, alignItems: 'flex-end' },
  gcSerial: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  gcVal: { fontSize: 13, fontWeight: '700' },

  // Person rows (sender / recipients)
  personRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  personTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  personName: { fontSize: 14, fontWeight: '600' },
  personPhone: { fontSize: 13 },
  personMessage: { fontSize: 12, fontStyle: 'italic' },
  notifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  notifyText: { fontSize: 13, fontWeight: '600' },

  // Pay now button
  payNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  payNowBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
})
