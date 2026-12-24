/**
 * Nạp xu / Tặng xu (spec 2026-12-02 mục 5.3, 5.4, 10) — một màn, hai chế độ
 * theo ý định: `/gift-card/buy?intent=self|gift[&method=wallet|code]`.
 *
 * - Nạp xu (SELF): mệnh giá + số lượng; chặn trước theo số dư tối đa của BE
 *   (coin-policy) — mệnh giá vượt trần mờ, bộ đếm dừng ở trần.
 * - Tặng xu: chọn cách tặng — Gửi vào ví người nhận (GIFT, danh sách người
 *   nhận) hoặc Gửi mã thẻ (BUY, số lượng). Đổi cách không xoá lựa chọn.
 * - Nạp xu bấm là đặt; Tặng xu qua sheet xác nhận. Đặt đơn + tạo QR → màn
 *   thanh toán.
 *
 * Lựa chọn sống trong màn, không lưu bản nháp (đã bỏ giỏ thẻ).
 */
import { type Href, Redirect, useLocalSearchParams } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, useColorScheme, View } from 'react-native'

import { BuyFooter } from '@/components/gift-card/buy/buy-footer'
import { CardOrderConfirmSheet } from '@/components/gift-card/buy/card-order-confirm-sheet'
import { DenominationGrid } from '@/components/gift-card/buy/denomination-grid'
import { GiftMethodSwitch } from '@/components/gift-card/buy/gift-method-switch'
import { QuantityRow } from '@/components/gift-card/buy/quantity-row'
import {
  RecipientList,
  type RecipientValue,
} from '@/components/gift-card/recipient-list'
import { RecipientSheet } from '@/components/gift-card/recipient-sheet'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { QueryErrorState } from '@/components/ui/query-error-state'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { GiftCardType } from '@/constants/gift-card.constant'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useCoinBalance } from '@/hooks/use-coin-balance'
import { useGiftCardTypeOptions } from '@/hooks/use-gift-card-type-options'
import { useGiftCards } from '@/hooks/use-gift-cards'
import { useMaxBalance } from '@/hooks/use-max-balance'
import { usePlaceCardOrder } from '@/hooks/use-place-card-order'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRecentRecipients } from '@/hooks/use-recent-recipients'
import { useUserStore } from '@/stores'
import type { IGiftCard } from '@/types'
import {
  type BuyIntent,
  buySummary,
  type GiftMethod,
} from '@/utils/buy-summary'
import { maxSelfQuantity, QTY_HARD_CAP } from '@/utils/coin-limit'
import { formatPoints } from '@/utils/format'
import { pickRecentRecipients } from '@/utils/recent-recipients'

const OTHER: Record<GiftMethod, GiftMethod> = { wallet: 'code', code: 'wallet' }

export default function GiftCardBuyScreen() {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const params = useLocalSearchParams<{ intent?: string; method?: string }>()
  const intent: BuyIntent = params.intent === 'gift' ? 'gift' : 'self'
  const userSlug = useUserStore((s) => s.userInfo?.slug)

  // ── Lựa chọn trong màn ───────────────────────────────────────────────────
  const [card, setCard] = useState<IGiftCard | null>(null)
  const [qty, setQty] = useState(1)
  const [method, setMethod] = useState<GiftMethod>(
    params.method === 'code' ? 'code' : 'wallet',
  )
  const [recipients, setRecipients] = useState<RecipientValue[]>([])
  const [sheet, setSheet] = useState<{
    visible: boolean
    editing: { index: number; value: RecipientValue } | null
    session: number
  }>({ visible: false, editing: null, session: 0 })
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [inlineError, setInlineError] = useState<string | null>(null)

  // ── Dữ liệu ──────────────────────────────────────────────────────────────
  const {
    data: cardsData,
    isPending: cardsLoading,
    isError: cardsError,
    refetch: refetchCards,
  } = useGiftCards(undefined)
  const cards = useMemo(
    () => (cardsData?.items ?? []).filter((c) => c.isActive !== false),
    [cardsData],
  )
  const coin = useCoinBalance(intent === 'self')
  const balance = coin.hasData ? coin.balance : undefined
  const { maxBalance } = useMaxBalance(intent === 'self' && !!userSlug)
  const { lockMap, refetch: refetchFlags } = useGiftCardTypeOptions()
  const { orders } = useRecentRecipients(userSlug, intent === 'gift')

  // ── Khoá theo cờ BE ──────────────────────────────────────────────────────
  const locked = useMemo(
    () => ({
      self: lockMap[GiftCardType.SELF] === true,
      wallet: lockMap[GiftCardType.GIFT] === true,
      code: lockMap[GiftCardType.BUY] === true,
    }),
    [lockMap],
  )
  const methodLocks = useMemo(
    () => ({ wallet: locked.wallet, code: locked.code }),
    [locked],
  )
  // Cách đang chọn bị khoá mà cách kia mở → dùng cách kia (không ghi đè lựa
  // chọn của khách trong state)
  const activeMethod: GiftMethod =
    methodLocks[method] && !methodLocks[OTHER[method]] ? OTHER[method] : method
  const intentLocked =
    intent === 'self' ? locked.self : locked.wallet && locked.code

  // ── Giới hạn (Nạp xu) ────────────────────────────────────────────────────
  const maxQty =
    intent === 'self' && card
      ? maxSelfQuantity(card.points, balance, maxBalance)
      : QTY_HARD_CAP
  const effQty = Math.max(1, Math.min(qty, Math.max(1, maxQty)))
  const disabledSlugs = useMemo(
    () =>
      intent === 'self'
        ? cards
            .filter((c) => maxSelfQuantity(c.points, balance, maxBalance) === 0)
            .map((c) => c.slug)
        : [],
    [intent, cards, balance, maxBalance],
  )
  const overCap = intent === 'self' && card ? maxQty === 0 : false

  const summary = buySummary({
    intent,
    method: activeMethod,
    card: card ? { price: card.price, point: card.points } : undefined,
    qty: effQty,
    recipients,
  })
  const summaryText = !card
    ? ''
    : summary.key === 'self'
      ? t('buy.footerSelf', { coins: formatPoints(summary.coins ?? 0) })
      : summary.key === 'wallet'
        ? t('buy.footerWallet', {
            cards: summary.cards,
            people: summary.people,
            count: summary.cards,
          })
        : t('buy.footerCode', { cards: summary.cards, count: summary.cards })

  const canContinue =
    !!card &&
    !intentLocked &&
    !overCap &&
    summary.cards > 0 &&
    (intent === 'self' || activeMethod === 'code' || recipients.length > 0)

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleSelectCard = useCallback((c: IGiftCard) => {
    setCard(c)
    setInlineError(null)
  }, [])
  const handleQty = useCallback((v: number) => {
    setQty(v)
    setInlineError(null)
  }, [])
  const handleMethod = useCallback((m: GiftMethod) => {
    setMethod(m)
    setInlineError(null)
  }, [])

  const openAdd = useCallback(
    () =>
      setSheet((s) => ({
        visible: true,
        editing: null,
        session: s.session + 1,
      })),
    [],
  )
  const openEdit = useCallback(
    (index: number) => {
      const value = recipients[index]
      if (value)
        setSheet((s) => ({
          visible: true,
          editing: { index, value },
          session: s.session + 1,
        }))
    },
    [recipients],
  )
  const closeSheet = useCallback(
    () => setSheet((s) => ({ ...s, visible: false })),
    [],
  )
  const submitRecipient = useCallback(
    (value: RecipientValue, index: number | null) => {
      setRecipients((list) =>
        index === null
          ? [...list, value]
          : list.map((r, i) => (i === index ? value : r)),
      )
      setSheet((s) => ({ ...s, visible: false, editing: null }))
      setInlineError(null)
    },
    [],
  )
  const removeRecipient = useCallback(
    (index: number) =>
      setRecipients((list) => list.filter((_, i) => i !== index)),
    [],
  )
  const changeRecipientQty = useCallback(
    (index: number, quantity: number) =>
      setRecipients((list) =>
        list.map((r, i) => (i === index ? { ...r, quantity } : r)),
      ),
    [],
  )
  // Số chưa có tài khoản → gửi mã thẻ cho họ (giữ mệnh giá / số lượng)
  const sendCodeInstead = useCallback(() => {
    setSheet((s) => ({ ...s, visible: false, editing: null }))
    setMethod('code')
  }, [])

  const recentRecipients = useMemo(
    () =>
      pickRecentRecipients(
        orders ?? [],
        recipients.map((r) => r.phone),
      ),
    [orders, recipients],
  )

  const handleTypeLocked = useCallback(() => {
    setConfirmOpen(false)
    void refetchFlags()
  }, [refetchFlags])
  const handleExceedMax = useCallback(() => {
    setConfirmOpen(false)
    setInlineError(
      intent === 'self'
        ? t('buy.error.exceedMaxSelf')
        : t('buy.error.exceedMaxGift'),
    )
  }, [intent, t])
  const { place, isPending } = usePlaceCardOrder({
    onTypeLocked: handleTypeLocked,
    onExceedMax: handleExceedMax,
  })

  const openConfirm = useCallback(() => setConfirmOpen(true), [])
  const handleRetryCards = useCallback(
    () => void refetchCards(),
    [refetchCards],
  )
  const closeConfirm = useCallback(() => setConfirmOpen(false), [])

  const cardOrderType =
    intent === 'self'
      ? GiftCardType.SELF
      : activeMethod === 'wallet'
        ? GiftCardType.GIFT
        : GiftCardType.BUY

  const handlePlace = useCallback(() => {
    if (!card || !userSlug) return
    // Đặt xong (đã sang màn thanh toán) thì đóng sheet — quay lại màn này mà
    // sheet còn mở, bấm lần nữa là ra đơn thứ hai
    void place({
      customerSlug: userSlug,
      cardSlug: card.slug,
      cardOrderType,
      quantity: summary.cards,
      totalAmount: summary.total,
      cardVersion: card.version ?? 1,
      receipients:
        cardOrderType === GiftCardType.GIFT
          ? recipients.map((r) => ({
              recipientSlug: r.recipientSlug,
              quantity: r.quantity,
              message: r.message,
            }))
          : [],
    }).then(() => setConfirmOpen(false))
  }, [
    card,
    userSlug,
    place,
    cardOrderType,
    summary.cards,
    summary.total,
    recipients,
  ])

  // ── Hiển thị ─────────────────────────────────────────────────────────────
  const pageBg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const dangerColor = isDark
    ? colors.destructive.dark
    : colors.destructive.light
  const skeletonBg = isDark ? colors.border.dark : colors.gray[100]
  // Mỗi phần một thẻ trắng như Home — chế độ tối cần viền
  const cardStyle = {
    backgroundColor: isDark ? colors.card.dark : colors.card.light,
    borderWidth: isDark ? 1 : 0,
    borderColor: isDark ? colors.border.dark : colors.border.light,
  }

  if (!userSlug) return <Redirect href={'/auth/login' as Href} />

  const selfHint =
    intent !== 'self' || maxBalance === null || !card
      ? undefined
      : effQty >= maxQty
        ? t('buy.atCapHint')
        : t('buy.maxBalanceHint', { max: formatPoints(maxBalance) })

  const typeLabel =
    cardOrderType === GiftCardType.SELF
      ? t('checkout.confirm.typeSelf')
      : cardOrderType === GiftCardType.GIFT
        ? t('checkout.confirm.typeGift')
        : t('checkout.confirm.typeBuy')

  return (
    <View style={[s.container, { backgroundColor: pageBg }]}>
      <FloatingHeader
        title={intent === 'self' ? t('buy.titleSelf') : t('buy.titleGift')}
      />

      <ScrollView
        style={s.scroll}
        contentContainerStyle={[
          s.content,
          // Header nổi cao STATIC_TOP_INSET + 78 (nút 44 + đệm) — 64 làm tiêu
          // đề phần đầu kẹt dưới lớp mờ (thấy trên máy thật)
          { paddingTop: STATIC_TOP_INSET + 80 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {intentLocked && (
          <Text style={[s.lockedNote, { color: dangerColor }]}>
            {intent === 'self' ? t('buy.lockedSelf') : t('buy.lockedGift')}
          </Text>
        )}

        {/* Nạp xu: số dư hiện tại — biết còn chỗ bao nhiêu trước khi chọn */}
        {intent === 'self' && (
          <View testID="buy-section" style={[s.card, cardStyle, s.balanceRow]}>
            <Text style={[s.balanceLabel, { color: subColor }]}>
              {t('buy.balanceNow')}
            </Text>
            <Text
              className="font-sans-bold"
              style={[s.balanceValue, { color: textColor }]}
            >
              {balance === undefined
                ? '—'
                : t('buy.coinsUnit', { value: formatPoints(balance) })}
            </Text>
          </View>
        )}

        {intent === 'gift' && (
          <View testID="buy-section" style={[s.card, cardStyle]}>
            <Text
              className="font-sans-semibold"
              style={[s.heading, { color: textColor }]}
            >
              {t('buy.method')}
            </Text>
            <GiftMethodSwitch
              value={activeMethod}
              onChange={handleMethod}
              locked={methodLocks}
              primaryColor={primaryColor}
            />
          </View>
        )}

        <View testID="buy-section" style={[s.card, cardStyle]}>
          <Text
            className="font-sans-semibold"
            style={[s.heading, { color: textColor }]}
          >
            {t('buy.denomination')}
          </Text>
          {cardsLoading ? (
            // Cùng dáng ảnh lớn + chip khi đã có dữ liệu
            <View testID="denom-skeleton" style={s.skeletonWrap}>
              <View
                testID="denom-skeleton-hero"
                style={[s.skeletonHero, { backgroundColor: skeletonBg }]}
              />
              <View style={s.skeletonGrid}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <View
                    key={i}
                    testID={`denom-skeleton-chip-${i}`}
                    style={[s.skeletonChip, { backgroundColor: skeletonBg }]}
                  />
                ))}
              </View>
            </View>
          ) : cardsError && !cardsData ? (
            <QueryErrorState onRetry={handleRetryCards} />
          ) : (
            <DenominationGrid
              cards={cards}
              selectedSlug={card?.slug}
              disabledSlugs={disabledSlugs}
              onSelect={handleSelectCard}
              primaryColor={primaryColor}
            />
          )}
          {intent === 'self' &&
            maxBalance !== null &&
            disabledSlugs.length > 0 && (
              <Text style={[s.note, { color: subColor }]}>
                {t('buy.overCapHint', { max: formatPoints(maxBalance) })}
              </Text>
            )}
        </View>

        {intent === 'gift' && activeMethod === 'wallet' ? (
          <View style={s.section}>
            <Text
              className="font-sans-semibold"
              style={[s.heading, { color: textColor }]}
            >
              {t('buy.recipients')}
            </Text>
            <RecipientList
              recipients={recipients}
              maxQty={QTY_HARD_CAP}
              showLimit={false}
              primaryColor={primaryColor}
              onAdd={openAdd}
              onEdit={openEdit}
              onRemove={removeRecipient}
              onChangeQty={changeRecipientQty}
            />
          </View>
        ) : (
          <View testID="buy-section" style={[s.card, cardStyle]}>
            <QuantityRow
              label={t('buy.quantity')}
              value={effQty}
              max={Math.max(1, maxQty)}
              onChange={handleQty}
              hint={selfHint}
            />
          </View>
        )}
      </ScrollView>

      {/* Mua cho mình không qua sheet xác nhận — lưu ý phạm vi dùng thẻ hiện
          ngay trên chân màn trước khi đặt */}
      {intent === 'self' && (
        <Text style={[s.disclaimer, { color: subColor }]}>
          {t('checkout.disclaimer')}
        </Text>
      )}
      {!!inlineError && (
        <Text style={[s.inlineError, { color: dangerColor }]}>
          {inlineError}
        </Text>
      )}
      <BuyFooter
        total={card ? summary.total : 0}
        summary={summaryText}
        disabled={!canContinue}
        loading={isPending}
        // Mua cho mình: không có người nhận để soát lại, bấm là đặt. Tặng thẻ
        // giữ sheet xác nhận — nhầm số người nhận thì thẻ nạp nhầm, không đổi
        // được (đơn thẻ không có endpoint sửa)
        onContinue={intent === 'self' ? handlePlace : openConfirm}
        label={intent === 'self' ? t('buy.placeAndPay') : undefined}
        primaryColor={primaryColor}
      />

      {intent === 'gift' && (
        <RecipientSheet
          visible={sheet.visible}
          sessionKey={sheet.session}
          editing={sheet.editing}
          recipients={recipients}
          maxQty={QTY_HARD_CAP}
          primaryColor={primaryColor}
          onSubmit={submitRecipient}
          onClose={closeSheet}
          recentRecipients={recentRecipients}
          onSendCodeInstead={locked.code ? undefined : sendCodeInstead}
          defaultQty={recipients.length === 0 ? effQty : 1}
        />
      )}

      {card && (
        <CardOrderConfirmSheet
          visible={confirmOpen}
          onDismiss={closeConfirm}
          typeLabel={typeLabel}
          cardTitle={card.title}
          unitPrice={card.price}
          qty={summary.cards}
          coins={intent === 'self' ? summary.coins : undefined}
          recipients={
            cardOrderType === GiftCardType.GIFT ? recipients : undefined
          }
          total={summary.total}
          submitting={isPending}
          onSubmit={handlePlace}
        />
      )}
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  section: { gap: 12, marginTop: 4 },
  card: { borderRadius: 16, padding: 16, gap: 14 },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  balanceLabel: { fontSize: 14 },
  balanceValue: { fontSize: 16 },
  heading: { fontSize: 16 },
  note: { fontSize: 12, lineHeight: 17 },
  skeletonWrap: { gap: 14 },
  skeletonHero: { width: '100%', aspectRatio: 1.6, borderRadius: 16 },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skeletonChip: { width: '30%', flexGrow: 1, height: 46, borderRadius: 12 },
  lockedNote: { fontSize: 14 },
  disclaimer: {
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 16,
    paddingTop: 8,
    textAlign: 'center',
  },
  inlineError: {
    fontSize: 13,
    paddingHorizontal: 16,
    paddingVertical: 8,
    textAlign: 'center',
  },
})
