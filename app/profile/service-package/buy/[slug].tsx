/**
 * Mua gói: xem trước gói đang bán, chọn trả bằng xu hoặc chuyển khoản QR.
 * Route: /profile/service-package/buy/[slug]
 */
import { useIsFocused } from '@react-navigation/native'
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

import { PointConfirmDialog } from '@/app/payment/payment-point-confirm-dialog'
import { ConfirmationDialog } from '@/components/dialog/confirmation-dialog'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { PackageBuySkeleton } from '@/components/service-package/package-buy-skeleton'
import { PackagePayMethods } from '@/components/service-package/package-pay-methods'
import { PackagePreviewCard } from '@/components/service-package/package-preview-card'
import { PackageInfoCard } from '@/components/service-package/package-summary-card'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import { Text } from '@/components/ui/text'
import { colors, QUERYKEY } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useCoinBalance } from '@/hooks/use-coin-balance'
import { useHoldWhilePaying } from '@/hooks/use-hold-while-paying'
import {
  usePackagePurchase,
  type PurchaseResult,
} from '@/hooks/use-package-purchase'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import {
  TEMPLATE_GONE_CODES,
  useServicePackageTemplate,
} from '@/hooks/use-service-package-buy'
import { useServicePackageSale } from '@/hooks/use-service-package-use'
import { extractStatusCode } from '@/lib/global-error-gate'
import type { ServicePackageBuyMethod } from '@/types'
import { formatCurrency } from '@/utils/format'
import { showErrorToast } from '@/utils/toast'

export default function ServicePackageBuyScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const queryClient = useQueryClient()

  const {
    data: template,
    error,
    isError,
    refetch,
  } = useServicePackageTemplate(slug)
  const { saleLocked } = useServicePackageSale()
  const coin = useCoinBalance()
  const { buy, isBuying } = usePackagePurchase()

  // Chưa có số dư thì không coi là 0: không tính "Thiếu", chưa cho chọn xu
  const balance = coin.hasData ? coin.balance : undefined
  const price = template?.price ?? 0
  const canUseXu = balance !== undefined && balance >= price
  const [picked, setPicked] = useState<ServicePackageBuyMethod | null>(null)
  const method: ServicePackageBuyMethod =
    canUseXu && picked !== 'bank-transfer' ? 'point' : 'bank-transfer'

  // Chưa biết đủ xu hay không: chờ số dư, trừ khi khách đã tự chọn cách trả
  const [outcome, setOutcome] = useState<PurchaseResult | null>(null)
  const buyDisabled =
    isBuying || !!outcome || (coin.isLoading && picked === null)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [phoneOpen, setPhoneOpen] = useState(false)

  // Rời màn giữa chừng là huỷ được đơn vừa tạo ở "Gói của tôi" trong lúc trừ xu
  useHoldWhilePaying(isBuying)
  /** Đã điều hướng khỏi màn: không điều hướng lần nữa. */
  const leftRef = useRef(false)
  /** Lượt mua vừa lỗi — hook đã toast, không toast lại khi gói mẫu tải lại lỗi. */
  const buyFailedRef = useRef(false)

  const errorCode = isError ? extractStatusCode(error) : null
  useEffect(() => {
    if (!errorCode || !TEMPLATE_GONE_CODES.includes(errorCode)) return
    // Đang mua thì màn bị giữ lại: đợi xong mới rời được
    if (isBuying || leftRef.current) return
    leftRef.current = true
    if (!buyFailedRef.current) showErrorToast(errorCode)
    // Chỉ làm mới danh sách: làm mới cả nhóm sẽ tải lại chính gói đã mất
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages, 'forSale'],
    })
    router.back()
  }, [errorCode, isBuying, queryClient])

  const purchase = useCallback(async () => {
    buyFailedRef.current = false
    const result = await buy(slug, method)
    if (result.kind === 'needPhone') setPhoneOpen(true)
    else if (result.kind === 'failed') buyFailedRef.current = true
    else setOutcome(result)
  }, [buy, slug, method])

  // Rời màn sau khi đã mở khoá, và chỉ khi màn này ở trước (khách có thể đang
  // mở màn khác từ thông báo)
  const isFocused = useIsFocused()
  useEffect(() => {
    if (!outcome || isBuying || !isFocused || leftRef.current) return
    leftRef.current = true
    if ('orderSlug' in outcome) {
      router.replace({
        pathname: '/profile/service-package/order/[slug]',
        // Vừa tạo QR: cuộn thẳng tới mã
        params: {
          slug: outcome.orderSlug,
          ...(outcome.kind === 'qr' && { showQr: '1' }),
        },
      })
    } else router.dismissTo('/profile/service-packages')
  }, [outcome, isBuying, isFocused])

  const handleBuy = useCallback(() => {
    if (method === 'point') setConfirmOpen(true)
    else void purchase()
  }, [method, purchase])

  const handleConfirm = useCallback(() => {
    setConfirmOpen(false)
    void purchase()
  }, [purchase])

  const closeConfirm = useCallback(() => setConfirmOpen(false), [])

  // App chưa có chỗ thêm số điện thoại ⇒ nhắc khách nhờ nhân viên
  const closePhone = useCallback(() => setPhoneOpen(false), [])

  const bg = isDark ? colors.background.dark : colors.background.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  let content: React.ReactNode
  let isLoading = false
  if (template) {
    content = (
      <>
        <PackagePreviewCard template={template} isDark={isDark} />
        {!!template.description && (
          <Text style={[s.description, { color: subColor }]}>
            {template.description}
          </Text>
        )}
        <PackageInfoCard pkg={template} isDark={isDark} showUnitPrice={false} />
        {saleLocked ? (
          <Text style={[s.hint, { color: subColor }]}>
            {t('profile.servicePackage.emptyHint')}
          </Text>
        ) : (
          <PackagePayMethods
            method={method}
            onPick={setPicked}
            price={price}
            balance={balance}
            isBalanceError={coin.isError}
            disabled={isBuying}
            primaryColor={primaryColor}
          />
        )}
      </>
    )
  } else if (
    shouldShowQueryError({ isError, hasData: false }) &&
    !(errorCode && TEMPLATE_GONE_CODES.includes(errorCode))
  ) {
    content = <QueryErrorState onRetry={() => void refetch()} />
  } else {
    isLoading = true
    content = <PackageBuySkeleton isDark={isDark} primaryColor={primaryColor} />
  }

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.servicePackage.buy.detailTitle')} />
      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {content}
      </ScrollView>

      {isLoading && !saleLocked && (
        <View style={[s.bar, { paddingBottom: bottom + 12 }]}>
          <View style={[s.buy, s.dimmed, { backgroundColor: primaryColor }]} />
        </View>
      )}
      {template && !saleLocked && (
        <View style={[s.bar, { paddingBottom: bottom + 12 }]}>
          <Pressable
            testID="buy-button"
            accessibilityRole="button"
            accessibilityState={{ disabled: buyDisabled }}
            disabled={buyDisabled}
            onPress={handleBuy}
          >
            <View
              style={[
                s.buy,
                { backgroundColor: primaryColor },
                buyDisabled && s.dimmed,
              ]}
            >
              {isBuying ? (
                <ActivityIndicator
                  testID="buy-progress"
                  color={colors.white.light}
                />
              ) : (
                <Text className="font-sans-semibold" style={s.buyText}>
                  {t('profile.servicePackage.buy.buyButton', {
                    price: formatCurrency(price),
                  })}
                </Text>
              )}
            </View>
          </Pressable>
        </View>
      )}

      <PointConfirmDialog
        visible={confirmOpen && method === 'point'}
        onClose={closeConfirm}
        onConfirm={handleConfirm}
        isBusy={isBuying}
        orderSubtotal={price}
        coinBalance={balance ?? 0}
        primaryColor={primaryColor}
        isDark={isDark}
      />
      <ConfirmationDialog
        isOpen={phoneOpen}
        onOpenChange={setPhoneOpen}
        variant="default"
        title={t('profile.servicePackage.buy.phoneTitle')}
        description={t('profile.servicePackage.buy.phoneDescription')}
        confirmLabel={t('profile.servicePackage.buy.phoneConfirm')}
        onConfirm={closePhone}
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
  description: { fontSize: 14, lineHeight: 20 },
  hint: { fontSize: 14, textAlign: 'center' },
  dimmed: { opacity: 0.5 },
  bar: { paddingHorizontal: 16, paddingTop: 12 },
  buy: {
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buyText: { fontSize: 15, color: colors.white.light },
})
