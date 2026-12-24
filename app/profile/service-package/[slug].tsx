/**
 * Chi tiết gói + lịch sử dùng
 * Route: /profile/service-package/[slug]
 *
 * Layout:
 *   [Thẻ hội viên + khối giá / món — đọc từ danh sách gói (đi từ Gói của tôi
 *    thì có sẵn)]
 *   [Lịch sử dùng — mỗi đơn một dòng như "Đơn hàng gần đây" ở Home, giữ số
 *    ly "Ly x/N"; tải thêm 20 ly/trang; bấm mở đơn hàng]
 */
import { FlashList, type ListRenderItem } from '@shopify/flash-list'
import { router, useLocalSearchParams } from 'expo-router'
import { CupSoda, Package } from 'lucide-react-native'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { openPackageMenu } from '@/components/menu/menu-source-tabs'
import { FloatingHeader } from '@/components/navigation/floating-header'
import {
  PackageInfoCard,
  PackageSummaryCard,
} from '@/components/service-package/package-summary-card'
import {
  groupUsagesByOrder,
  type ServicePackageUsageGroup,
  usageGroupToRow,
} from '@/components/service-package/service-package-rows'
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
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import {
  useMyServicePackages,
  useServicePackageUsagesInfinite,
} from '@/hooks/use-service-package'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { useUserStore } from '@/stores'

export default function ServicePackageDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const userSlug = useUserStore((s) => s.userInfo?.slug)

  const [ready, setReady] = useState(false)
  useRunAfterTransition(() => setReady(true), [])

  const {
    data: packages,
    isPending: loadingPackages,
    isError: packagesError,
    refetch: refetchPackages,
  } = useMyServicePackages(ready ? userSlug : undefined)
  // Cờ USE khoá ⇒ không có nút đặt món bằng gói
  const { enabled: canUsePackage } = useServicePackageUse()
  const pkg = useMemo(
    () => packages?.find((p) => p.slug === slug),
    [packages, slug],
  )

  // Chỉ tải lịch sử khi đã có gói (cần N cho "Ly x/N"; gói lạ thì BE trả 161210)
  const {
    data: usagePages,
    isPending: loadingUsages,
    isError: usagesError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchUsages,
  } = useServicePackageUsagesInfinite(ready ? userSlug : undefined, pkg?.slug)

  const usages = useMemo(() => {
    // Phân trang offset, mới nhất trước: một ly mới chen vào giữa hai lần tải
    // làm trang sau lặp lại cuối trang trước — bỏ dòng trùng slug
    const seen = new Set<string>()
    return (
      usagePages?.pages
        .flatMap((p) => p.result.items)
        .filter((u) => {
          if (seen.has(u.slug)) return false
          seen.add(u.slug)
          return true
        }) ?? []
    )
  }, [usagePages])

  const bg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  const listContentStyle = useMemo(
    () => ({ paddingTop: STATIC_TOP_INSET + 84, paddingBottom: bottom + 24 }),
    [bottom],
  )

  const [userRefreshing, setUserRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setUserRefreshing(true)
    void Promise.all([refetchPackages(), refetchUsages()]).finally(() =>
      setUserRefreshing(false),
    )
  }, [refetchPackages, refetchUsages])

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  // Mỗi đơn một dòng như "Đơn hàng gần đây" ở Home
  const groups = useMemo(() => groupUsagesByOrder(usages), [usages])

  const openOrder = useCallback((orderSlug: string) => {
    router.push({ pathname: '/order/[id]', params: { id: orderSlug } })
  }, [])

  const quantity = pkg?.quantity ?? 0
  const lastIndex = groups.length - 1
  const renderItem: ListRenderItem<ServicePackageUsageGroup> = useCallback(
    ({ item, index }) => (
      <InsetListItem
        row={usageGroupToRow(item, { quantity, isDark, t, onPress: openOrder })}
        first={index === 0}
        last={index === lastIndex}
        isDark={isDark}
        testID={`service-package-usage-${index}`}
      />
    ),
    [quantity, isDark, t, openOrder, lastIndex],
  )

  const keyExtractor = useCallback(
    (item: ServicePackageUsageGroup) => item.key,
    [],
  )

  const overrideItemLayout = useCallback(
    (layout: { span?: number; size?: number }) => {
      layout.size = INSET_ROW_HEIGHT
    },
    [],
  )

  const ListHeader = useMemo(
    () =>
      pkg ? (
        <View>
          <View style={s.cardWrap}>
            <PackageSummaryCard
              pkg={pkg}
              isDark={isDark}
              onOrderPress={canUsePackage ? openPackageMenu : undefined}
            />
            <PackageInfoCard pkg={pkg} isDark={isDark} />
          </View>
          <ListTitle
            title={t('profile.servicePackage.usageHistory')}
            isDark={isDark}
          />
        </View>
      ) : null,
    [pkg, isDark, t, canUsePackage],
  )

  const ListEmpty = loadingUsages ? (
    <InsetListSkeleton isDark={isDark} rows={4} />
  ) : shouldShowQueryError({ isError: usagesError, hasData: !!usagePages }) ? (
    <QueryErrorState onRetry={() => void refetchUsages()} />
  ) : (
    <View style={s.emptyWrap} testID="service-package-usage-empty">
      <CupSoda size={36} color={colors.gray[400]} />
      <Text style={[s.emptyTitle, { color: textColor }]}>
        {t('profile.servicePackage.noUsageTitle')}
      </Text>
      <Text style={[s.emptyHint, { color: subColor }]}>
        {t('profile.servicePackage.noUsageHint')}
      </Text>
    </View>
  )

  const ListFooter = isFetchingNextPage ? (
    <ActivityIndicator color={primaryColor} style={s.footer} />
  ) : null

  let content: React.ReactNode
  if (!ready || (loadingPackages && !packagesError)) {
    content = (
      <View style={{ paddingTop: STATIC_TOP_INSET + 84 }}>
        <InsetListSkeleton isDark={isDark} rows={4} />
      </View>
    )
  } else if (!pkg) {
    const failed = shouldShowQueryError({
      isError: packagesError,
      hasData: !!packages,
    })
    content = (
      <View style={{ paddingTop: STATIC_TOP_INSET + 84 }}>
        {failed ? (
          <QueryErrorState onRetry={() => void refetchPackages()} />
        ) : (
          <View style={s.emptyWrap} testID="service-package-not-found">
            <Package size={36} color={colors.gray[400]} />
            <Text style={[s.emptyTitle, { color: textColor }]}>
              {t('profile.servicePackage.notFound')}
            </Text>
          </View>
        )}
      </View>
    )
  } else {
    content = (
      <FlashList
        data={groups}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        overrideItemLayout={overrideItemLayout}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={ListEmpty}
        ListFooterComponent={ListFooter}
        contentContainerStyle={listContentStyle}
        showsVerticalScrollIndicator={false}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={userRefreshing}
            onRefresh={handleRefresh}
            tintColor={primaryColor}
            progressViewOffset={STATIC_TOP_INSET + 56}
          />
        }
      />
    )
  }

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.servicePackage.detailTitle')} />
      {content}
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  cardWrap: { marginHorizontal: 16, marginBottom: 24, gap: 12 },
  footer: { paddingVertical: 16 },
  emptyWrap: { paddingTop: 32, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyHint: {
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 18,
  },
})
