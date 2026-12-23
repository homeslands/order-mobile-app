/**
 * Mua gói: xem trước gói đang bán, chọn trả bằng xu hoặc chuyển khoản QR.
 * Route: /profile/service-package/buy/[slug]
 */
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { Check } from 'lucide-react-native'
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
import { PackagePreviewCard } from '@/components/service-package/package-preview-card'
import { PackageInfoCard } from '@/components/service-package/package-summary-card'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Text } from '@/components/ui/text'
import { colors, QUERYKEY } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useCoinBalance } from '@/hooks/use-coin-balance'
import { usePackagePurchase } from '@/hooks/use-package-purchase'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import {
  TEMPLATE_GONE_CODES,
  useServicePackageTemplate,
} from '@/hooks/use-service-package-buy'
import { useServicePackageSale } from '@/hooks/use-service-package-use'
import { extractStatusCode } from '@/lib/global-error-gate'
import type { ServicePackageBuyMethod } from '@/types'
import { formatCurrency, formatPoints } from '@/utils/format'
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
  const buyDisabled = isBuying || (coin.isLoading && picked === null)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [phoneOpen, setPhoneOpen] = useState(false)

  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  /** Đã điều hướng khỏi màn: không điều hướng lần nữa. */
  const leftRef = useRef(false)
  /** Lượt mua vừa lỗi — hook đã toast, không toast lại khi gói mẫu tải lại lỗi. */
  const buyFailedRef = useRef(false)

  const errorCode = isError ? extractStatusCode(error) : null
  useEffect(() => {
    if (!errorCode || !TEMPLATE_GONE_CODES.includes(errorCode)) return
    if (leftRef.current) return
    leftRef.current = true
    if (!buyFailedRef.current) showErrorToast(errorCode)
    // Chỉ làm mới danh sách: làm mới cả nhóm sẽ tải lại chính gói đã mất
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages, 'forSale'],
    })
    router.back()
  }, [errorCode, queryClient])

  const purchase = useCallback(async () => {
    buyFailedRef.current = false
    const result = await buy(slug, method)
    // Khách đã rời màn thì không kéo họ đi đâu nữa
    if (!mountedRef.current || leftRef.current) return
    if (result.kind === 'needPhone') setPhoneOpen(true)
    else if (result.kind === 'failed') buyFailedRef.current = true
    else {
      leftRef.current = true
      if (result.kind === 'paid') router.back()
      else {
        router.replace({
          pathname: '/profile/service-package/order/[slug]',
          params: { slug: result.orderSlug },
        })
      }
    }
  }, [buy, slug, method])

  const handleBuy = useCallback(() => {
    if (method === 'point') setConfirmOpen(true)
    else void purchase()
  }, [method, purchase])

  const handleConfirm = useCallback(() => {
    setConfirmOpen(false)
    void purchase()
  }, [purchase])

  const closeConfirm = useCallback(() => setConfirmOpen(false), [])

  const openProfile = useCallback(() => {
    setPhoneOpen(false)
    router.push('/profile/edit')
  }, [])

  const bg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light

  const xuDetail =
    balance === undefined ? (
      coin.isError ? (
        <Text style={[s.methodSub, { color: subColor }]}>—</Text>
      ) : (
        <ActivityIndicator
          testID="xu-balance-loading"
          size="small"
          color={subColor}
          style={s.methodLoading}
        />
      )
    ) : (
      <>
        <Text style={[s.methodSub, { color: subColor }]}>
          {t('profile.servicePackage.buy.xuBalance', {
            value: formatPoints(balance),
          })}
        </Text>
        {!canUseXu && (
          <Text
            style={[
              s.methodSub,
              {
                color: isDark
                  ? colors.destructive.dark
                  : colors.destructive.light,
              },
            ]}
          >
            {t('profile.servicePackage.buy.xuShort', {
              value: formatPoints(price - balance),
            })}
          </Text>
        )}
      </>
    )

  const methodRow = (
    value: ServicePackageBuyMethod,
    label: string,
    detail?: React.ReactNode,
  ) => {
    const isSelected = method === value
    const unavailable = value === 'point' && !canUseXu
    const disabled = unavailable || isBuying
    return (
      <Pressable
        testID={`method-${value}`}
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected, disabled }}
        disabled={disabled}
        onPress={() => setPicked(value)}
      >
        <View
          style={[
            s.method,
            {
              backgroundColor: cardBg,
              borderColor: isSelected ? primaryColor : border,
            },
            unavailable && s.dimmed,
          ]}
        >
          <View style={s.methodText}>
            <Text style={[s.methodLabel, { color: textColor }]}>{label}</Text>
            {detail}
          </View>
          {isSelected && <Check size={20} color={primaryColor} />}
        </View>
      </Pressable>
    )
  }

  let content: React.ReactNode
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
          <View style={s.methods}>
            <Text style={[s.methodTitle, { color: textColor }]}>
              {t('profile.servicePackage.buy.methodTitle')}
            </Text>
            {methodRow(
              'point',
              t('profile.servicePackage.buy.methodXu'),
              xuDetail,
            )}
            {methodRow(
              'bank-transfer',
              t('profile.servicePackage.buy.methodQr'),
            )}
          </View>
        )}
      </>
    )
  } else if (
    shouldShowQueryError({ isError, hasData: false }) &&
    !(errorCode && TEMPLATE_GONE_CODES.includes(errorCode))
  ) {
    content = <QueryErrorState onRetry={() => void refetch()} />
  } else {
    content = <Skeleton style={s.skeleton} />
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
        cancelLabel={t('profile.servicePackage.buy.phoneCancel')}
        onConfirm={openProfile}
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
  skeleton: { height: 360, borderRadius: 24 },
  description: { fontSize: 14, lineHeight: 20 },
  hint: { fontSize: 14, textAlign: 'center' },
  methods: { gap: 10 },
  methodTitle: { fontSize: 15, fontWeight: '700' },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  methodText: { flex: 1, gap: 2 },
  methodLabel: { fontSize: 15, fontWeight: '600' },
  methodSub: { fontSize: 13 },
  methodLoading: { alignSelf: 'flex-start' },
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
