/**
 * Mua gói: các gói đang bán. Vào từ ô "Mua gói" ở Trang chủ và "Gói của tôi".
 * Route: /profile/service-package/buy
 *
 * Đang có đơn mua chờ thì chỉ hiện đơn đó (BE không cho tạo đơn thứ hai). Đang
 * có gói còn hiệu lực thì vẫn xem được gói bán, kèm lời báo chưa mua thêm được.
 */
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FloatingHeader } from '@/components/navigation/floating-header'
import { PackageForSaleList } from '@/components/service-package/package-for-sale-list'
import { PendingPackageOrderCard } from '@/components/service-package/pending-package-order-card'
import { QueryErrorState } from '@/components/ui/query-error-state'
import { InsetListSkeleton } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { usePackageBuyState } from '@/hooks/use-package-buy-state'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import { useServicePackagesForSale } from '@/hooks/use-service-package-buy'

export default function PackageShopScreen() {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()

  const [ready, setReady] = useState(false)
  useRunAfterTransition(() => setReady(true), [])

  const {
    active,
    isLoading,
    isError,
    packages,
    saleLocked,
    pendingOrder,
    pendingFetched,
    refresh,
  } = usePackageBuyState(ready)
  // Chờ tra đơn chờ xong mới tải gói bán, để danh sách không nháy trước thẻ đơn
  const canList =
    !!packages && !saleLocked && (!!active || (pendingFetched && !pendingOrder))
  const {
    data: forSale,
    isError: forSaleError,
    refetch: refetchForSale,
  } = useServicePackagesForSale(canList)

  const refreshAll = useCallback(
    () => Promise.all([refresh(), canList ? refetchForSale() : undefined]),
    [refresh, canList, refetchForSale],
  )
  const [refreshing, setRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    void refreshAll().finally(() => setRefreshing(false))
  }, [refreshAll])

  const note = (text: string) => (
    <Text
      style={[s.note, { color: isDark ? colors.gray[400] : colors.gray[500] }]}
    >
      {text}
    </Text>
  )

  let content: React.ReactNode
  if (saleLocked) {
    content = note(t('profile.servicePackage.emptyHint'))
  } else if (pendingOrder) {
    content = (
      <PendingPackageOrderCard
        order={pendingOrder}
        isDark={isDark}
        onCancelFailed={refreshAll}
      />
    )
  } else if ((isError && !packages) || (forSaleError && !forSale)) {
    content = <QueryErrorState onRetry={() => void refreshAll()} />
  } else if (isLoading || !forSale) {
    content = (
      <View testID="package-buy-loading">
        <InsetListSkeleton isDark={isDark} rows={3} />
      </View>
    )
  } else if (forSale.length === 0) {
    content = note(t('profile.servicePackage.buy.noneForSale'))
  } else {
    content = (
      <>
        {!!active && note(t('profile.servicePackage.buy.hasActive'))}
        <PackageForSaleList templates={forSale} isDark={isDark} />
      </>
    )
  }

  return (
    <View
      style={[
        s.container,
        {
          backgroundColor: isDark
            ? colors.background.dark
            : colors.background.light,
        },
      ]}
    >
      <FloatingHeader title={t('profile.servicePackage.buy.detailTitle')} />
      <ScrollView
        testID="package-shop"
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={primaryColor}
            progressViewOffset={STATIC_TOP_INSET + 56}
          />
        }
      >
        {content}
      </ScrollView>
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingTop: STATIC_TOP_INSET + 84, gap: 16 },
  note: {
    marginHorizontal: 24,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
})
