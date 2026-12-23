/**
 * Đơn mua gói đang chờ chuyển khoản
 * Route: /profile/service-package/order/[slug]
 *
 * Đơn chờ chưa có QR thì tạo một lần (BE trả lại đúng QR đó khi còn chờ), rồi
 * hỏi trạng thái định kỳ tới khi hoàn tất / bị huỷ.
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
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { payMyServicePackageOrder } from '@/api'
import { ConfirmationDialog } from '@/components/dialog/confirmation-dialog'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { PackageQrSection } from '@/components/service-package/package-qr-section'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Text } from '@/components/ui/text'
import { colors, QUERYKEY } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useCardOrderPolling } from '@/hooks/use-gift-card-order-payment'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useServicePackageOrder } from '@/hooks/use-service-package-buy'
import {
  cancelUnpaidPackageOrder,
  isPackagePaymentReceived,
  toastPackageBuyError,
} from '@/lib/service-package-buy'
import { useUserStore } from '@/stores/user.store'
import { ServicePackageOrderStatus } from '@/types'
import { showToast } from '@/utils/toast'

// dismissTo: về đúng màn "Gói của tôi" đang có trong stack (gỡ cả màn mua),
// không chồng bản thứ hai
const goToList = () => router.dismissTo('/profile/service-packages')

export default function ServicePackageOrderScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const queryClient = useQueryClient()
  const isFocused = useIsFocused()

  const { data: order, isError, refetch } = useServicePackageOrder(slug)
  const status = order?.status
  const isPending = status === ServicePackageOrderStatus.PENDING
  const isCompleted = status === ServicePackageOrderStatus.COMPLETED
  const isCancelled =
    status === ServicePackageOrderStatus.CANCELLED ||
    status === ServicePackageOrderStatus.FAIL
  const qrCode = order?.payment?.qrCode
  // Tiền đã tới nhưng đơn chưa hoàn tất: không trả thêm, không huỷ, chỉ chờ
  const isReceived = isPending && isPackagePaymentReceived(order)

  useCardOrderPolling(refetch, isPending && isFocused)
  useFocusEffect(
    useCallback(() => {
      void refetch()
    }, [refetch]),
  )

  const [isPaying, setIsPaying] = useState(false)
  const createQr = useCallback(async () => {
    setIsPaying(true)
    let payError: unknown
    try {
      await payMyServicePackageOrder(slug, 'bank-transfer')
    } catch (error) {
      payError = error
    }
    // Lỗi cũng hỏi lại: đơn có thể đã có QR hoặc đã hoàn tất
    const { data: latest } = await refetch()
    if (
      payError &&
      latest?.status !== ServicePackageOrderStatus.COMPLETED &&
      !latest?.payment?.qrCode
    ) {
      toastPackageBuyError(payError, queryClient)
    }
    setIsPaying(false)
  }, [slug, refetch, queryClient])

  // Tự tạo QR một lần cho mỗi đơn; lỗi thì khách bấm thử lại, không tự lặp
  const autoPaidRef = useRef<string | null>(null)
  useEffect(() => {
    if (!isPending || isReceived || qrCode || autoPaidRef.current === slug)
      return
    autoPaidRef.current = slug
    // Gọi mạng một lần mỗi đơn, setState chỉ để hiện spinner của lần gọi đó
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void createQr()
  }, [isPending, isReceived, qrCode, slug, createQr])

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
    if (!isCompleted || !isFocused || completedRef.current) return
    completedRef.current = true
    showToast(t('profile.servicePackage.buy.bought'), 'success')
    goToList()
  }, [isCompleted, isFocused, t])

  const [confirmOpen, setConfirmOpen] = useState(false)
  const cancellingRef = useRef(false)
  const [isCancelling, setIsCancelling] = useState(false)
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

  const bg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]

  let content: React.ReactNode
  if (shouldShowQueryError({ isError, hasData: !!order })) {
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
    content = <Skeleton style={s.skeleton} />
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
    content = (
      <>
        <Text style={[s.title, { color: textColor }]}>
          {order.servicePackageName}
        </Text>
        {isCancelling || (isPaying && !qrCode) ? (
          <ActivityIndicator
            testID="package-order-spinner"
            color={primaryColor}
            style={s.spinner}
          />
        ) : qrCode ? (
          <PackageQrSection
            qrCode={qrCode}
            amount={order.price}
            primaryColor={primaryColor}
            isDark={isDark}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            style={[s.button, { borderColor: primaryColor }]}
            onPress={() => void createQr()}
          >
            <Text style={[s.buttonText, { color: primaryColor }]}>
              {t('profile.servicePackage.buy.retryQr')}
            </Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isCancelling }}
          disabled={isCancelling}
          style={[s.cancel, isCancelling && s.dimmed]}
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

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.servicePackage.buy.orderTitle')} />
      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {content}
      </ScrollView>
      <ConfirmationDialog
        isOpen={confirmOpen && isPending && !isReceived}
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
    paddingTop: STATIC_TOP_INSET + 84,
    paddingHorizontal: 16,
    gap: 16,
  },
  center: { paddingTop: 48, alignItems: 'center', gap: 16 },
  title: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  skeleton: { height: 360, borderRadius: 16 },
  spinner: { paddingVertical: 48 },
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
})
