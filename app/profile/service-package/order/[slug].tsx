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

import { cancelMyServicePackageOrder, payMyServicePackageOrder } from '@/api'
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
import { extractStatusCode } from '@/lib/global-error-gate'
import { useUserStore } from '@/stores/user.store'
import { ServicePackageOrderStatus } from '@/types'
import { showErrorToast, showToast } from '@/utils/toast'

// dismissTo: về đúng màn "Gói của tôi" đang có trong stack (gỡ cả màn mua),
// không chồng bản thứ hai
const goToList = () => router.dismissTo('/profile/service-packages')

function toastError(error: unknown) {
  const code = extractStatusCode(error)
  if (code) showErrorToast(code)
  else showToast('toast.requestFailed', 'error')
}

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

  useCardOrderPolling(refetch, isPending && isFocused)
  useFocusEffect(
    useCallback(() => {
      void refetch()
    }, [refetch]),
  )

  const [isPaying, setIsPaying] = useState(false)
  const createQr = useCallback(async () => {
    setIsPaying(true)
    try {
      await payMyServicePackageOrder(slug, 'bank-transfer')
    } catch (error) {
      toastError(error)
    }
    // Lỗi cũng hỏi lại: đơn có thể đã đổi trạng thái
    await refetch()
    setIsPaying(false)
  }, [slug, refetch])

  // Tự tạo QR một lần cho mỗi đơn; lỗi thì khách bấm thử lại, không tự lặp
  const autoPaidRef = useRef<string | null>(null)
  useEffect(() => {
    if (!isPending || qrCode || autoPaidRef.current === slug) return
    autoPaidRef.current = slug
    void createQr()
  }, [isPending, qrCode, slug, createQr])

  const invalidatePackages = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages],
    })
  }, [queryClient])

  const completedRef = useRef(false)
  useEffect(() => {
    if (!isCompleted || completedRef.current) return
    completedRef.current = true
    invalidatePackages()
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.profile, 'balance', userSlug],
    })
    showToast(t('profile.servicePackage.buy.bought'), 'success')
    goToList()
  }, [isCompleted, invalidatePackages, queryClient, userSlug, t])

  const [confirmOpen, setConfirmOpen] = useState(false)
  const cancellingRef = useRef(false)
  const handleCancel = useCallback(async () => {
    setConfirmOpen(false)
    if (cancellingRef.current) return
    cancellingRef.current = true
    try {
      await cancelMyServicePackageOrder(slug)
      invalidatePackages()
      goToList()
    } catch (error) {
      toastError(error)
      void refetch()
    } finally {
      cancellingRef.current = false
    }
  }, [slug, invalidatePackages, refetch])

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
  } else {
    content = (
      <>
        <Text style={[s.title, { color: textColor }]}>
          {order.servicePackageName}
        </Text>
        {qrCode ? (
          <PackageQrSection
            qrCode={qrCode}
            amount={order.price}
            primaryColor={primaryColor}
            isDark={isDark}
          />
        ) : isPaying ? (
          <ActivityIndicator color={primaryColor} style={s.spinner} />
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
          style={s.cancel}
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
        isOpen={confirmOpen}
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
})
