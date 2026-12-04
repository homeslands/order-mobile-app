/**
 * CoinTransactionDetailSheet — chi tiết giao dịch xu, khớp danh sách mới:
 * - Phần đầu: icon / dấu / màu / nhãn cùng nguồn với dòng danh sách, mô tả BE
 *   ở dòng phụ
 * - Nhóm thông tin kẻ thụt kiểu iOS (DetailGroup / DetailRow)
 * - IN + GIFT_CARD: hiển thị panel thẻ quà tặng (ảnh, tên, serial)
 * - OUT + CARD_ORDER: hiển thị mã đơn # + button xem chi tiết đơn thẻ
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import dayjs from 'dayjs'
import { Check, Clipboard as ClipboardIcon } from 'lucide-react-native'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Clipboard,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  colors,
  PointTransactionObjectType,
  PointTransactionType,
} from '@/constants'
import { useAndroidBackDismiss } from '@/hooks/use-android-back-dismiss'
import { useUserGiftCardBySlug } from '@/hooks/use-gift-cards'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useUserStore } from '@/stores'
import type { IPointTransaction } from '@/types'
import { formatPoints } from '@/utils'
import { coinTxLabelKey } from '@/utils/coin-transaction-label'
import { coinTxLook } from '@/components/coin/coin-tx-row'
import {
  DetailGroup,
  DetailHero,
  DetailRow,
} from '@/components/ui/detail-sheet-parts'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'

// ─── Constants ────────────────────────────────────────────────────────────────

const SNAP_POINTS = ['70%']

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
      <Text
        className="font-sans-semibold"
        style={[ci.val, { color: textColor }]}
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

const ci = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  val: { fontSize: 14 },
})

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean
  transaction: IPointTransaction
  onClose: () => void
}

// ─── Sheet ────────────────────────────────────────────────────────────────────

export const CoinTransactionDetailSheet = memo(
  function CoinTransactionDetailSheet({
    visible,
    transaction,
    onClose,
  }: Props) {
    const sheetRef = useRef<BottomSheetModal>(null)
    const { bottom } = useSafeAreaInsets()
    const isDark = useColorScheme() === 'dark'
    const primaryColor = usePrimaryColor()
    const { t } = useTranslation('profile')
    // const router = useRouter()
    const userSlug = useUserStore((s) => s.userInfo?.slug)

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

    // Normalize to lowercase for robust API value comparison
    const txType = transaction.type?.toLowerCase()
    const txObjType = transaction.objectType?.toLowerCase()

    const isIn = txType === PointTransactionType.IN
    const isOut = txType === PointTransactionType.OUT
    const isGiftCardIn =
      isIn && txObjType === PointTransactionObjectType.GIFT_CARD

    // Fetch gift card only for IN + GIFT_CARD
    const { data: giftCard, isLoading: isLoadingCard } = useUserGiftCardBySlug(
      isGiftCardIn && visible ? userSlug : null,
      isGiftCardIn && visible ? transaction.objectSlug : null,
    )

    // Cùng icon / dấu / màu / nhãn với dòng ở danh sách xu
    const look = coinTxLook({ type: txType, objectType: txObjType }, isDark)
    const textColor = isDark ? colors.foreground.dark : colors.foreground.light
    const labelKey = coinTxLabelKey({
      type: txType,
      objectType: txObjType,
    })

    const formattedDate = useMemo(
      () =>
        transaction.createdAt
          ? dayjs(transaction.createdAt).format('HH:mm · DD/MM/YYYY')
          : '—',
      [transaction.createdAt],
    )

    const typeLabel = useMemo(() => {
      const map: Record<string, string> = {
        [PointTransactionType.IN]: 'profile.coin.typeIn',
        [PointTransactionType.OUT]: 'profile.coin.typeOut',
      }
      const key = labelKey ?? map[txType]
      return key ? t(key) : transaction.type
    }, [labelKey, txType, transaction.type, t])

    // const handleViewOrder = useCallback(() => {
    //   onClose()
    //   if (txObjType === PointTransactionObjectType.CARD_ORDER) {
    //     router.push(`/gift-card/order-success/${transaction.objectSlug}` as never)
    //   } else if (txObjType === PointTransactionObjectType.ORDER && transaction.objectSlug) {
    //     navigateNative.push(`/order/${transaction.objectSlug}` as Parameters<typeof navigateNative.push>[0])
    //   } else {
    //     router.push('/profile/history' as never)
    //   }
    // }, [onClose, router, transaction.objectSlug, txObjType])

    useEffect(() => {
      if (visible) sheetRef.current?.present()
      else sheetRef.current?.dismiss()
    }, [visible])
    // Android: Back đóng sheet thay vì rơi xuống điều hướng
    const dismissSheet = useCallback(() => sheetRef.current?.dismiss(), [])
    useAndroidBackDismiss(visible, dismissSheet)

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
          <DetailHero
            Icon={look.Icon}
            color={look.color}
            title={typeLabel}
            amount={`${look.sign}${formatPoints(Math.abs(transaction.points))} ${t(
              'profile.coin.unit',
            )}`}
            sub={transaction.desc || undefined}
            isDark={isDark}
          />

          <DetailGroup isDark={isDark}>
            <DetailRow
              label={t('profile.coin.transactionDate')}
              first
              isDark={isDark}
            >
              <Text
                className="font-sans-semibold"
                style={[s.rowVal, { color: textColor }]}
              >
                {formattedDate}
              </Text>
            </DetailRow>
            {/* Mã đơn — chỉ hiện cho OUT type */}
            {isOut && !!transaction.objectSlug && (
              <DetailRow label={t('profile.coin.orderCode')} isDark={isDark}>
                <CopyableInline
                  value={`#${transaction.objectSlug}`}
                  primaryColor={primaryColor}
                  textColor={textColor}
                />
              </DetailRow>
            )}
          </DetailGroup>

          {/* Thẻ quà đã nạp — chỉ cho IN + GIFT_CARD */}
          {isGiftCardIn && (
            <DetailGroup isDark={isDark}>
              {isLoadingCard ? (
                <ActivityIndicator color={primaryColor} style={s.loading} />
              ) : giftCard ? (
                <>
                  <DetailRow
                    label={t('profile.coin.giftCardName')}
                    first
                    isDark={isDark}
                  >
                    <Text
                      className="font-sans-semibold"
                      style={[s.rowVal, { color: textColor }]}
                      numberOfLines={2}
                    >
                      {giftCard.cardName}
                    </Text>
                  </DetailRow>
                  <DetailRow label="Serial" isDark={isDark}>
                    <CopyableInline
                      value={giftCard.serial}
                      primaryColor={primaryColor}
                      textColor={textColor}
                    />
                  </DetailRow>
                </>
              ) : null}
            </DetailGroup>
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
  loading: { paddingVertical: 20 },
})
