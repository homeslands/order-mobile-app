/**
 * LoyaltyPointDetailSheet — chi tiết giao dịch điểm tích luỹ, khớp danh sách
 * mới (màn điểm tích luỹ): phần đầu căn giữa (icon / dấu / màu theo loại lấy
 * cùng nguồn với dòng danh sách) → nhóm thông tin kẻ thụt kiểu iOS → đơn hàng
 * liên quan → nút xem chi tiết đơn.
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { Check, Clipboard as ClipboardIcon } from 'lucide-react-native'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Clipboard,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { getOrderBySlug } from '@/api'
import { loyaltyTxLook } from '@/components/loyalty-point/loyalty-tx-row'
import { orderStatusBg } from '@/components/order-history/order-status-badge'
import {
  DetailGroup,
  DetailHero,
  DetailRow,
  StatusPill,
} from '@/components/ui/detail-sheet-parts'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import {
  colors,
  LoyaltyPointHistoryType,
  LoyaltyPointTransactionStatus,
} from '@/constants'
import { useAndroidBackDismiss } from '@/hooks/use-android-back-dismiss'
import { useOrderBySlug } from '@/hooks/use-order'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { navigateNative } from '@/lib/navigation'
import type { OrderHistoryStatus } from '@/lib/order-history-status'
import type { ILoyaltyPointHistory } from '@/types'
import { OrderStatus, OrderTypeEnum, type IOrderDetail } from '@/types'
import { formatCurrency, formatPoints } from '@/utils'

// ─── Constants ────────────────────────────────────────────────────────────────

const SNAP_POINTS = ['80%']

const TYPE_LABEL_KEY: Record<string, string> = {
  [LoyaltyPointHistoryType.ADD]: 'profile.points.add',
  [LoyaltyPointHistoryType.USE]: 'profile.points.use',
  [LoyaltyPointHistoryType.RESERVE]: 'profile.points.reserve',
  [LoyaltyPointHistoryType.REFUND]: 'profile.points.refund',
}

// Trạng thái đơn → bốn mức màu của nhãn trạng thái đơn (order-status-badge)
const ORDER_STATUS_TONE: Record<string, OrderHistoryStatus> = {
  [OrderStatus.PAID]: 'completed',
  [OrderStatus.COMPLETED]: 'completed',
  [OrderStatus.PENDING]: 'unpaid',
  [OrderStatus.SHIPPING]: 'paid',
  [OrderStatus.FAILED]: 'failed',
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
    <View style={s.copyRow}>
      <Text
        className="font-sans-semibold"
        style={[s.rowVal, { color: textColor }]}
        numberOfLines={1}
      >
        {value}
      </Text>
      <Pressable onPress={handleCopy} hitSlop={10}>
        {copied ? (
          <Check size={14} color={colors.success.solid} />
        ) : (
          <ClipboardIcon size={14} color={primaryColor} />
        )}
      </Pressable>
    </View>
  )
}

// ─── OrderItemRow ─────────────────────────────────────────────────────────────

const OrderItemRow = memo(function OrderItemRow({
  item,
  textColor,
  subColor,
}: {
  item: IOrderDetail
  textColor: string
  subColor: string
}) {
  const productName = item.variant?.product?.name ?? '—'
  const sizeName = item.variant?.size?.name ?? ''
  const label = sizeName ? `${productName} (${sizeName})` : productName
  return (
    <View style={s.itemRow}>
      <Text style={[s.itemName, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[s.itemQty, { color: subColor }]}>×{item.quantity}</Text>
      <Text
        className="font-sans-semibold"
        style={[s.itemPrice, { color: textColor }]}
      >
        {formatCurrency(item.subtotal)}
      </Text>
    </View>
  )
})

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  history: ILoyaltyPointHistory | null
  onCloseSheet?: () => void
}

// ─── Sheet ────────────────────────────────────────────────────────────────────

export const LoyaltyPointDetailHistoryDialog = memo(
  function LoyaltyPointDetailHistoryDialog({
    isOpen,
    onOpenChange,
    history,
    onCloseSheet,
  }: Props) {
    const sheetRef = useRef<BottomSheetModal>(null)
    const { bottom } = useSafeAreaInsets()
    const isDark = useColorScheme() === 'dark'
    const primaryColor = usePrimaryColor()
    const queryClient = useQueryClient()
    const { t } = useTranslation('profile')

    useEffect(() => {
      if (isOpen) sheetRef.current?.present()
      else sheetRef.current?.dismiss()
    }, [isOpen])
    // Android: Back đóng sheet thay vì rơi xuống điều hướng
    const dismissSheet = useCallback(() => sheetRef.current?.dismiss(), [])
    useAndroidBackDismiss(isOpen, dismissSheet)

    const handleClose = useCallback(() => {
      onOpenChange(false)
      onCloseSheet?.()
    }, [onOpenChange, onCloseSheet])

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

    const orderSlug = history?.orderSlug ?? ''
    const { data: orderRes, isPending: loadingOrder } = useOrderBySlug(
      isOpen && !!orderSlug ? orderSlug : null,
    )
    const order = orderRes?.result

    const handleViewOrder = useCallback(() => {
      if (!orderSlug) return
      queryClient.prefetchQuery({
        queryKey: ['order', orderSlug],
        queryFn: () => getOrderBySlug(orderSlug),
      })
      handleClose()
      navigateNative.push(
        `/order/${orderSlug}` as Parameters<typeof navigateNative.push>[0],
      )
    }, [orderSlug, queryClient, handleClose])

    // ── Derived ──────────────────────────────────────────────────────────────

    // Cùng icon / dấu / màu với dòng ở danh sách điểm
    const look = loyaltyTxLook(history?.type ?? '', isDark)
    const textColor = isDark ? colors.foreground.dark : colors.foreground.light
    const subColor = isDark ? colors.gray[400] : colors.gray[500]

    const formattedDate = useMemo(
      () => (history ? dayjs(history.date).format('HH:mm · DD/MM/YYYY') : '—'),
      [history],
    )
    const typeLabel = useMemo(() => {
      const key = history?.type ? TYPE_LABEL_KEY[history.type] : undefined
      return key ? t(key) : (history?.type ?? '—')
    }, [history, t])

    const isPending = history?.status === LoyaltyPointTransactionStatus.PENDING
    const hasOrder = !!orderSlug
    const orderItems = order?.orderItems ?? []

    const orderStatus = useMemo(() => {
      if (!order) return null
      const labelKey: Record<string, string> = {
        [OrderStatus.PAID]: 'profile.orderStatus.completed',
        [OrderStatus.COMPLETED]: 'profile.orderStatus.completed',
        [OrderStatus.PENDING]: 'profile.orderStatus.pending',
        [OrderStatus.SHIPPING]: 'profile.orderStatus.shipping',
        [OrderStatus.FAILED]: 'profile.orderStatus.failed',
      }
      const tone = ORDER_STATUS_TONE[order.status]
      return {
        label: labelKey[order.status]
          ? t(labelKey[order.status])
          : order.status,
        color: tone ? orderStatusBg(tone) : subColor,
      }
    }, [order, t, subColor])

    const orderTypeLabel = useMemo(() => {
      if (!order) return ''
      const typeMap: Record<string, string> = {
        [OrderTypeEnum.AT_TABLE]: t('profile.orderType.atTable'),
        [OrderTypeEnum.TAKE_OUT]: t('profile.orderType.takeOut'),
        [OrderTypeEnum.DELIVERY]: t('profile.orderType.delivery'),
      }
      return typeMap[order.type] ?? order.type
    }, [order, t])

    const statusColor = isPending
      ? isDark
        ? colors.warning.textDark
        : colors.warning.textLight
      : isDark
        ? colors.success.dark
        : colors.success.solid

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
        onDismiss={handleClose}
      >
        <BottomSheetScrollView
          contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {!history ? (
            <ActivityIndicator
              color={primaryColor}
              style={{ paddingVertical: 48 }}
            />
          ) : (
            <>
              <DetailHero
                Icon={look.Icon}
                color={look.color}
                title={typeLabel}
                amount={`${look.sign}${formatPoints(Math.abs(history.points))} ${t(
                  'profile.points.point',
                  { count: history.points },
                )}`}
                sub={`${t('profile.points.lastPoints')}: ${formatPoints(
                  history.lastPoints,
                )} ${t('profile.points.point', { count: history.lastPoints })}`}
                isDark={isDark}
              />

              <DetailGroup isDark={isDark}>
                <DetailRow
                  label={t('profile.points.status')}
                  first
                  isDark={isDark}
                >
                  <StatusPill
                    label={
                      isPending
                        ? t('profile.points.pendingStatus')
                        : t('profile.points.confirmedStatus')
                    }
                    color={statusColor}
                  />
                </DetailRow>
                <DetailRow
                  label={t('profile.points.transactionDate')}
                  isDark={isDark}
                >
                  <Text
                    className="font-sans-semibold"
                    style={[s.rowVal, { color: textColor }]}
                  >
                    {formattedDate}
                  </Text>
                </DetailRow>
                {hasOrder && (
                  <DetailRow
                    label={t('profile.points.orderSlug')}
                    isDark={isDark}
                  >
                    <CopyableInline
                      value={orderSlug}
                      primaryColor={primaryColor}
                      textColor={textColor}
                    />
                  </DetailRow>
                )}
              </DetailGroup>

              {hasOrder && (
                <>
                  <Text
                    className="font-sans-semibold"
                    style={[s.sectionTitle, { color: textColor }]}
                  >
                    {t('profile.points.relatedOrder')}
                  </Text>
                  {loadingOrder ? (
                    <DetailGroup isDark={isDark}>
                      <ActivityIndicator
                        size="small"
                        color={primaryColor}
                        style={s.loading}
                      />
                    </DetailGroup>
                  ) : order && orderStatus ? (
                    <>
                      <DetailGroup isDark={isDark}>
                        <DetailRow label={orderTypeLabel} first isDark={isDark}>
                          <StatusPill
                            label={orderStatus.label}
                            color={orderStatus.color}
                          />
                        </DetailRow>
                        {orderItems.length > 0 && (
                          <View style={s.items}>
                            {orderItems.map((item) => (
                              <OrderItemRow
                                key={item.slug}
                                item={item}
                                textColor={textColor}
                                subColor={subColor}
                              />
                            ))}
                          </View>
                        )}
                        <DetailRow
                          label={t('profile.points.orderTotal')}
                          isDark={isDark}
                        >
                          <Text
                            className="font-sans-semibold"
                            style={[s.rowVal, { color: textColor }]}
                          >
                            {formatCurrency(order.subtotal)}
                          </Text>
                        </DetailRow>
                        {(order.accumulatedPointsToUse ?? 0) > 0 && (
                          <DetailRow
                            label={t('profile.points.pointsUsedInOrder')}
                            isDark={isDark}
                          >
                            {/* Nhãn là "Điểm đã dùng" — hiện điểm, không tiền */}
                            <Text
                              className="font-sans-semibold"
                              style={[
                                s.rowVal,
                                {
                                  color: isDark
                                    ? colors.destructive.dark
                                    : colors.destructive.light,
                                },
                              ]}
                            >
                              −{formatPoints(order.accumulatedPointsToUse)}{' '}
                              {t('profile.points.point', {
                                count: order.accumulatedPointsToUse,
                              })}
                            </Text>
                          </DetailRow>
                        )}
                      </DetailGroup>

                      {/* Style tĩnh — Pressable style dạng hàm mất bố cục
                          trên máy thật */}
                      <TouchableOpacity
                        onPress={handleViewOrder}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        style={[s.viewBtn, { borderColor: primaryColor }]}
                      >
                        <Text
                          className="font-sans-semibold"
                          style={[s.viewBtnText, { color: primaryColor }]}
                        >
                          {t('profile.points.viewOrderDetail')}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <DetailGroup isDark={isDark}>
                      <Text style={[s.notFound, { color: subColor }]}>
                        {t('profile.points.orderNotFound')}
                      </Text>
                    </DetailGroup>
                  )}
                </>
              )}
            </>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    )
  },
)

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  rowVal: { fontSize: 14 },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 16, marginTop: 8 },
  loading: { paddingVertical: 16 },
  items: { paddingHorizontal: 16, paddingBottom: 10, gap: 6 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemName: { flex: 1, fontSize: 13 },
  itemQty: { fontSize: 12, minWidth: 26, textAlign: 'right' },
  itemPrice: { fontSize: 13, minWidth: 70, textAlign: 'right' },
  notFound: { fontSize: 13, textAlign: 'center', paddingVertical: 16 },
  viewBtn: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewBtnText: { fontSize: 15 },
})
