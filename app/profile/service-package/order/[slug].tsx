/**
 * Đơn mua gói đang chờ thanh toán
 * Route: /profile/service-package/order/[slug]
 *
 * Đơn chờ chưa có QR thì tạo một lần (BE trả lại đúng QR đó khi còn chờ), rồi
 * hỏi trạng thái định kỳ tới khi hoàn tất / bị huỷ. Khách đổi được sang trả
 * bằng xu ngay tại đây. Bố cục theo màn mua gói: thẻ gói, mô tả, món áp dụng,
 * cách trả, nút chính ghim ở đáy.
 */
import { useFocusEffect, useIsFocused } from '@react-navigation/native'
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { payMyServicePackageOrder } from '@/api'
import { PointConfirmDialog } from '@/app/payment/payment-point-confirm-dialog'
import { ConfirmationDialog } from '@/components/dialog/confirmation-dialog'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { PackageBuySkeleton } from '@/components/service-package/package-buy-skeleton'
import { PackagePayMethods } from '@/components/service-package/package-pay-methods'
import { PackagePreviewCard } from '@/components/service-package/package-preview-card'
import { PackageQrSection } from '@/components/service-package/package-qr-section'
import { PackageInfoCard } from '@/components/service-package/package-summary-card'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import { Text } from '@/components/ui/text'
import { colors, QUERYKEY } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useCoinBalance } from '@/hooks/use-coin-balance'
import { useCardOrderPolling } from '@/hooks/use-gift-card-order-payment'
import { useHoldWhilePaying } from '@/hooks/use-hold-while-paying'
import { usePackagePurchase } from '@/hooks/use-package-purchase'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import {
  useServicePackageOfOrder,
  useServicePackageOrder,
} from '@/hooks/use-service-package-buy'
import {
  cancelUnpaidPackageOrder,
  isPackagePaymentReceived,
  livePackageQr,
  packageQrErrorText,
  toastPackageQrError,
} from '@/lib/service-package-buy'
import { useUserStore } from '@/stores/user.store'
import { ServicePackageOrderStatus } from '@/types'
import type { ServicePackageBuyMethod } from '@/types'
import { formatPoints } from '@/utils/format'
import { showToast } from '@/utils/toast'

// dismissTo: về đúng màn "Gói của tôi" đang có trong stack (gỡ cả màn mua),
// không chồng bản thứ hai
/** Mép trên vùng cuộn, dưới header nổi. */
const CONTENT_TOP = STATIC_TOP_INSET + 84

const goToList = () => router.dismissTo('/profile/service-packages')

export default function ServicePackageOrderScreen() {
  const { slug, showQr } = useLocalSearchParams<{
    slug: string
    showQr?: string
  }>()
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const queryClient = useQueryClient()
  const isFocused = useIsFocused()

  const {
    data: order,
    isError,
    refetch,
    dataUpdatedAt,
  } = useServicePackageOrder(slug)
  const template = useServicePackageOfOrder(order)
  const status = order?.status
  const isPending = status === ServicePackageOrderStatus.PENDING
  const isCompleted = status === ServicePackageOrderStatus.COMPLETED
  const isCancelled =
    status === ServicePackageOrderStatus.CANCELLED ||
    status === ServicePackageOrderStatus.FAIL
  const qrCode = livePackageQr(order)
  // Tiền đã tới nhưng đơn chưa hoàn tất: không trả thêm, không huỷ, chỉ chờ
  const isReceived = isPending && isPackagePaymentReceived(order)

  useCardOrderPolling(refetch, isPending && isFocused)
  useFocusEffect(
    useCallback(() => {
      void refetch()
    }, [refetch]),
  )

  // Cách trả: mặc định QR; khách đổi sang xu được khi đủ số dư
  const coin = useCoinBalance()
  const balance = coin.hasData ? coin.balance : undefined
  const price = order?.price ?? 0
  const [picked, setPicked] = useState<ServicePackageBuyMethod>('bank-transfer')
  const method: ServicePackageBuyMethod =
    picked === 'point' && balance !== undefined && balance >= price
      ? 'point'
      : 'bank-transfer'
  const { payPendingWithXu } = usePackagePurchase()
  // paying: đang trừ xu · settling: trả không xong, đang tải lại đơn · paid: xong
  const [xuStage, setXuStage] = useState<
    'idle' | 'paying' | 'settling' | 'paid'
  >('idle')
  const isXuBusy = xuStage !== 'idle'
  // Rời màn giữa chừng là huỷ được đơn / tạo QR mới đè lên đơn vừa trả
  useHoldWhilePaying(xuStage === 'paying')
  // Trả xu không xong mà chưa tải lại được đơn: đơn trên màn đã cũ, QR của nó có
  // thể đã huỷ hoặc đơn đã trả. Tự hết khi có đơn mới.
  const [xuUnsureAt, setXuUnsureAt] = useState<number | null>(null)
  const isXuUnsure = xuUnsureAt !== null && xuUnsureAt === dataUpdatedAt

  const [confirmOpen, setConfirmOpen] = useState(false)
  const cancellingRef = useRef(false)
  const [isCancelling, setIsCancelling] = useState(false)

  const [isPaying, setIsPaying] = useState(false)
  /** Lý do lượt tạo QR gần nhất hỏng; hiện tại chỗ vì toast tự tắt. */
  const [qrError, setQrError] = useState<string | null>(null)
  const createQr = useCallback(async () => {
    setIsPaying(true)
    setQrError(null)
    // null = API báo thành công; vẫn phải có mã QR mới coi là xong
    let payError: unknown = null
    try {
      await payMyServicePackageOrder(slug, 'bank-transfer')
    } catch (error) {
      payError = error
    }
    // Lỗi cũng hỏi lại: đơn có thể đã có QR hoặc đã hoàn tất
    const { data: latest } = await refetch()
    if (
      latest?.status === ServicePackageOrderStatus.PENDING &&
      !isPackagePaymentReceived(latest) &&
      !livePackageQr(latest)
    ) {
      setQrError(packageQrErrorText(payError))
      toastPackageQrError(payError, queryClient)
    }
    setIsPaying(false)
  }, [slug, refetch, queryClient])

  // Tự tạo QR một lần cho mỗi đơn; lỗi thì khách bấm thử lại, không tự lặp
  const autoPaidRef = useRef<string | null>(null)
  useEffect(() => {
    if (!isPending || isReceived || qrCode || autoPaidRef.current === slug)
      return
    // Đang trả / định trả bằng xu: tạo QR lúc này có thể đè lên đơn vừa trả
    if (method !== 'bank-transfer' || isXuBusy || isXuUnsure) return
    // Đang hỏi huỷ / đang huỷ: QR mới có thể làm đơn đã huỷ thành đơn chờ
    if (confirmOpen || isCancelling) return
    autoPaidRef.current = slug
    // Gọi mạng một lần mỗi đơn, setState chỉ để hiện spinner của lần gọi đó
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void createQr()
  }, [
    isPending,
    isReceived,
    qrCode,
    slug,
    createQr,
    method,
    isXuBusy,
    isXuUnsure,
    confirmOpen,
    isCancelling,
  ])

  const invalidatePackages = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages],
    })
  }, [queryClient])

  // Làm mới ngay khi hoàn tất; báo và rời màn thì đợi màn ở trước
  const refreshedRef = useRef(false)
  useEffect(() => {
    if (!isCompleted || refreshedRef.current) return
    refreshedRef.current = true
    invalidatePackages()
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.profile, 'balance', userSlug],
    })
  }, [isCompleted, invalidatePackages, queryClient, userSlug])

  const completedRef = useRef(false)
  useEffect(() => {
    // Đang trừ xu: đợi kết quả lượt trả
    const isDone = xuStage === 'paid' || (isCompleted && xuStage !== 'paying')
    if (!isDone || !isFocused || completedRef.current) return
    completedRef.current = true
    // Trả xu xong thì hook đã báo
    if (xuStage !== 'paid') {
      showToast(t('profile.servicePackage.buy.bought'), 'success')
    }
    goToList()
  }, [isCompleted, isFocused, xuStage, t])

  const [xuConfirmOpen, setXuConfirmOpen] = useState(false)
  const closeXuConfirm = useCallback(() => setXuConfirmOpen(false), [])
  const handlePayXu = useCallback(async () => {
    setXuConfirmOpen(false)
    setXuStage('paying')
    const result = await payPendingWithXu(slug)
    if (result.kind === 'paid') {
      setXuStage('paid')
      return
    }
    // Hook đã báo lỗi. Tải lại đơn xong mới mở khoá, để QR cũ không hiện lại
    setXuStage('settling')
    const latest = await refetch()
    setXuUnsureAt(latest.isError ? latest.dataUpdatedAt : null)
    setXuStage('idle')
  }, [payPendingWithXu, slug, refetch])

  const handleCancel = useCallback(async () => {
    setConfirmOpen(false)
    if (cancellingRef.current) return
    cancellingRef.current = true
    setIsCancelling(true)
    const result = await cancelUnpaidPackageOrder(slug, queryClient)
    if (result === 'cancelled') {
      // Giữ khoá: đơn đã huỷ, QR không được hiện lại trong lúc rời màn
      invalidatePackages()
      goToList()
      return
    }
    // Tải lại xong mới mở khoá, để QR cũ không nháy lại khi đơn đã đổi
    await refetch()
    cancellingRef.current = false
    setIsCancelling(false)
  }, [slug, queryClient, invalidatePackages, refetch])

  // Vừa mua xong (showQr): giữ mã QR trong tầm nhìn tới khi khách tự cuộn
  const scrollRef = useRef<ScrollView>(null)
  const qrTopRef = useRef(0)
  const followQrRef = useRef(showQr === '1')
  const scrollToQr = useCallback(() => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, qrTopRef.current - CONTENT_TOP),
      animated: true,
    })
  }, [])
  const handleQrLayout = useCallback(
    (e: LayoutChangeEvent) => {
      qrTopRef.current = e.nativeEvent.layout.y
      if (followQrRef.current) scrollToQr()
    },
    [scrollToQr],
  )
  const stopFollowingQr = useCallback(() => {
    followQrRef.current = false
  }, [])

  // Một việc tiền bạc mỗi lúc: tạo QR, trả xu và huỷ không chạy chồng nhau
  const isBusy = isCancelling || isPaying || isXuBusy
  const isWaiting = isCancelling || isXuBusy || (isPaying && !qrCode)

  const bg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  let content: React.ReactNode
  let isLoading = false
  /** Việc của nút chính ở đáy; null = không có nút. */
  let action: 'pay-xu' | 'show-qr' | 'retry-qr' | null = null
  if (shouldShowQueryError({ isError, hasData: !!order }) || isXuUnsure) {
    content = <QueryErrorState onRetry={() => void refetch()} />
  } else if (isCancelled) {
    content = (
      <View style={s.center}>
        <Text style={[s.title, { color: textColor }]}>
          {t('profile.servicePackage.buy.cancelled')}
        </Text>
        <Pressable
          accessibilityRole="button"
          style={[s.button, { borderColor: primaryColor }]}
          onPress={goToList}
        >
          <Text style={[s.buttonText, { color: primaryColor }]}>
            {t('profile.servicePackage.buy.back')}
          </Text>
        </Pressable>
      </View>
    )
  } else if (!order || isCompleted) {
    // Hoàn tất: giữ khung chờ trong lúc rời màn
    isLoading = true
    content = (
      <PackageBuySkeleton
        isDark={isDark}
        primaryColor={primaryColor}
        statusLabel={t('profile.servicePackage.buy.awaitingPayment')}
      />
    )
  } else if (isReceived) {
    content = (
      <View style={s.center}>
        <Text style={[s.title, { color: textColor }]}>
          {order.servicePackageName}
        </Text>
        <ActivityIndicator color={primaryColor} />
        <Text style={[s.buttonText, { color: textColor }]}>
          {t('profile.servicePackage.buy.paymentReceived')}
        </Text>
      </View>
    )
  } else {
    action = method === 'point' ? 'pay-xu' : qrCode ? 'show-qr' : 'retry-qr'
    content = (
      <>
        <PackagePreviewCard
          template={{ ...order, name: order.servicePackageName }}
          isDark={isDark}
          statusLabel={t('profile.servicePackage.buy.awaitingPayment')}
        />
        {!!template?.description && (
          <Text style={[s.description, { color: subColor }]}>
            {template.description}
          </Text>
        )}
        {template && (
          <PackageInfoCard
            pkg={template}
            isDark={isDark}
            showUnitPrice={false}
          />
        )}
        <PackagePayMethods
          method={method}
          onPick={setPicked}
          price={price}
          balance={balance}
          isBalanceError={coin.isError}
          disabled={isBusy}
          primaryColor={primaryColor}
        />
        {isWaiting ? null : method === 'point' ? (
          <Text style={[s.note, { color: subColor }]}>
            {t('profile.servicePackage.buy.payXuNote')}
          </Text>
        ) : qrCode ? (
          <View testID="package-qr" onLayout={handleQrLayout}>
            <PackageQrSection
              qrCode={qrCode}
              amount={order.price}
              primaryColor={primaryColor}
              isDark={isDark}
            />
          </View>
        ) : qrError ? (
          <Text
            testID="qr-error"
            style={[
              s.note,
              {
                color: isDark
                  ? colors.destructive.dark
                  : colors.destructive.light,
              },
            ]}
          >
            {qrError}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy }}
          disabled={isBusy}
          style={[s.cancel, isBusy && s.dimmed]}
          onPress={() => setConfirmOpen(true)}
        >
          <Text
            style={[
              s.buttonText,
              {
                color: isDark
                  ? colors.destructive.dark
                  : colors.destructive.light,
              },
            ]}
          >
            {t('profile.servicePackage.buy.cancelOrder')}
          </Text>
        </Pressable>
      </>
    )
  }

  const runAction = () => {
    if (action === 'pay-xu') setXuConfirmOpen(true)
    else if (action === 'show-qr') scrollToQr()
    else void createQr()
  }

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.servicePackage.buy.orderTitle')} />
      <ScrollView
        ref={scrollRef}
        testID="package-order-scroll"
        onScrollBeginDrag={stopFollowingQr}
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {content}
      </ScrollView>
      {isLoading && (
        <View style={[s.bar, { paddingBottom: bottom + 12 }]}>
          <View
            style={[s.primary, s.dimmed, { backgroundColor: primaryColor }]}
          />
        </View>
      )}
      {action && (
        <View style={[s.bar, { paddingBottom: bottom + 12 }]}>
          <Pressable
            testID={`${action}-button`}
            accessibilityRole="button"
            accessibilityState={{ disabled: isBusy }}
            disabled={isBusy}
            onPress={runAction}
          >
            <View
              style={[
                s.primary,
                { backgroundColor: primaryColor },
                isBusy && s.dimmed,
              ]}
            >
              {isWaiting ? (
                <ActivityIndicator
                  testID="package-order-spinner"
                  color={colors.white.light}
                />
              ) : (
                <Text className="font-sans-semibold" style={s.primaryText}>
                  {action === 'pay-xu'
                    ? t('profile.servicePackage.buy.payXu', {
                        value: formatPoints(price),
                      })
                    : t(
                        action === 'show-qr'
                          ? 'profile.servicePackage.buy.showQr'
                          : 'profile.servicePackage.buy.retryQr',
                      )}
                </Text>
              )}
            </View>
          </Pressable>
        </View>
      )}
      <PointConfirmDialog
        visible={
          xuConfirmOpen && method === 'point' && isPending && !isReceived
        }
        onClose={closeXuConfirm}
        onConfirm={() => void handlePayXu()}
        isBusy={isXuBusy}
        orderSubtotal={price}
        coinBalance={balance ?? 0}
        primaryColor={primaryColor}
        isDark={isDark}
      />
      <ConfirmationDialog
        isOpen={confirmOpen && isPending && !isReceived && !isBusy}
        onOpenChange={setConfirmOpen}
        title={t('profile.servicePackage.buy.cancelTitle')}
        description={t('profile.servicePackage.buy.cancelDescription')}
        confirmLabel={t('profile.servicePackage.buy.cancelConfirm')}
        cancelLabel={t('profile.servicePackage.buy.cancelKeep')}
        onConfirm={() => void handleCancel()}
      />
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingTop: CONTENT_TOP,
    paddingHorizontal: 16,
    gap: 16,
  },
  center: { paddingTop: 48, alignItems: 'center', gap: 16 },
  title: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  description: { fontSize: 14, lineHeight: 20 },
  bar: { paddingHorizontal: 16, paddingTop: 12 },
  button: {
    alignSelf: 'center',
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
  cancel: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  dimmed: { opacity: 0.5 },
  primary: {
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryText: { fontSize: 15, color: colors.white.light },
  note: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
})
