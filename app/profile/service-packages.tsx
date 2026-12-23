/**
 * Gói của tôi
 * Route: /profile/service-packages
 *
 * Layout:
 *   [Đơn mua chờ thanh toán, hoặc khối "Bạn chưa có gói" kèm nút sang màn Mua
 *    gói — khi không có gói đang dùng]
 *   [Gói đang dùng — thẻ hội viên + khối giá / món / lịch sử, bấm sang chi tiết]
 *   [Gói trước đây — dòng nhóm kiểu iOS (hết hạn / dùng hết)]
 * Gói mua trên app (xu hoặc chuyển khoản QR) hoặc tại quầy. Danh sách gói tải
 * một lần (vài gói mỗi năm), tải lại khi quay về màn lúc đang được mua.
 */
import { FlashList, type ListRenderItem } from '@shopify/flash-list'
import { router } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshControl, StyleSheet, useColorScheme, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { openPackageMenu } from '@/components/menu/menu-source-tabs'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { NoPackageCard } from '@/components/service-package/no-package-card'
import {
  PackageInfoCard,
  PackageSummaryCard,
} from '@/components/service-package/package-summary-card'
import { PendingPackageOrderCard } from '@/components/service-package/pending-package-order-card'
import { packageToRow } from '@/components/service-package/service-package-rows'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import {
  INSET_ROW_HEIGHT,
  InsetListItem,
  InsetListSkeleton,
  ListTitle,
} from '@/components/ui/recent-list-section'
import { colors } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { usePackageBuyState } from '@/hooks/use-package-buy-state'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import type { ICustomerServicePackage } from '@/types'

export default function ServicePackagesScreen() {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()

  const [ready, setReady] = useState(false)
  useRunAfterTransition(() => setReady(true), [])

  const {
    packages,
    active,
    isLoading,
    isError,
    saleLocked,
    canBuy,
    pendingOrder,
    pendingFetched,
    refresh,
  } = usePackageBuyState(ready)
  // Cờ USE khoá ⇒ không có nút đặt món bằng gói
  const { enabled: canUsePackage } = useServicePackageUse()
  const past = useMemo(
    () => packages?.filter((p) => p !== active) ?? [],
    [packages, active],
  )
  // Chờ tra đơn chờ xong, để khối "chưa có gói" không nháy trước thẻ đơn
  const buyLoading = canBuy && !pendingFetched
  const showNoPackage = !!packages && !active && !pendingOrder && !buyLoading

  const bg = isDark ? colors.background.dark : colors.background.light

  const listContentStyle = useMemo(
    () => ({
      paddingTop: STATIC_TOP_INSET + 84,
      paddingBottom: bottom + 24,
    }),
    [bottom],
  )

  // Spinner kéo-để-làm-mới chạy tới khi tải xong (như ví xu / điểm)
  const [userRefreshing, setUserRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setUserRefreshing(true)
    void refresh().finally(() => setUserRefreshing(false))
  }, [refresh])

  const handleRetry = useCallback(() => {
    void refresh()
  }, [refresh])

  const openDetail = useCallback((pkg: ICustomerServicePackage) => {
    router.push({
      pathname: '/profile/service-package/[slug]',
      params: { slug: pkg.slug },
    })
  }, [])

  const openActive = useCallback(() => {
    if (active) openDetail(active)
  }, [active, openDetail])

  const lastIndex = past.length - 1
  const renderItem: ListRenderItem<ICustomerServicePackage> = useCallback(
    ({ item, index }) => (
      <InsetListItem
        row={packageToRow(item, { isDark, t, onPress: openDetail })}
        first={index === 0}
        last={index === lastIndex}
        isDark={isDark}
        testID={`service-package-row-${index}`}
      />
    ),
    [isDark, t, openDetail, lastIndex],
  )

  const keyExtractor = useCallback(
    (item: ICustomerServicePackage) => item.slug,
    [],
  )

  const overrideItemLayout = useCallback(
    (layout: { span?: number; size?: number }) => {
      layout.size = INSET_ROW_HEIGHT
    },
    [],
  )

  const ListHeader = useMemo(
    () => (
      <View style={s.header}>
        {pendingOrder ? (
          <View style={s.section}>
            <PendingPackageOrderCard
              order={pendingOrder}
              isDark={isDark}
              onCancelFailed={refresh}
            />
          </View>
        ) : buyLoading ? (
          <View style={s.section} testID="package-buy-loading">
            <InsetListSkeleton isDark={isDark} rows={2} />
          </View>
        ) : showNoPackage ? (
          <View style={s.section}>
            <NoPackageCard
              hasPast={past.length > 0}
              saleLocked={saleLocked}
              isDark={isDark}
            />
          </View>
        ) : null}
        {active && (
          <View style={s.section}>
            <ListTitle
              title={t('profile.servicePackage.activeTitle')}
              isDark={isDark}
            />
            <View style={s.cardWrap}>
              <PackageSummaryCard
                pkg={active}
                isDark={isDark}
                onPress={openActive}
                onOrderPress={canUsePackage ? openPackageMenu : undefined}
                testID="service-package-active"
              />
              <PackageInfoCard
                pkg={active}
                isDark={isDark}
                onHistoryPress={openActive}
              />
            </View>
          </View>
        )}
        {past.length > 0 && (
          <ListTitle
            title={t('profile.servicePackage.pastTitle')}
            isDark={isDark}
          />
        )}
      </View>
    ),
    [
      active,
      past.length,
      t,
      isDark,
      openActive,
      canUsePackage,
      pendingOrder,
      buyLoading,
      showNoPackage,
      saleLocked,
      refresh,
    ],
  )

  const showError = shouldShowQueryError({ isError, hasData: !!packages })

  const ListEmpty = showError ? <QueryErrorState onRetry={handleRetry} /> : null

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.servicePackage.title')} />
      {isLoading ? (
        <View style={{ paddingTop: STATIC_TOP_INSET + 84 }}>
          <InsetListSkeleton isDark={isDark} rows={4} />
        </View>
      ) : (
        <FlashList
          data={past}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          overrideItemLayout={overrideItemLayout}
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={ListEmpty}
          contentContainerStyle={listContentStyle}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={userRefreshing}
              onRefresh={handleRefresh}
              tintColor={primaryColor}
              progressViewOffset={STATIC_TOP_INSET + 56}
            />
          }
        />
      )}
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { gap: 4 },
  section: { marginBottom: 20 },
  cardWrap: { marginHorizontal: 16, gap: 12 },
})
