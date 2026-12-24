import { ScreenContainer } from '@/components/layout'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { useFocusEffect } from '@react-navigation/native'
import { Image as ExpoImage } from 'expo-image'
import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import {
  ChevronRight,
  CircleAlert,
  CircleX,
  Download,
  Ticket,
  WifiOff,
} from 'lucide-react-native'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { ScrollView as GestureScrollView } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import PaymentMethodRadioGroup from '@/components/radio/payment-method-radio-group'
import { Skeleton } from '@/components/ui'
import {
  colors,
  NotificationMessageCode,
  PaymentMethod,
  TAB_ROUTES,
} from '@/constants'
import { FOOTER_BOTTOM_EXTRA, STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  PAID_NOTIFICATION_CODES,
  useInitiatePayment,
  useInitiatePublicPayment,
  useOrderBySlug,
  usePaymentStatusDetector,
  useRunAfterTransition,
  useUpdatePublicVoucherInOrder,
  useUpdateVoucherInOrder,
} from '@/hooks'
import { CountdownBadge } from '@/components/order/countdown-badge'
import { useCoinBalance } from '@/hooks/use-coin-balance'
import { useLoyaltyPoints } from '@/hooks/use-loyalty-point'
import { usePackageCheckout } from '@/hooks/use-package-checkout'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { navigateNative } from '@/lib/navigation'
import { getOrderHistoryStatus } from '@/lib/order-history-status'
import { hexToRgba } from '@/lib/utils'
import {
  getBankTransferState,
  type PayButtonMode,
} from '@/lib/payment-bank-transfer'
import { useNotificationStore, useUserStore } from '@/stores'
import { OrderStatus } from '@/types'
import {
  calculateOrderDisplayAndTotals,
  downloadAndSaveImage,
  formatCurrency,
  showErrorToast,
  showErrorToastMessage,
  showToast,
} from '@/utils'
import {
  getPackagePayBlocker,
  isPackageInvoice,
} from '@/utils/service-package-order'

import LoyaltyPointsInput from './loyalty-points-input'
import VoucherConflictBottomSheet from './voucher-conflict-bottom-sheet'
import { VoucherSheetInPayment } from './voucher-sheet-in-payment'
import { PaymentOrderInfoCard } from './payment-order-info-card'
import { PaymentProductItem } from './payment-product-item'
import { PaymentSummaryCard } from './payment-summary-card'
import { PointConfirmDialog } from './payment-point-confirm-dialog'
import { Text } from '@/components/ui/text'

// DEV-only: sample VietQR image for testing download when bank sandbox is unavailable
const DEV_SAMPLE_QR_URL = __DEV__
  ? 'https://img.vietqr.io/image/VCB-1234567890-compact2.png?amount=100000&addInfo=TEST%20SAMPLE&accountName=TREND%20COFFEE'
  : null

function PaymentSkeletonShell() {
  const isDark = useColorScheme() === 'dark'
  const cardStyle = {
    backgroundColor: isDark ? colors.card.dark : colors.white.light,
    borderColor: isDark ? colors.border.dark : colors.gray[100],
  }
  return (
    <ScreenContainer
      edges={['top']}
      style={{
        flex: 1,
        backgroundColor: isDark
          ? colors.background.dark
          : colors.background.light,
      }}
    >
      <View
        style={[
          skeletonStyles.header,
          {
            backgroundColor: isDark ? colors.card.dark : colors.white.light,
            borderBottomColor: isDark ? colors.border.dark : colors.gray[200],
          },
        ]}
      >
        <Skeleton
          style={{ width: 32, height: 32, borderRadius: 16, marginRight: 12 }}
        />
        <Skeleton style={{ height: 20, width: 192, borderRadius: 6 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={[skeletonStyles.card, cardStyle]}>
          <Skeleton style={{ height: 16, width: 128, borderRadius: 6 }} />
          <Skeleton style={{ height: 24, width: 160, borderRadius: 6 }} />
          <Skeleton style={{ height: 16, width: 112, borderRadius: 6 }} />
          <Skeleton style={{ height: 16, width: 96, borderRadius: 6 }} />
        </View>
        <View style={[skeletonStyles.card, cardStyle]}>
          <Skeleton style={{ height: 16, width: 160, borderRadius: 6 }} />
          <Skeleton style={{ height: 40, width: '100%', borderRadius: 8 }} />
          <Skeleton style={{ height: 40, width: '100%', borderRadius: 8 }} />
        </View>
      </ScrollView>
    </ScreenContainer>
  )
}

const skeletonStyles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.white.light,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.gray[200],
  },
  card: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: colors.white.light,
    borderWidth: 1,
    borderColor: colors.gray[100],
    padding: 16,
    gap: 12,
  },
})

const pSectionStyles = StyleSheet.create({
  // card: { marginBottom: 16, borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  cardHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // cardHeaderText: { fontSize: 14, fontWeight: '500' },
  cardBody: { padding: 16 },
})

// ─── QRSection — memo-isolated so it doesn't re-render on isInitiating changes ─

const QRSection = React.memo(function QRSection({
  qrCode,
  paymentQrCode,
  subtotal,
  primaryColor,
  isDark,
}: {
  qrCode: string | null
  paymentQrCode: string | null | undefined
  subtotal: number
  primaryColor: string
  isDark: boolean
}) {
  const { t } = useTranslation('menu')
  const isDownloading = useRef(false)
  const [errorUrl, setErrorUrl] = useState<string | null>(null)

  const activeQrUrl = qrCode || paymentQrCode || ''
  const imgError = !!activeQrUrl && errorUrl === activeQrUrl

  const handleImgError = useCallback(
    () => setErrorUrl(activeQrUrl),
    [activeQrUrl],
  )
  const handleImgRetry = useCallback(() => setErrorUrl(null), [])

  const handleDownload = useCallback(() => {
    if (isDownloading.current || !activeQrUrl) return
    isDownloading.current = true
    void downloadAndSaveImage(activeQrUrl, `payment_qr_${Date.now()}`).finally(
      () => {
        isDownloading.current = false
      },
    )
  }, [activeQrUrl])

  const errorBg = isDark ? colors.border.dark : colors.gray[100]
  const errorTextColor = isDark ? colors.gray[400] : colors.gray[500]

  return (
    <View
      style={[
        ps.qrSection,
        { borderTopColor: isDark ? colors.border.dark : colors.gray[100] },
      ]}
    >
      <View style={ps.qrCenter}>
        {imgError ? (
          <Pressable
            style={[ps.qrImage, ps.qrErrorWrap, { backgroundColor: errorBg }]}
            onPress={handleImgRetry}
          >
            <WifiOff size={22} color={colors.gray[400]} />
            <Text style={[ps.qrErrorText, { color: errorTextColor }]}>
              {t('paymentMethod.qrLoadError')}
            </Text>
          </Pressable>
        ) : (
          <ExpoImage
            source={activeQrUrl}
            style={ps.qrImage}
            contentFit="contain"
            cachePolicy="memory"
            onError={handleImgError}
          />
        )}
        <View style={ps.qrInfoCol}>
          <View style={ps.qrTotalRow}>
            <Text
              style={[
                ps.smText,
                { color: isDark ? colors.gray[300] : colors.gray[700] },
              ]}
            >
              {t('paymentMethod.total')}:
            </Text>
            <Text style={[ps.lgBold, { color: primaryColor }]}>
              {formatCurrency(subtotal)}
            </Text>
          </View>
          <View style={ps.qrNoteRow}>
            <CircleAlert size={12} color="#3b82f6" />
            <Text
              style={[
                ps.xsText,
                {
                  color: isDark ? colors.gray[400] : colors.gray[500],
                  textAlign: 'center',
                },
              ]}
            >
              {t('paymentMethod.paymentNote')}
            </Text>
          </View>
          <Pressable
            onPress={handleDownload}
            style={[ps.qrDownloadBtn, { borderColor: primaryColor }]}
          >
            <Download size={13} color={primaryColor} />
            <Text style={[ps.qrDownloadText, { color: primaryColor }]}>
              {t('paymentMethod.downloadQRCode')}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
})

// ─── PaymentMethodSection (isolates qrCode + isInitiatingPayment state) ────

const NO_METHODS: PaymentMethod[] = []

const PaymentMethodSection = React.memo(function PaymentMethodSection({
  order,
  primaryColor,
  isDark,
  selectedMethod,
  onMethodChange,
  onConflict,
  isInitiating,
  qrCode,
  qrStale,
  coinBalance,
  servicePackage,
}: {
  order: NonNullable<ReturnType<typeof useOrderBySlug>['data']>['result']
  primaryColor: string
  isDark: boolean
  /** null ⇒ radio tự lấy lựa chọn của nó / defaultValue; '' ⇒ không chọn gì. */
  selectedMethod: string | null
  onMethodChange: (method: PaymentMethod, transactionId?: string) => void
  onConflict: (blockedMethod: PaymentMethod) => void
  isInitiating: boolean
  /** QR đang hợp lệ để hiện (đã tính sẵn ở getBankTransferState). */
  qrCode: string | null
  /** Tổng tiền đã đổi sau khi tạo QR: ẩn QR, nhắc tạo lại. */
  qrStale: boolean
  coinBalance?: number
  /** Có khi đơn trả được bằng gói (getPackagePayBlocker = null). */
  servicePackage?: { name: string; remainingToday: number }
}) {
  const { t } = useTranslation('menu')
  const { t: tPayment } = useTranslation('payment')

  // Phương thức đã trả xong: khoá lại. Ghi nhớ để PaymentMethodRadioGroup
  // không nhận mảng / object mới mỗi lần render (mất memo, tính lại danh sách).
  const paidMethod =
    order?.payment?.paymentMethod &&
    order.payment.statusMessage === OrderStatus.COMPLETED
      ? (order.payment.paymentMethod as PaymentMethod)
      : null
  const disabledMethods = useMemo(
    () => (paidMethod ? [paidMethod] : NO_METHODS),
    [paidMethod],
  )
  const disabledReasons = useMemo(
    () =>
      paidMethod
        ? ({ [paidMethod]: t('paymentMethod.alreadyPaid') } as Record<
            PaymentMethod,
            string
          >)
        : undefined,
    [paidMethod, t],
  )

  if (!order || order.status !== OrderStatus.PENDING) return null

  return (
    <View
      style={[
        ps.card,
        {
          backgroundColor: isDark ? colors.card.dark : colors.white.light,
          borderColor: isDark ? colors.border.dark : colors.gray[100],
        },
      ]}
    >
      <View
        style={[
          pSectionStyles.cardHeader,
          {
            backgroundColor: isDark ? colors.background.dark : colors.gray[50],
            borderBottomColor: isDark ? colors.border.dark : colors.gray[100],
          },
        ]}
      >
        <Text
          style={[
            ps.semibold,
            { color: isDark ? colors.gray[50] : colors.gray[900] },
          ]}
        >
          {t('paymentMethod.title')}
        </Text>
      </View>
      <View style={pSectionStyles.cardBody}>
        <PaymentMethodRadioGroup
          order={order}
          value={selectedMethod}
          defaultValue={order.payment?.paymentMethod || null}
          disabledMethods={disabledMethods}
          disabledReasons={disabledReasons}
          onSelect={onMethodChange}
          onConflict={onConflict}
          coinBalance={coinBalance}
          servicePackage={servicePackage}
        />
      </View>
      {isInitiating && (
        <View style={ps.processingRow}>
          <ActivityIndicator size="small" color={primaryColor} />
          <Text
            style={[
              ps.xsText,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {t('paymentMethod.processing')}
          </Text>
        </View>
      )}
      {qrStale && selectedMethod === PaymentMethod.BANK_TRANSFER && (
        <Text style={[ps.xsText, ps.qrStaleNote, { color: primaryColor }]}>
          {tPayment('order.qrStale')}
        </Text>
      )}
      {qrCode && (
        <QRSection
          qrCode={qrCode}
          paymentQrCode={undefined}
          subtotal={order.subtotal || 0}
          primaryColor={primaryColor}
          isDark={isDark}
        />
      )}
    </View>
  )
})

// ─── Payment Success Screen ──────────────────────────────────────────────────

const PaymentSuccessScreen = React.memo(function PaymentSuccessScreen({
  orderSlug,
  primaryColor,
  isDark,
  onViewDetail,
}: {
  orderSlug: string
  primaryColor: string
  isDark: boolean
  onViewDetail: () => void
}) {
  const { t } = useTranslation('menu')
  const insets = useSafeAreaInsets()
  const screenBg = isDark ? colors.background.dark : colors.background.light

  const handleGoMenu = useCallback(() => {
    navigateNative.replace(TAB_ROUTES.MENU)
  }, [])

  return (
    <ScreenContainer
      edges={['top']}
      style={{ flex: 1, backgroundColor: screenBg }}
    >
      <View style={[suc.container, { paddingBottom: insets.bottom + 24 }]}>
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
          {t('payment.successSubtitle', { slug: orderSlug })}
        </Text>

        <View style={suc.actions}>
          <Pressable
            onPress={onViewDetail}
            style={[
              suc.btnSecondary,
              {
                backgroundColor: isDark ? colors.border.dark : colors.gray[100],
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
              {t('payment.viewOrderDetail')}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleGoMenu}
            style={[suc.btnPrimary, { backgroundColor: primaryColor, flex: 1 }]}
          >
            <Text style={suc.btnPrimaryText}>{t('payment.goToMenu')}</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  )
})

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

// ─── Bottom Action Bar (memo-isolated for style stability) ──────────────────

const BottomActionBar = React.memo(function BottomActionBar({
  insetBottom,
  isDark,
  mode,
  isBusy,
  primaryColor,
  onSubmit,
  payLabel,
  children,
}: {
  insetBottom: number
  isDark: boolean
  mode: PayButtonMode
  /** Đang tạo thanh toán hoặc đang kiểm tra trạng thái. */
  isBusy: boolean
  primaryColor: string
  onSubmit: () => void
  /** Chữ nút ở chế độ 'pay' (vd. "Trả bằng gói"); mặc định "Thanh toán". */
  payLabel?: string
  children?: React.ReactNode
}) {
  const { t } = useTranslation('menu')
  const { t: tCommon } = useTranslation('common')
  const { t: tPayment } = useTranslation('payment')

  const barStyle = useMemo(
    () => ({
      paddingBottom: insetBottom + FOOTER_BOTTOM_EXTRA,
      backgroundColor: isDark ? colors.card.dark : colors.white.light,
      borderTopColor: isDark ? colors.border.dark : colors.gray[200],
    }),
    [insetBottom, isDark],
  )

  const isExpired = mode === 'expired'
  const isDisabled = isExpired || mode === 'noMethod' || isBusy
  const btnStyle = useMemo(
    () => ({
      backgroundColor: isExpired
        ? isDark
          ? colors.destructive.dark
          : colors.destructive.light
        : mode !== 'noMethod'
          ? primaryColor
          : isDark
            ? colors.gray[600]
            : colors.gray[300],
      opacity: isExpired ? 0.7 : 1,
    }),
    [isExpired, isDark, mode, primaryColor],
  )

  const label =
    mode === 'expired'
      ? tPayment('order.expiredButton')
      : mode === 'noMethod'
        ? t('paymentMethod.noMethodSelected')
        : mode === 'check'
          ? tPayment('order.checkPayment')
          : mode === 'regenerate'
            ? tPayment('order.regenerateQr')
            : (payLabel ?? tCommon('common.checkout'))

  return (
    <View style={[ps.bottomBar, barStyle]}>
      <Pressable
        onPress={isDisabled ? undefined : onSubmit}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[ps.checkoutBtn, btnStyle]}
      >
        {isBusy ? (
          <ActivityIndicator color={colors.white.light} />
        ) : (
          <Text style={ps.checkoutBtnText}>{label}</Text>
        )}
      </Pressable>
      {children}
    </View>
  )
})

// ─── Main Page ──────────────────────────────────────────────────────────────

function PaymentPageContent() {
  const { t } = useTranslation('menu')
  const { t: tCommon } = useTranslation('common')
  const { t: tPayment } = useTranslation('payment')
  const {
    order: orderSlug,
    from,
    paidBy,
  } = useLocalSearchParams<{
    order: string
    from?: string
    paidBy?: string
  }>()

  const getPaymentMethodLabel = useCallback(
    (method: PaymentMethod | null): string => {
      if (!method) return ''
      const keyMap: Record<PaymentMethod, string> = {
        [PaymentMethod.BANK_TRANSFER]:
          'voucherSheet.paymentMethod.bankTransfer',
        [PaymentMethod.CASH]: 'voucherSheet.paymentMethod.cash',
        [PaymentMethod.POINT]: 'voucherSheet.paymentMethod.point',
        [PaymentMethod.CREDIT_CARD]: 'voucherSheet.paymentMethod.creditCard',
        [PaymentMethod.SERVICE_PACKAGE]:
          'voucherSheet.paymentMethod.servicePackage',
      }
      return tPayment(keyMap[method]) ?? method
    },
    [tPayment],
  )
  const isDark = useColorScheme() === 'dark'
  const primaryColor = isDark ? colors.primary.dark : colors.primary.light

  const insets = useSafeAreaInsets()
  const {
    data: orderResponse,
    isPending,
    isError: isOrderError,
    refetch: refetchOrder,
  } = useOrderBySlug(orderSlug)
  const order = orderResponse?.result
  const screenBg = isDark ? colors.background.dark : colors.background.light

  const [isRefreshing, setIsRefreshing] = useState(false)
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    await refetchOrder()
    setIsRefreshing(false)
  }, [refetchOrder])

  const markNotificationRead = useNotificationStore((s) => s.markAsRead)

  const handleViewDetail = useCallback(() => {
    const paid = useNotificationStore
      .getState()
      .notifications.find(
        (n) =>
          PAID_NOTIFICATION_CODES.has(n.message as NotificationMessageCode) &&
          n.metadata?.order === orderSlug,
      )
    if (paid) markNotificationRead(paid.slug)
    navigateNative.replace(
      `/order/${orderSlug}` as Parameters<typeof navigateNative.replace>[0],
    )
  }, [markNotificationRead, orderSlug])

  const orderItems = useMemo(() => order?.orderItems || [], [order?.orderItems])
  const voucher = useMemo(() => order?.voucher ?? null, [order?.voucher])

  const { displayItemMap, cartTotals } = useMemo(() => {
    const { displayItems, cartTotals } = calculateOrderDisplayAndTotals(
      orderItems,
      voucher,
    )
    const map = new Map<string, (typeof displayItems)[number]>()
    for (const di of displayItems) map.set(di.slug, di)
    return { displayItemMap: map, cartTotals }
  }, [orderItems, voucher])

  const handleBack = useCallback(() => {
    if (from === 'history') {
      navigateNative.back()
    } else {
      navigateNative.replace(TAB_ROUTES.HOME)
    }
  }, [from])

  const [paymentSubmittedAt, setPaymentSubmittedAt] = useState<number | null>(
    null,
  )
  const [isExpired, setIsExpired] = useState(false)
  const handleExpire = useCallback(() => {
    setIsExpired(true)
    void refetchOrder()
  }, [refetchOrder])

  // Memoize so FloatingHeader (memo'd) doesn't re-render on every parent render.
  // Narrow deps: only the fields actually read — react-query returns new order ref
  // on every refetch (e.g. polling), which would otherwise bust this memo constantly.
  const orderStatus = order?.status
  const countdownStartTime = order?.payment?.createdAt ?? order?.createdAt ?? ''
  const countdownRight = useMemo(() => {
    if (orderStatus !== OrderStatus.PENDING) return undefined
    return (
      <CountdownBadge startTime={countdownStartTime} onExpire={handleExpire} />
    )
  }, [orderStatus, countdownStartTime, handleExpire])

  // ── Payment method selection + submission ──
  const userInfo = useUserStore((s) => s.userInfo)
  const isLoggedIn = !!userInfo

  // Coin balance — chỉ fetch khi logged in + order PENDING
  const isOrderPending = order?.status === OrderStatus.PENDING
  const { balance: coinBalance, refetch: refetchCoinBalance } = useCoinBalance(
    isLoggedIn && isOrderPending,
  )

  // Loyalty points — chỉ fetch khi logged in + order PENDING
  const loyaltySlug =
    order?.status === OrderStatus.PENDING && isLoggedIn
      ? (userInfo?.slug ?? undefined)
      : undefined
  const loyaltyData = useLoyaltyPoints(loyaltySlug)
  const userTotalPoints = loyaltyData.data?.totalPoints ?? 0
  const refetchLoyalty = loyaltyData.refetch

  // Trả bằng gói: chỉ chào khi đơn đủ điều kiện — mọi lý do chặn đều ẩn mục.
  const { pkg, useLocked } = useServicePackageUse()
  const { payWithPackage, isPaying: isPayingPackage } = usePackageCheckout()
  const userSlug = userInfo?.slug
  const canPayWithPackage = useMemo(
    () =>
      !!order &&
      getPackagePayBlocker(order, { pkg, userSlug, useLocked }) === null,
    [order, pkg, userSlug, useLocked],
  )
  // Ghi nhớ để PaymentMethodSection / radio không nhận object mới mỗi lần vẽ.
  const servicePackageOption = useMemo(
    () =>
      canPayWithPackage && pkg
        ? { name: pkg.name, remainingToday: pkg.remainingToday }
        : undefined,
    [canPayWithPackage, pkg],
  )
  // Giỏ gói đặt là trả luôn (paidBy) ⇒ vào thẳng màn thành công. Đơn mở lại mà
  // gói đã trả cũng vậy: BE trừ ly trước, đổi trạng thái đơn sau một lúc.
  const [packageJustPaid, setPackagePaid] = useState(paidBy === 'package')
  const packagePaid = packageJustPaid || (!!order && isPackageInvoice(order))

  // ── Merged focus effect ───────────────────────────────────────────────────
  // Replaces 3 separate useFocusEffect calls. On focus:
  //   - Refetch order + (if logged in) coin balance + loyalty points, but
  //     only if last fetch was > 30s ago — prevents refetch storms on
  //     rapid focus→blur→focus cycles (e.g. half-opened sheets).
  // On blur:
  //   - Clear ExpoImage memory cache ONLY when the order is in a terminal
  //     success state. While PENDING, we want the QR code to stay warm.
  // Mốc lần tải gần nhất = lúc dữ liệu đơn được tải (vd. tải trước lúc bấm):
  // lần focus đầu không tải lại nếu vừa tải xong.
  const queryClient = useQueryClient()

  // Đơn đổi trạng thái (đã thanh toán / huỷ / hết hạn) thì danh sách Lịch sử
  // đơn phải tải lại — cache còn "mới" sẽ vẫn hiện "Chưa thanh toán"
  const prevStatusRef = useRef(orderStatus)
  useEffect(() => {
    const prev = prevStatusRef.current
    prevStatusRef.current = orderStatus
    if (prev && orderStatus && prev !== orderStatus) {
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    }
  }, [orderStatus, queryClient])

  const lastFocusFetchAtRef = useRef(
    queryClient.getQueryState(['order', orderSlug])?.dataUpdatedAt ?? 0,
  )
  const FOCUS_REFETCH_INTERVAL_MS = 30_000

  useFocusEffect(
    useCallback(() => {
      const now = Date.now()
      if (now - lastFocusFetchAtRef.current > FOCUS_REFETCH_INTERVAL_MS) {
        lastFocusFetchAtRef.current = now
        void refetchOrder()
        if (isLoggedIn) {
          void refetchCoinBalance()
          // refetch() bỏ qua `enabled` — chưa có slug thì sẽ gọi /user//points
          if (loyaltySlug) void refetchLoyalty()
        }
      }
      return () => {
        // Only flush image memory cache when the order is no longer pending —
        // keeps the QR image hot while the user is mid-payment.
        const status = order?.status
        if (status === OrderStatus.COMPLETED) {
          queueMicrotask(() => ExpoImage.clearMemoryCache())
        }
      }
    }, [
      refetchOrder,
      refetchCoinBalance,
      refetchLoyalty,
      loyaltySlug,
      isLoggedIn,
      order?.status,
    ]),
  )

  const { mutate: initiatePaymentAuth, isPending: isInitiatingPaymentAuth } =
    useInitiatePayment()
  const {
    mutate: initiatePaymentPublic,
    isPending: isInitiatingPaymentPublic,
  } = useInitiatePublicPayment()
  const initiatePayment = isLoggedIn
    ? initiatePaymentAuth
    : initiatePaymentPublic
  const isInitiatingPayment = isLoggedIn
    ? isInitiatingPaymentAuth
    : isInitiatingPaymentPublic

  const [paymentForm, dispatchPaymentForm] = React.useReducer(
    (
      state: {
        method: PaymentMethod | null
        /** Màn vừa bỏ chọn gói (mục gói biến mất) — radio phải bỏ chọn theo. */
        cleared: boolean
        transactionId: string
        qrCode: string | null
      },
      action:
        | { type: 'SET_METHOD'; method: PaymentMethod; transactionId?: string }
        | { type: 'CLEAR_METHOD' }
        | { type: 'SET_QR'; qrCode: string }
        | { type: 'SET_TRANSACTION_ID'; transactionId: string },
    ) => {
      switch (action.type) {
        case 'SET_METHOD':
          return {
            ...state,
            method: action.method,
            cleared: false,
            transactionId: action.transactionId ?? state.transactionId,
          }
        case 'CLEAR_METHOD':
          return { ...state, method: null, cleared: true }
        case 'SET_QR':
          return { ...state, qrCode: action.qrCode }
        case 'SET_TRANSACTION_ID':
          return { ...state, transactionId: action.transactionId }
      }
    },
    { method: null, cleared: false, transactionId: '', qrCode: null },
  )
  const selectedTransactionId = paymentForm.transactionId

  // Khách đổi voucher / điểm sau khi đã có QR → tổng tiền khác số trong QR.
  const [qrStale, setQrStale] = useState(false)
  // Sau khi tạo thanh toán, tới lúc đơn tải lại xong: giữ nút ở trạng thái
  // bận để khách không tạo thanh toán lần nữa.
  const [isRefreshingAfterPay, setIsRefreshingAfterPay] = useState(false)
  const bankTransfer = useMemo(
    () =>
      getBankTransferState({
        selectedMethod: paymentForm.method,
        serverMethod: isOrderPending
          ? order?.payment?.paymentMethod
          : undefined,
        localQr: paymentForm.qrCode,
        serverQr: isOrderPending ? order?.payment?.qrCode : undefined,
        qrStale,
        isExpired,
        packageOffered: !!servicePackageOption,
      }),
    [
      paymentForm.method,
      paymentForm.qrCode,
      isOrderPending,
      order?.payment?.paymentMethod,
      order?.payment?.qrCode,
      qrStale,
      isExpired,
      servicePackageOption,
    ],
  )
  const selectedPaymentMethod = bankTransfer.effectiveMethod
  // Chỉ tính là đang trả bằng gói khi mục gói đang được chào: phương thức có
  // thể lấy từ thanh toán cũ trên server dù đơn không còn đủ điều kiện.
  const isPackageSelected =
    selectedPaymentMethod === PaymentMethod.SERVICE_PACKAGE &&
    !!servicePackageOption

  // Đang chọn gói mà đơn hết đủ điều kiện (vd. vừa áp voucher): bỏ chọn —
  // mục gói đã ẩn, không để nút trả bằng gói còn đó.
  useEffect(() => {
    if (
      paymentForm.method === PaymentMethod.SERVICE_PACKAGE &&
      !servicePackageOption
    )
      dispatchPaymentForm({ type: 'CLEAR_METHOD' })
  }, [paymentForm.method, servicePackageOption])

  // Bản dev chưa có QR thật thì hiện QR mẫu để xem bố cục.
  const shownQr =
    bankTransfer.qr ??
    (bankTransfer.button === 'pay' &&
    selectedPaymentMethod === PaymentMethod.BANK_TRANSFER
      ? DEV_SAMPLE_QR_URL
      : null)

  const awaitingTransferRef = useRef(false)
  useEffect(() => {
    awaitingTransferRef.current = bankTransfer.awaitingTransfer
  }, [bankTransfer.awaitingTransfer])
  const markQrStale = useCallback(() => {
    if (awaitingTransferRef.current) setQrStale(true)
  }, [])

  // Đơn đang chờ chuyển khoản (kể cả mở lại từ lịch sử): tự kiểm tra định kỳ.
  // Mốc tính từ lúc server tạo thanh toán nếu lần mở màn này chưa bấm gì.
  const serverPaymentAt = order?.payment?.createdAt
    ? Date.parse(order.payment.createdAt) || 0
    : 0
  const detectorSubmittedAt =
    selectedPaymentMethod === PaymentMethod.BANK_TRANSFER
      ? bankTransfer.awaitingTransfer
        ? (paymentSubmittedAt ?? serverPaymentAt)
        : null
      : paymentSubmittedAt

  const { showSuccess } = usePaymentStatusDetector({
    orderSlug: orderSlug ?? '',
    method: selectedPaymentMethod,
    submittedAt: detectorSubmittedAt,
    orderStatus: order?.status,
    onPaid: refetchOrder,
  })

  const handleMethodChange = useCallback(
    (method: PaymentMethod, transactionId?: string) => {
      dispatchPaymentForm({ type: 'SET_METHOD', method, transactionId })
      // Reset submitted timestamp so optimisticPaid doesn't fire for a
      // different method's submission (e.g. bank transfer → coin switch).
      setPaymentSubmittedAt(null)
    },
    [],
  )

  // ── Voucher ↔ Payment Method conflict (Feature 2) ───────────────────────────
  const { mutate: updateVoucherAuth } = useUpdateVoucherInOrder()
  const { mutate: updateVoucherPublic } = useUpdatePublicVoucherInOrder()

  const [showVoucherSheet, setShowVoucherSheet] = useState(false)
  const closeVoucherSheet = useCallback(() => setShowVoucherSheet(false), [])
  const openVoucherSheet = useCallback(() => setShowVoucherSheet(true), [])

  const handleVoucherApplied = useCallback(() => {
    setShowVoucherSheet(false)
    markQrStale()
    void refetchOrder()
  }, [refetchOrder, markQrStale])

  const handleVoucherRemoved = useCallback(() => {
    setShowVoucherSheet(false)
    markQrStale()
    void refetchOrder()
  }, [refetchOrder, markQrStale])

  const handleLoyaltyChanged = useCallback(() => {
    markQrStale()
    void refetchOrder()
  }, [refetchOrder, markQrStale])

  const [conflictPendingMethod, setConflictPendingMethod] =
    useState<PaymentMethod | null>(null)
  const [showConflictSheet, setShowConflictSheet] = useState(false)
  const [isRemovingVoucher, setIsRemovingVoucher] = useState(false)

  const handlePaymentMethodConflict = useCallback(
    (blockedMethod: PaymentMethod) => {
      setConflictPendingMethod(blockedMethod)
      setShowConflictSheet(true)
    },
    [],
  )

  const handleKeepVoucher = useCallback(() => {
    setShowConflictSheet(false)
    setConflictPendingMethod(null)
  }, [])

  const handleRemoveVoucherForConflict = useCallback(() => {
    if (!orderSlug || !order || isRemovingVoucher) return
    setIsRemovingVoucher(true)

    const orderItemsParam = order.orderItems.map((item) => ({
      quantity: item.quantity,
      variant: item.variant?.slug ?? '',
      promotion: item.promotion?.slug ?? '',
      order: orderSlug,
    }))

    const updateVoucher = isLoggedIn ? updateVoucherAuth : updateVoucherPublic
    updateVoucher(
      { slug: orderSlug, voucher: null, orderItems: orderItemsParam },
      {
        onSuccess: () => {
          setIsRemovingVoucher(false)
          setShowConflictSheet(false)
          if (conflictPendingMethod) handleMethodChange(conflictPendingMethod)
          setConflictPendingMethod(null)
          markQrStale()
          void refetchOrder()
        },
        onError: () => {
          setIsRemovingVoucher(false)
          showErrorToastMessage(t('toast:toast.removeVoucherFailed'))
        },
      },
    )
  }, [
    orderSlug,
    order,
    isLoggedIn,
    isRemovingVoucher,
    conflictPendingMethod,
    updateVoucherAuth,
    updateVoucherPublic,
    handleMethodChange,
    markQrStale,
    refetchOrder,
    t,
  ])

  // ── Point payment confirm dialog ──
  const [showPointConfirm, setShowPointConfirm] = useState(false)
  const closePointConfirm = useCallback(() => setShowPointConfirm(false), [])

  // Khoá chống gửi lệnh trả hai lần: bấm nhanh (hoặc bấm Xác nhận lúc hộp
  // thoại đang đóng) gọi mutate() hai lần — TanStack v5 chỉ chạy callback của
  // lần gọi sau, lần trước thành công cũng bị bỏ, khách thấy "lỗi" dù đã trả.
  const payingRef = useRef(false)
  const executePayment = useCallback(() => {
    if (!selectedPaymentMethod || !orderSlug || !order) return
    if (payingRef.current) return

    const payload: {
      paymentMethod: string
      orderSlug: string
      transactionId?: string
    } = {
      paymentMethod: selectedPaymentMethod,
      orderSlug,
    }
    if (selectedTransactionId.trim())
      payload.transactionId = selectedTransactionId.trim()

    payingRef.current = true
    initiatePayment(payload, {
      onSettled: () => {
        payingRef.current = false
      },
      onSuccess: (response) => {
        if (response?.result?.qrCode)
          dispatchPaymentForm({
            type: 'SET_QR',
            qrCode: response.result.qrCode,
          })
        setPaymentSubmittedAt(Date.now())
        // Tạo lại QR sau khi đổi tổng tiền: giữ QR ẩn tới khi đơn tải lại
        // xong, để không hiện lại QR cũ của server trong lúc chờ.
        setIsRefreshingAfterPay(true)
        void Promise.resolve(refetchOrder()).finally(() => {
          setQrStale(false)
          setIsRefreshingAfterPay(false)
        })
        if (selectedPaymentMethod === PaymentMethod.POINT) {
          showToast(t('paymentMethod.coinPaymentSubmitted'))
          void refetchCoinBalance()
        }
      },
      onError: (error: unknown) => {
        // Server có thể đã trừ tiền / tạo QR dù phản hồi lỗi (rớt mạng, quá
        // giờ) — luôn tải lại đơn và số dư để màn hiện đúng trạng thái thật.
        void refetchOrder()
        if (selectedPaymentMethod === PaymentMethod.POINT) {
          void refetchCoinBalance()
        }
        if (error && typeof error === 'object' && 'response' in error) {
          const axiosError = error as {
            response?: { data?: { statusCode?: number; message?: string } }
          }
          if (axiosError.response?.data?.statusCode) {
            showErrorToast(axiosError.response.data.statusCode)
            return
          }
          if (axiosError.response?.data?.message) {
            if (
              axiosError.response.data.message
                ?.toLowerCase()
                .includes('insufficient balance')
            ) {
              showErrorToastMessage(t('toast:toast.insufficientBalance'))
              return
            }
            showErrorToastMessage(axiosError.response.data.message)
            return
          }
        }
        // Không có phản hồi từ server: chưa rõ đã trả chưa — đang tải lại đơn.
        showToast(tPayment('order.paymentUncertain'), 'info')
      },
    })
  }, [
    selectedPaymentMethod,
    selectedTransactionId,
    orderSlug,
    order,
    initiatePayment,
    refetchOrder,
    refetchCoinBalance,
    t,
    tPayment,
  ])

  // Đang chờ chuyển khoản: bấm nút là hỏi lại server, có phản hồi rõ ràng.
  const [isCheckingPayment, setIsCheckingPayment] = useState(false)
  const handleCheckPayment = useCallback(async () => {
    setIsCheckingPayment(true)
    try {
      const res = await refetchOrder()
      // refetch() không ném lỗi: lỗi thì res.data vẫn là đơn cũ (chưa trả) —
      // báo "chưa thanh toán" lúc đó dễ khiến khách chuyển khoản lần nữa.
      if (res.isError) {
        showToast(tPayment('order.checkPaymentFailed'), 'error')
      } else if (res.data?.result?.status !== OrderStatus.PAID) {
        showToast(tPayment('order.notPaidYet'), 'info')
      }
    } finally {
      setIsCheckingPayment(false)
    }
  }, [refetchOrder, tPayment])

  const handlePaymentSubmit = useCallback(() => {
    if (bankTransfer.button === 'check') {
      void handleCheckPayment()
      return
    }
    if (!selectedPaymentMethod || !orderSlug || !order) return
    if (
      order.payment?.paymentMethod &&
      order.payment.statusMessage === OrderStatus.COMPLETED
    ) {
      // Đã trả nhưng đơn chưa cập nhật — báo và tải lại, không im lặng.
      showToast(tPayment('order.alreadyPaidUpdating'), 'info')
      void refetchOrder()
      return
    }
    // Trả bằng gói: không QR, không hộp xác nhận xu. Lỗi ⇒ hook đã toast, ở
    // lại màn này; thành công ⇒ màn thành công như trả bằng xu.
    // Gói không được chào (vd. phương thức cũ của server) ⇒ không gửi gì.
    // Lỗi có thể xảy ra sau khi server đã trừ ly ⇒ luôn tải lại đơn.
    if (selectedPaymentMethod === PaymentMethod.SERVICE_PACKAGE) {
      if (!servicePackageOption) return
      void payWithPackage(order.slug).then((ok) => {
        if (ok) setPackagePaid(true)
        else void refetchOrder()
      })
      return
    }
    if (
      selectedPaymentMethod === PaymentMethod.CREDIT_CARD &&
      !selectedTransactionId.trim()
    ) {
      showToast(tPayment('order.cardAtCounter'), 'info')
      return
    }

    // Show confirm dialog for point payment
    if (selectedPaymentMethod === PaymentMethod.POINT) {
      setShowPointConfirm(true)
      return
    }

    executePayment()
  }, [
    bankTransfer.button,
    handleCheckPayment,
    selectedPaymentMethod,
    selectedTransactionId,
    orderSlug,
    order,
    executePayment,
    payWithPackage,
    servicePackageOption,
    refetchOrder,
    tPayment,
  ])

  const handleConfirmPointPayment = useCallback(() => {
    setShowPointConfirm(false)
    executePayment()
  }, [executePayment])

  if (isPending && !packagePaid) {
    return <PaymentSkeletonShell />
  }

  if (showSuccess || packagePaid) {
    return (
      <PaymentSuccessScreen
        orderSlug={orderSlug ?? ''}
        primaryColor={primaryColor}
        isDark={isDark}
        onViewDetail={handleViewDetail}
      />
    )
  }

  // Lỗi tải lại khi đã có đơn (vd. một lần hỏi trạng thái chuyển khoản lỗi):
  // giữ màn — mã QR khách đang quét không được biến mất.
  if (isOrderError && !order) {
    return (
      <ScreenContainer
        edges={['top']}
        style={[{ flex: 1, backgroundColor: screenBg }]}
      >
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 16,
          }}
        >
          <CircleX
            size={64}
            color={isDark ? colors.gray[400] : colors.gray[500]}
          />
          <Text
            style={{
              marginTop: 16,
              textAlign: 'center',
              color: isDark ? colors.gray[400] : colors.gray[600],
            }}
          >
            {t('payment.loadFailed')}
          </Text>
          <Pressable
            onPress={() => void refetchOrder()}
            style={[
              ps.checkoutBtn,
              {
                backgroundColor: primaryColor,
                marginTop: 16,
                paddingHorizontal: 24,
              },
            ]}
          >
            <Text style={ps.checkoutBtnText}>{tCommon('common.retry')}</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    )
  }

  if (!order) {
    return (
      <ScreenContainer
        edges={['top']}
        style={[{ flex: 1, backgroundColor: screenBg }]}
      >
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 16,
          }}
        >
          <CircleX
            size={64}
            color={isDark ? colors.gray[400] : colors.gray[500]}
          />
          <Text
            style={{
              marginTop: 16,
              textAlign: 'center',
              color: isDark ? colors.gray[400] : colors.gray[600],
            }}
          >
            {t('menu.noData')}
          </Text>
          <Pressable
            onPress={() => navigateNative.replace(TAB_ROUTES.HOME)}
            style={[
              ps.checkoutBtn,
              {
                backgroundColor: primaryColor,
                marginTop: 16,
                paddingHorizontal: 24,
              },
            ]}
          >
            <Text style={ps.checkoutBtnText}>{tCommon('common.goHome')}</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: screenBg }}>
      <ScreenContainer edges={['top']} style={{ flex: 1 }}>
        {/* Content — GestureScrollView tránh conflict với Stack swipe-back */}
        <GestureScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingTop: STATIC_TOP_INSET + 60,
            paddingBottom: 100,
          }}
          showsVerticalScrollIndicator={true}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              progressViewOffset={STATIC_TOP_INSET + 60}
            />
          }
        >
          <View style={ps.contentPad}>
            {/* Banner hết hạn */}
            {isExpired && (
              <View
                style={[
                  ps.expiredBanner,
                  {
                    backgroundColor: hexToRgba(
                      isDark
                        ? colors.destructive.dark
                        : colors.destructive.light,
                      isDark ? 0.1 : 0.07,
                    ),
                    borderColor: isDark
                      ? colors.destructive.dark
                      : colors.destructive.light,
                  },
                ]}
              >
                <Text
                  style={[
                    ps.expiredBannerTitle,
                    {
                      color: isDark
                        ? colors.destructive.dark
                        : colors.destructive.light,
                    },
                  ]}
                >
                  {tPayment('order.expiredTitle')}
                </Text>
                <Text
                  style={[
                    ps.expiredBannerSub,
                    { color: isDark ? colors.gray[400] : colors.gray[500] },
                  ]}
                >
                  {tPayment('order.expiredDesc')}
                </Text>
                <Pressable
                  onPress={() => navigateNative.replace(TAB_ROUTES.MENU)}
                  accessibilityRole="button"
                  hitSlop={8}
                  style={ps.expiredBannerBtn}
                >
                  <Text style={[ps.semibold, { color: primaryColor }]}>
                    {tPayment('order.backToMenu')}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Order Info — extracted to dedicated memoized component */}
            <PaymentOrderInfoCard order={order} isDark={isDark} />

            {/* Order Items List — no section header, clean */}
            <View
              style={[
                ps.card,
                {
                  backgroundColor: isDark
                    ? colors.card.dark
                    : colors.white.light,
                  borderColor: isDark ? colors.border.dark : colors.gray[100],
                  padding: 16,
                },
              ]}
            >
              {orderItems.map((item, index) => (
                <PaymentProductItem
                  key={item.slug || index}
                  item={item}
                  displayItem={displayItemMap.get(item.slug) ?? null}
                  voucher={voucher}
                  primaryColor={primaryColor}
                  isDark={isDark}
                  isLast={index === orderItems.length - 1}
                />
              ))}
            </View>

            {/* Voucher Row — rõ là bấm được: biểu tượng màu chính, chữ đậm,
                mũi tên; đã áp dụng thì hiện tên voucher + số tiền giảm. */}
            {order.status === OrderStatus.PENDING && (
              <Pressable
                onPress={openVoucherSheet}
                accessibilityRole="button"
                style={[
                  ps.card,
                  ps.voucherTrigger,
                  {
                    backgroundColor: isDark
                      ? colors.card.dark
                      : colors.white.light,
                    borderColor: isDark ? colors.border.dark : colors.gray[100],
                  },
                ]}
              >
                <Ticket size={18} color={primaryColor} />
                <Text
                  style={[
                    ps.voucherLabel,
                    {
                      flex: 1,
                      color: isDark ? colors.gray[50] : colors.gray[900],
                    },
                  ]}
                >
                  {t('menu.voucher')}
                </Text>
                {order.voucher ? (
                  <View style={ps.voucherRight}>
                    <Text
                      style={[ps.voucherName, { color: primaryColor }]}
                      numberOfLines={1}
                    >
                      {order.voucher.title || order.voucher.code}
                    </Text>
                    {(cartTotals?.voucherDiscount ?? 0) > 0 && (
                      <Text
                        style={[ps.discountBadgeText, { color: primaryColor }]}
                      >
                        -{formatCurrency(cartTotals?.voucherDiscount ?? 0)}
                      </Text>
                    )}
                  </View>
                ) : (
                  <Text
                    style={[
                      ps.voucherHint,
                      { color: isDark ? colors.gray[400] : colors.gray[500] },
                    ]}
                  >
                    {t('menu.selectVoucher')}
                  </Text>
                )}
                <ChevronRight
                  size={18}
                  color={isDark ? colors.gray[400] : colors.gray[500]}
                />
              </Pressable>
            )}

            {/* Loyalty Points Input — deferred until after navigation transition */}
            {isLoggedIn &&
              order.status === OrderStatus.PENDING &&
              !isPackageSelected && (
                <LoyaltyPointsInput
                  orderSlug={orderSlug ?? ''}
                  orderTotal={
                    (order.subtotal ?? 0) + (order.accumulatedPointsToUse ?? 0)
                  }
                  userTotalPoints={userTotalPoints}
                  currentPointsUsed={order.accumulatedPointsToUse ?? 0}
                  isDark={isDark}
                  primaryColor={primaryColor}
                  onApplied={handleLoyaltyChanged}
                  onCancelled={handleLoyaltyChanged}
                />
              )}

            {/* Payment Summary — extracted to dedicated memoized component */}
            <PaymentSummaryCard
              order={order}
              cartTotals={cartTotals}
              coinBalance={coinBalance}
              primaryColor={primaryColor}
              isDark={isDark}
              payingWithPackage={isPackageSelected}
            />

            {/* Phương thức + QR sau cùng: khách chốt số tiền (voucher, điểm) trước
                rồi mới thấy QR — không còn QR cũ vì đổi voucher sau đó. */}
            <PaymentMethodSection
              order={order}
              primaryColor={primaryColor}
              isDark={isDark}
              // Vừa bỏ chọn gói ⇒ '' để radio bỏ chọn theo (null thì radio vẽ
              // lựa chọn cũ của nó). Còn lại null như cũ: radio lấy defaultValue.
              selectedMethod={
                selectedPaymentMethod ?? (paymentForm.cleared ? '' : null)
              }
              onMethodChange={handleMethodChange}
              onConflict={handlePaymentMethodConflict}
              isInitiating={isInitiatingPayment || isPayingPackage}
              qrCode={shownQr}
              qrStale={qrStale}
              coinBalance={coinBalance}
              servicePackage={servicePackageOption}
            />
          </View>
        </GestureScrollView>

        {/* Bottom Action Bar — thanh toán đã xong mà đơn chưa kịp cập nhật
            (vd. trả gói phản hồi lỗi dù server đã trả) cũng không chào trả */}
        {order.status === OrderStatus.PENDING &&
          getOrderHistoryStatus(order) === 'unpaid' && (
            <BottomActionBar
              insetBottom={insets.bottom}
              isDark={isDark}
              mode={bankTransfer.button}
              isBusy={
                isInitiatingPayment ||
                isCheckingPayment ||
                isRefreshingAfterPay ||
                isPayingPackage
              }
              primaryColor={primaryColor}
              onSubmit={handlePaymentSubmit}
              payLabel={
                isPackageSelected
                  ? t('paymentMethod.payWithPackage')
                  : undefined
              }
            ></BottomActionBar>
          )}
        <FloatingHeader
          title={t('menu.payment')}
          onBack={handleBack}
          rightElement={countdownRight}
          disableBlur
        />
        {showVoucherSheet && (
          <VoucherSheetInPayment
            visible={showVoucherSheet}
            onClose={closeVoucherSheet}
            isDark={isDark}
            primaryColor={primaryColor}
            order={order}
            currentPaymentMethod={selectedPaymentMethod}
            onVoucherApplied={handleVoucherApplied}
            onVoucherRemoved={handleVoucherRemoved}
          />
        )}
        {showConflictSheet && (
          <VoucherConflictBottomSheet
            visible={showConflictSheet}
            voucherCode={order.voucher?.code ?? ''}
            paymentMethodLabel={getPaymentMethodLabel(conflictPendingMethod)}
            isDark={isDark}
            primaryColor={primaryColor}
            isRemoving={isRemovingVoucher}
            onKeepVoucher={handleKeepVoucher}
            onRemoveVoucher={handleRemoveVoucherForConflict}
          />
        )}
        <PointConfirmDialog
          visible={showPointConfirm}
          onClose={closePointConfirm}
          onConfirm={handleConfirmPointPayment}
          isBusy={isInitiatingPayment}
          orderSubtotal={order.subtotal || 0}
          coinBalance={coinBalance}
          primaryColor={primaryColor}
          isDark={isDark}
        />
      </ScreenContainer>
    </View>
  )
}

const ps = StyleSheet.create({
  contentPad: { paddingHorizontal: 16, paddingVertical: 16 },
  card: {
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  semibold: { fontSize: 16, fontWeight: '600' },
  smText: { fontSize: 14 },
  xsText: { fontSize: 12 },
  lgBold: { fontSize: 18, fontWeight: '700' },
  processingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  qrSection: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qrCenter: { alignItems: 'center' },
  qrImage: { width: '40%', aspectRatio: 1 },
  qrErrorWrap: {
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  qrErrorText: { fontSize: 11, textAlign: 'center', lineHeight: 15 },
  qrInfoCol: { gap: 8, alignItems: 'center', marginTop: 8 },
  qrTotalRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  qrDownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  qrDownloadText: { fontSize: 13, fontWeight: '600' },
  qrNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    paddingHorizontal: 16,
  },
  bottomBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  checkoutBtn: {
    height: 48,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white.light,
  },
  expiredBanner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 4,
    marginBottom: 12,
  },
  expiredBannerTitle: { fontSize: 14, fontWeight: '700' },
  expiredBannerSub: { fontSize: 12, lineHeight: 18 },
  expiredBannerBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingVertical: 6,
  },
  qrStaleNote: { paddingHorizontal: 16, paddingBottom: 16 },
  voucherTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  voucherLabel: { fontSize: 15, fontWeight: '600' },
  voucherRight: { alignItems: 'flex-end', maxWidth: 160 },
  voucherName: { fontSize: 13, fontWeight: '600' },
  voucherHint: { fontSize: 13 },
  discountBadgeText: { fontSize: 11, fontWeight: '700' },
})

export default function PaymentPage() {
  const { order: orderSlug, paidBy } = useLocalSearchParams<{
    order: string
    paidBy?: string
  }>()
  const queryClient = useQueryClient()
  // Giỏ hàng / Chi tiết đơn tải trước ['order', slug] trước khi mở màn này —
  // có dữ liệu thì hiện ngay, không chờ chuyển màn xong.
  const [hasCache] = useState(
    () => !!queryClient.getQueryData(['order', orderSlug]),
  )
  // Đơn vừa trả bằng gói vào thẳng màn thành công, không hiện khung thanh toán
  const [ready, setReady] = useState(hasCache || paidBy === 'package')
  useRunAfterTransition(() => setReady(true), [], { transitionType: 'stack' })
  if (!ready) return <PaymentSkeletonShell />
  return <PaymentPageContent />
}
