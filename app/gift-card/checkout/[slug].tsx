/**
 * Gift Card Payment Screen — khởi tạo thanh toán + hiển thị QR + FCM-based completion.
 *
 * Perf patterns:
 * - useGiftCardOrderPayment: FCM refetch + useFocusEffect — không dùng setInterval polling
 * - QRSection memo-isolated — không re-render khi isInitiating thay đổi
 * - useAnimatedCountdown chạy trên UI thread — zero JS re-renders per tick
 * - Clear QR memory cache khi blur
 */
import { Image as ExpoImage } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import {
  CircleX,
  Download,
  Smartphone,
  Timer,
  WifiOff,
} from 'lucide-react-native'
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated'

import { ScreenContainer } from '@/components/layout'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { Skeleton } from '@/components/ui'
import {
  CardOrderPaymentMethod,
  CardOrderStatus,
  colors,
  NotificationMessageCode,
  QUERYKEY,
} from '@/constants'
import { GiftCardType } from '@/constants/gift-card.constant'
import { FOOTER_BOTTOM_EXTRA, STATIC_TOP_INSET } from '@/constants/status-bar'
import { useInitiateCardOrderPayment } from '@/hooks/use-card-order'
import {
  useCardOrderPolling,
  useGiftCardOrderPayment,
} from '@/hooks/use-gift-card-order-payment'
import { handleCardOrderExpiry } from '@/lib/gift-card-expiry'
import { qrErrorText } from '@/lib/qr-error'
import { useAnimatedCountdown } from '@/hooks/use-animated-countdown'
import { useCancelCardOrder } from '@/hooks/use-card-order'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useNotificationStore } from '@/stores'
import { navigateNative, scheduleTransitionTask } from '@/lib/navigation'
import {
  downloadAndSaveImage,
  formatCurrency,
  formatPoints,
  showToast,
} from '@/utils'
import { Text } from '@/components/ui/text'

// Payment QR expires 15 minutes after initiation
const QR_EXPIRY_SECONDS = 900

function calcExpiryFromCreatedAt(createdAt?: string): string | undefined {
  if (!createdAt) return undefined
  return new Date(
    new Date(createdAt).getTime() + QR_EXPIRY_SECONDS * 1000,
  ).toISOString()
}

function formatCountdownUI(sec: number): string {
  // Mọi chỗ gọi đều chặn sec > 0 — nhánh này chỉ để an toàn
  if (sec <= 0) return '00:00'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

// ─── Payment Countdown Badge ──────────────────────────────────────────────────

const PaymentCountdownBadge = memo(function PaymentCountdownBadge({
  secondsShared,
  onExpire,
}: {
  secondsShared: SharedValue<number>
  onExpire?: () => void
}) {
  const isDark = useColorScheme() === 'dark'
  const onExpireRef = useRef(onExpire)
  useEffect(() => {
    onExpireRef.current = onExpire
  })

  const fireExpire = useCallback(() => {
    onExpireRef.current?.()
  }, [])

  // Initialize text directly from secondsShared to avoid 0-value flash
  const [displayText, setDisplayText] = useState(() =>
    secondsShared.value > 0 ? formatCountdownUI(secondsShared.value) : '',
  )
  const updateText = useCallback((sec: number) => {
    setDisplayText(sec > 0 ? formatCountdownUI(sec) : '')
  }, [])

  // Single reaction: update text + fire expiry when countdown hits 0
  useAnimatedReaction(
    () => secondsShared.value,
    (current, previous) => {
      runOnJS(updateText)(current)
      if (current === 0 && previous !== null && previous > 0) {
        runOnJS(fireExpire)()
      }
    },
  )

  // Background color + visibility reactive on UI thread
  const pillStyle = useAnimatedStyle(
    () => ({
      backgroundColor:
        secondsShared.value <= 60
          ? isDark
            ? colors.destructive.dark
            : colors.destructive.light
          : colors.warning.light,
      opacity: secondsShared.value > 0 ? 1 : 0,
    }),
    [isDark],
  )

  return (
    <Animated.View style={[bds.pill, bds.shadow, pillStyle]}>
      <Text style={bds.text}>{displayText}</Text>
    </Animated.View>
  )
})

const bds = StyleSheet.create({
  pill: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white.light,
    letterSpacing: 0.5,
    textAlign: 'center',
    padding: 0,
    minWidth: 44,
  },
})

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function PaymentSkeleton() {
  const isDark = useColorScheme() === 'dark'
  const cardOverride = {
    backgroundColor: isDark ? colors.card.dark : colors.white.light,
    borderColor: isDark ? colors.border.dark : colors.gray[100],
  }
  return (
    <View style={sk.wrapper}>
      <View style={[sk.card, cardOverride]}>
        <Skeleton style={sk.line} />
        <Skeleton style={[sk.line, { width: '60%' }]} />
        <Skeleton style={[sk.line, { width: '40%' }]} />
      </View>
      <View style={[sk.card, cardOverride]}>
        <Skeleton style={[sk.line, { width: '50%' }]} />
        <Skeleton style={{ height: 200, borderRadius: 12 }} />
      </View>
    </View>
  )
}

const sk = StyleSheet.create({
  wrapper: { padding: 16, gap: 12, marginTop: 8 },
  card: {
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
  },
  line: { height: 16, borderRadius: 6 },
})

// ─── QR Section — memo-isolated ───────────────────────────────────────────────

const QRSection = memo(function QRSection({
  qrCode,
  totalAmount,
  primaryColor,
  isDark,
  secondsShared,
  isExpired,
}: {
  qrCode: string
  totalAmount: number
  primaryColor: string
  isDark: boolean
  secondsShared: SharedValue<number>
  isExpired: boolean
}) {
  const { t } = useTranslation('giftCard')
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const isDownloading = useRef(false)
  const [errorUrl, setErrorUrl] = useState<string | null>(null)
  const imgError = !!qrCode && errorUrl === qrCode

  const handleImgError = useCallback(
    () => setErrorUrl(qrCode ?? null),
    [qrCode],
  )
  const handleImgRetry = useCallback(() => setErrorUrl(null), [])

  const handleDownload = useCallback(() => {
    if (isDownloading.current || !qrCode) return
    isDownloading.current = true
    void downloadAndSaveImage(qrCode, `gift_card_qr_${Date.now()}`).finally(
      () => {
        isDownloading.current = false
      },
    )
  }, [qrCode])

  // Countdown row hides on UI thread when expired or at 0
  const countdownRowStyle = useAnimatedStyle(() => ({
    display: secondsShared.value > 0 && !isExpired ? 'flex' : 'none',
  }))

  // Text updated via runOnJS — animatedProps on TextInput.value unreliable in Reanimated 4.x
  const [countdownText, setCountdownText] = useState(() =>
    secondsShared.value > 0
      ? t('payment.expiresIn', { time: formatCountdownUI(secondsShared.value) })
      : '',
  )
  const updateCountdownText = useCallback(
    (sec: number) => {
      setCountdownText(
        sec > 0 ? t('payment.expiresIn', { time: formatCountdownUI(sec) }) : '',
      )
    },
    [t],
  )
  useAnimatedReaction(
    () => secondsShared.value,
    (current) => {
      runOnJS(updateCountdownText)(current)
    },
  )

  return (
    <View
      style={[
        qs.container,
        { borderColor: isDark ? colors.border.dark : colors.gray[200] },
      ]}
    >
      <View style={qs.qrWrap}>
        {isExpired ? (
          <View style={qs.expiredOverlay}>
            <Timer size={32} color={colors.gray[400]} />
            <Text style={[qs.expiredText, { color: subColor }]}>
              {t('payment.qrExpired')}
            </Text>
          </View>
        ) : imgError ? (
          <Pressable style={qs.expiredOverlay} onPress={handleImgRetry}>
            <WifiOff size={32} color={colors.gray[400]} />
            <Text style={[qs.expiredText, { color: subColor }]}>
              {t('payment.qrLoadError')}
            </Text>
          </Pressable>
        ) : (
          <ExpoImage
            source={qrCode}
            contentFit="contain"
            cachePolicy="none"
            style={qs.qrImage}
            onError={handleImgError}
          />
        )}
      </View>

      <View style={qs.infoRow}>
        <Text style={[qs.totalLabel, { color: subColor }]}>
          {t('payment.amountLabel')}
        </Text>
        <Text style={[qs.totalAmount, { color: primaryColor }]}>
          {formatCurrency(totalAmount)}
        </Text>
      </View>

      <Animated.View
        style={[
          qs.countdownRow,
          { backgroundColor: `${primaryColor}15` },
          countdownRowStyle,
        ]}
      >
        <Timer size={14} color={primaryColor} />
        <Text style={[qs.countdownText, { color: primaryColor }]}>
          {countdownText}
        </Text>
      </Animated.View>

      {!isExpired && (
        <Pressable
          style={[qs.downloadBtn, { borderColor: primaryColor }]}
          onPress={handleDownload}
        >
          <Download size={13} color={primaryColor} />
          <Text style={[qs.downloadText, { color: primaryColor }]}>
            {t('payment.downloadQR')}
          </Text>
        </Pressable>
      )}

      <View style={qs.noteRow}>
        <Text style={[qs.note, { color: subColor }]}>
          {t('payment.qrInstructions')}
        </Text>
      </View>
    </View>
  )
})

const qs = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  qrWrap: {
    width: 200,
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.white.light,
  },
  qrImage: { width: '100%', height: '100%' },
  expiredOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gray[100],
  },
  expiredText: { fontSize: 14, fontWeight: '600' },
  infoRow: { alignItems: 'center', gap: 2 },
  totalLabel: { fontSize: 13 },
  totalAmount: { fontSize: 20, fontWeight: '800' },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  countdownText: {
    fontSize: 13,
    fontWeight: '600',
    padding: 0,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  downloadText: { fontSize: 13, fontWeight: '600' },
  noteRow: { paddingHorizontal: 8 },
  note: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
})

// ─── Payment Success Screen ───────────────────────────────────────────────────

const GiftCardPaymentSuccessScreen = memo(
  function GiftCardPaymentSuccessScreen({
    orderSlug,
    cardTitle,
    primaryColor,
    isDark,
    onViewDetail,
  }: {
    orderSlug: string
    cardTitle?: string
    primaryColor: string
    isDark: boolean
    onViewDetail: () => void
  }) {
    const { t } = useTranslation('giftCard')
    const { bottom } = useSafeAreaInsets()
    const screenBg = isDark ? colors.background.dark : colors.background.light

    // Tab Thẻ quà đã bỏ — về Trang chủ (có ví xu vừa nạp). Màn ở root stack
    // nên về tab bằng dismissTo (replace sang tab bị bỏ qua / dựng thêm bộ tab)
    const router = useRouter()
    const handleGoHome = useCallback(() => {
      router.dismissTo('/(tabs)/home')
    }, [router])

    return (
      <ScreenContainer
        edges={['top']}
        style={{ flex: 1, backgroundColor: screenBg }}
      >
        <View style={[suc.container, { paddingBottom: bottom + 24 }]}>
          <ExpoImage
            // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
            source={require('@/assets/images/food/order-success.png')}
            style={suc.image}
            contentFit="contain"
          />
          <Text style={[suc.title, { color: primaryColor }]}>
            {t('payment.successTitle')}
          </Text>
          <Text
            style={[
              suc.subtitle,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {cardTitle
              ? t('payment.successSubtitleCard', { cardTitle })
              : t('payment.successSubtitleOrder', { slug: orderSlug })}
          </Text>

          <View style={suc.actions}>
            <Pressable
              onPress={onViewDetail}
              style={[
                suc.btnSecondary,
                {
                  backgroundColor: isDark
                    ? colors.border.dark
                    : colors.gray[100],
                  borderColor: isDark ? colors.gray[500] : colors.gray[300],
                  flex: 1,
                },
              ]}
            >
              <Text
                style={[
                  suc.btnSecondaryText,
                  { color: isDark ? colors.gray[200] : colors.gray[700] },
                ]}
              >
                {t('payment.viewDetail')}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleGoHome}
              style={[
                suc.btnPrimary,
                { backgroundColor: primaryColor, flex: 1 },
              ]}
            >
              <Text style={suc.btnPrimaryText}>{t('payment.goHome')}</Text>
            </Pressable>
          </View>
        </View>
      </ScreenContainer>
    )
  },
)

const suc = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  image: { width: 200, height: 200, marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  actions: { width: '100%', flexDirection: 'row', gap: 12, marginTop: 16 },
  btnPrimary: {
    height: 50,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white.light,
  },
  btnSecondary: {
    height: 50,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  btnSecondaryText: { fontSize: 15, fontWeight: '600' },
})

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function GiftCardPaymentScreen() {
  const { t } = useTranslation('giftCard')
  const { slug, from } = useLocalSearchParams<{
    slug: string
    from?: string
  }>()
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()

  const { order, isPending, refetch } = useGiftCardOrderPayment(slug)
  const { mutate: initiatePayment, isPending: isInitiating } =
    useInitiateCardOrderPayment()
  const { mutate: cancelOrder } = useCancelCardOrder()

  const [qrCode, setQrCode] = useState<string | null>(null)
  /** Lượt tạo mã gần nhất: BE báo thành công mà không có mã QR. */
  const [gotNoImage, setGotNoImage] = useState(false)
  /** Lý do lượt tạo mã gần nhất hỏng; hiện tại chỗ vì toast tự tắt. */
  const [qrError, setQrError] = useState<string | null>(null)
  const [isExpired, setIsExpired] = useState(false)

  const [isRefreshing, setIsRefreshing] = useState(false)
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    await refetch()
    setIsRefreshing(false)
  }, [refetch])

  // Expiry — counted from orderDate (set at order creation, before QR initiation)
  const expiryTime = useMemo(
    () => calcExpiryFromCreatedAt(order?.orderDate),
    [order?.orderDate],
  )

  // FCM-based success detection — immediate, no refetch wait
  // Mirrors usePaymentStatusDetector pattern from food/drink payment
  const fcmPaid = useNotificationStore((s) =>
    s.notifications.some(
      (n) =>
        !n.isRead &&
        n.message === NotificationMessageCode.CARD_ORDER_PAID &&
        n.metadata?.order === slug,
    ),
  )

  // Stateful: once true, stays true (prevents revert when notification gets marked as read
  // before the refetched order data arrives)
  const [showSuccess, setShowSuccess] = useState(false)
  useEffect(() => {
    if (
      !showSuccess &&
      (fcmPaid || order?.paymentStatus === CardOrderStatus.COMPLETED)
    ) {
      setShowSuccess(true)
    }
  }, [fcmPaid, order?.paymentStatus, showSuccess])

  // UI-thread countdown — starts as soon as order loads, not waiting for QR
  const activeQR = qrCode ?? order?.payment?.qrCode ?? null
  // Ngân hàng không trả ảnh QR thì BE vẫn lưu thanh toán rỗng và trả lại đúng
  // nó ở các lần sau ⇒ tạo lại vô ích, mời đặt đơn mới
  const noQrImage = !activeQR && (gotNoImage || !!order?.payment?.slug)
  const qrMessage = activeQR
    ? null
    : noQrImage
      ? t('payment.qrNoImage')
      : qrError
  const secondsShared = useAnimatedCountdown({
    expiresAt: expiryTime,
    enabled: !!order && !isExpired,
  })

  // Hết hạn: hỏi lại server trước khi huỷ — khách có thể vừa chuyển khoản.
  // Đã trả thì showSuccess tự bật theo order.paymentStatus.
  const handleExpire = useCallback(() => {
    setIsExpired(true)
    if (!slug) return
    void handleCardOrderExpiry({
      refetch,
      cancel: () => cancelOrder(slug, { onSettled: () => void refetch() }),
    })
  }, [slug, cancelOrder, refetch])

  useCardOrderPolling(refetch, !!activeQR && !isExpired && !showSuccess)

  const [isCheckingStatus, setIsCheckingStatus] = useState(false)
  const handleCheckStatus = useCallback(async () => {
    setIsCheckingStatus(true)
    try {
      const res = await refetch()
      if (res.data?.paymentStatus !== CardOrderStatus.COMPLETED) {
        showToast(t('payment.notPaidYet'), 'info')
      }
    } finally {
      setIsCheckingStatus(false)
    }
  }, [refetch, t])

  // Bridge expiry from UI thread → JS (fires regardless of QR state)
  useAnimatedReaction(
    () => secondsShared.value,
    (current, previous) => {
      if (current === 0 && previous !== null && previous > 0) {
        runOnJS(handleExpire)()
      }
    },
  )

  // Thanh toán xong: làm mới lịch sử mua, thẻ của tôi, số dư xu
  const queryClient = useQueryClient()
  useEffect(() => {
    if (showSuccess && slug) {
      scheduleTransitionTask(() => {
        // Lịch sử mua (trước còn "Chờ thanh toán"), thẻ của tôi, số dư xu
        void queryClient.invalidateQueries({ queryKey: [QUERYKEY.cardOrder] })
        void queryClient.invalidateQueries({
          queryKey: [QUERYKEY.userGiftCards],
        })
        void queryClient.invalidateQueries({
          queryKey: [QUERYKEY.profile, 'balance'],
        })
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSuccess])

  // Clear QR image memory on blur
  useFocusEffect(
    useCallback(() => {
      return () => {
        queueMicrotask(() => ExpoImage.clearMemoryCache())
      }
    }, []),
  )

  const handleViewDetail = useCallback(() => {
    if (slug) {
      navigateNative.replace(
        `/gift-card/order-success/${slug}` as Parameters<
          typeof navigateNative.replace
        >[0],
      )
    }
  }, [slug])

  // Từ màn mua: quay lại để giữ lựa chọn cũ. Từ nơi khác (danh sách đơn, Trang
  // chủ): không có màn mua ở dưới, mở màn mua đúng loại đơn.
  const orderType = order?.type
  const handleReorder = useCallback(() => {
    if (from === 'buy') {
      navigateNative.back()
      return
    }
    const query =
      orderType === GiftCardType.GIFT
        ? 'intent=gift'
        : orderType === GiftCardType.BUY
          ? 'intent=gift&method=code'
          : 'intent=self'
    navigateNative.replace(
      `/gift-card/buy?${query}` as Parameters<typeof navigateNative.replace>[0],
    )
  }, [from, orderType])

  const isCancelled = order?.paymentStatus === CardOrderStatus.CANCELLED

  // Memoize badge so FloatingHeader (memo'd) doesn't re-render per parent render.
  // Show as soon as order loads — countdown starts from orderDate, not QR initiation.
  // secondsShared is a stable SharedValue ref — safe as memo dep.
  const countdownRight = useMemo(() => {
    if (!order || isExpired || isCancelled || showSuccess) return undefined
    return (
      <PaymentCountdownBadge
        secondsShared={secondsShared}
        onExpire={handleExpire}
      />
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, isExpired, isCancelled, showSuccess])

  const handleInitiatePayment = useCallback(() => {
    if (!slug) return
    setQrError(null)
    initiatePayment(
      {
        cardorderSlug: slug,
        paymentMethod: CardOrderPaymentMethod.BANK_TRANSFER,
      },
      {
        onSuccess: (res) => {
          const code = res.result?.payment?.qrCode
          if (code) setQrCode(code)
          else setGotNoImage(true)
          void refetch()
        },
        onError: (error) => {
          setQrError(qrErrorText(error))
          // Lỗi vẫn hỏi lại: đơn có thể đã có mã (hết giờ chờ ngân hàng)
          void refetch()
        },
      },
    )
  }, [slug, initiatePayment, refetch])

  // Colors
  const bg = isDark ? colors.background.dark : colors.background.light
  const cardBg = isDark ? colors.card.dark : colors.white.light
  const borderColor = isDark ? colors.border.dark : colors.gray[200]
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  const totalAmount = (order?.cardPrice ?? 0) * (order?.quantity ?? 0)
  const alreadyHasQR = !!order?.payment?.qrCode

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader
        title={t('payment.title')}
        disableBlur
        rightElement={countdownRight}
      />

      {isPending ? (
        <View style={{ marginTop: STATIC_TOP_INSET + 56 }}>
          <PaymentSkeleton />
        </View>
      ) : !order ? (
        <View style={[s.empty, { marginTop: STATIC_TOP_INSET + 56 }]}>
          <CircleX size={48} color={colors.gray[400]} />
          <Text style={[s.emptyText, { color: subColor }]}>
            {t('payment.notFound')}
          </Text>
        </View>
      ) : showSuccess ? (
        <GiftCardPaymentSuccessScreen
          orderSlug={slug ?? ''}
          cardTitle={order?.cardTitle}
          primaryColor={primaryColor}
          isDark={isDark}
          onViewDetail={handleViewDetail}
        />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[
              s.scrollContent,
              {
                paddingTop: STATIC_TOP_INSET + 64,
                paddingBottom: bottom + 120,
              },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                progressViewOffset={STATIC_TOP_INSET + 64}
              />
            }
          >
            {/* Order info */}
            <View style={[s.card, { backgroundColor: cardBg, borderColor }]}>
              <Text style={[s.cardTitle, { color: textColor }]}>
                {t('payment.orderInfo')}
              </Text>
              <View style={s.infoRows}>
                <View style={s.infoRow}>
                  <Text style={[s.infoKey, { color: subColor }]}>
                    {t('payment.cardLabel')}
                  </Text>
                  <Text
                    style={[s.infoVal, { color: textColor }]}
                    numberOfLines={1}
                  >
                    {order.cardTitle}
                  </Text>
                </View>
                <View style={s.infoRow}>
                  <Text style={[s.infoKey, { color: subColor }]}>
                    {t('payment.pointsPerCard')}
                  </Text>
                  <Text style={[s.infoVal, { color: primaryColor }]}>
                    {t('payment.pointsValue', {
                      points: formatPoints(order.cardPoint ?? 0),
                    })}
                  </Text>
                </View>
                <View style={s.infoRow}>
                  <Text style={[s.infoKey, { color: subColor }]}>
                    {t('orderDetail.quantity')}
                  </Text>
                  <Text style={[s.infoVal, { color: textColor }]}>
                    {t('payment.quantityCards', { count: order.quantity })}
                  </Text>
                </View>
                <View style={[s.divider, { backgroundColor: borderColor }]} />
                <View style={s.infoRow}>
                  <Text
                    style={[s.infoKey, { color: subColor, fontWeight: '600' }]}
                  >
                    {t('payment.totalAmount')}
                  </Text>
                  <Text
                    style={[
                      s.infoVal,
                      { color: textColor, fontWeight: '800', fontSize: 16 },
                    ]}
                  >
                    {formatCurrency(totalAmount || order.totalAmount)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Payment method */}
            {!isCancelled && !alreadyHasQR && !qrCode && (
              <View style={[s.card, { backgroundColor: cardBg, borderColor }]}>
                <Text style={[s.cardTitle, { color: textColor }]}>
                  {t('payment.paymentMethodSection')}
                </Text>
                <View style={[s.methodRow, { borderColor }]}>
                  <View
                    style={[
                      s.methodIcon,
                      { backgroundColor: `${primaryColor}18` },
                    ]}
                  >
                    <Smartphone size={20} color={primaryColor} />
                  </View>
                  <View style={s.methodInfo}>
                    <Text style={[s.methodLabel, { color: textColor }]}>
                      {t('payment.bankTransfer')}
                    </Text>
                    <Text style={[s.methodDesc, { color: subColor }]}>
                      {t('payment.bankTransferDesc')}
                    </Text>
                  </View>
                  <View style={[s.methodRadio, { borderColor: primaryColor }]}>
                    <View
                      style={[
                        s.methodRadioDot,
                        { backgroundColor: primaryColor },
                      ]}
                    />
                  </View>
                </View>
              </View>
            )}

            {/* Cancelled state */}
            {isCancelled && (
              <View
                style={[
                  s.card,
                  s.cancelledCard,
                  {
                    backgroundColor: cardBg,
                    borderColor: colors.destructive.light,
                  },
                ]}
              >
                <CircleX size={24} color={colors.destructive.light} />
                <Text
                  style={[s.cancelledText, { color: colors.destructive.light }]}
                >
                  {t('payment.orderCancelled')}
                </Text>
              </View>
            )}

            {/* QR code */}
            {activeQR && !isCancelled && (
              <QRSection
                qrCode={activeQR}
                totalAmount={totalAmount || order.totalAmount}
                primaryColor={primaryColor}
                isDark={isDark}
                secondsShared={secondsShared}
                isExpired={isExpired}
              />
            )}
          </ScrollView>

          {/* Sticky footer */}
          {!isCancelled && (
            <View
              style={[
                s.footer,
                {
                  paddingBottom: bottom + FOOTER_BOTTOM_EXTRA,
                  backgroundColor: bg,
                  borderTopColor: borderColor,
                },
              ]}
            >
              {!!qrMessage && !isExpired && (
                <Text
                  testID="qr-error"
                  accessibilityRole="alert"
                  style={[
                    s.qrError,
                    {
                      color: isDark
                        ? colors.destructive.dark
                        : colors.destructive.light,
                    },
                  ]}
                >
                  {qrMessage}
                </Text>
              )}
              {activeQR && !isExpired ? (
                // Already showing QR — refetch button
                <Pressable
                  onPress={() => void handleCheckStatus()}
                  disabled={isCheckingStatus}
                  accessibilityRole="button"
                  style={[
                    s.footerBtn,
                    {
                      backgroundColor: isDark
                        ? colors.border.dark
                        : colors.gray[100],
                    },
                  ]}
                >
                  {isCheckingStatus ? (
                    <ActivityIndicator color={textColor} />
                  ) : (
                    <Text style={[s.footerBtnText, { color: textColor }]}>
                      {t('payment.checkStatus')}
                    </Text>
                  )}
                </Pressable>
              ) : isExpired || noQrImage ? (
                // Hết hạn / đơn không có mã QR — quay lại để đặt đơn mới
                <Pressable
                  onPress={handleReorder}
                  style={[s.footerBtn, { backgroundColor: primaryColor }]}
                >
                  <Text
                    style={[s.footerBtnText, { color: colors.white.light }]}
                  >
                    {t('payment.reorder')}
                  </Text>
                </Pressable>
              ) : (
                // Initial — show pay button
                <Pressable
                  onPress={handleInitiatePayment}
                  disabled={isInitiating}
                  style={[
                    s.footerBtn,
                    {
                      backgroundColor: primaryColor,
                      opacity: isInitiating ? 0.7 : 1,
                    },
                  ]}
                >
                  {isInitiating ? (
                    <ActivityIndicator color={colors.white.light} />
                  ) : (
                    <Text
                      style={[s.footerBtnText, { color: colors.white.light }]}
                    >
                      {t('payment.generateQR')}
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, gap: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { fontSize: 15 },

  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },

  infoRows: { gap: 10 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoKey: { fontSize: 14 },
  infoVal: {
    fontSize: 14,
    fontWeight: '500',
    maxWidth: '55%',
    textAlign: 'right',
  },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },

  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  methodIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodInfo: { flex: 1, gap: 2 },
  methodLabel: { fontSize: 14, fontWeight: '600' },
  methodDesc: { fontSize: 12 },
  methodRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  cancelledCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cancelledText: { fontSize: 14, fontWeight: '600', flex: 1 },

  footer: {
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qrError: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 10,
  },
  footerBtn: {
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: { fontSize: 16, fontWeight: '700' },
})
