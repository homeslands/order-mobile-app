/**
 * Gói của tôi
 * Route: /profile/service-packages
 *
 * Layout:
 *   [Đơn mua chờ thanh toán, hoặc "Gói đang bán" — khi không có gói đang dùng
 *    và cờ SALE không khoá]
 *   [Gói đang dùng — thẻ hội viên + khối giá / món / lịch sử, bấm sang chi tiết]
 *   [Gói trước đây — dòng nhóm kiểu iOS (hết hạn / dùng hết)]
 * Gói mua trên app (xu hoặc chuyển khoản QR) hoặc tại quầy. Danh sách gói tải
 * một lần (vài gói mỗi năm), tải lại khi quay về màn lúc đang được mua.
 */
import { useFocusEffect } from '@react-navigation/native'
import { FlashList, type ListRenderItem } from '@shopify/flash-list'
import { focusManager } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Package } from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshControl, StyleSheet, useColorScheme, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { openPackageMenu } from '@/components/menu/menu-source-tabs'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { PackageForSaleList } from '@/components/service-package/package-for-sale-list'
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
import { Text } from '@/components/ui/text'
import { colors, ServicePackageStatus } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import { useMyServicePackages } from '@/hooks/use-service-package'
import {
  usePendingServicePackageOrder,
  useServicePackagesForSale,
} from '@/hooks/use-service-package-buy'
import {
  useServicePackageSale,
  useServicePackageUse,
} from '@/hooks/use-service-package-use'
import { useUserStore } from '@/stores'
import type { ICustomerServicePackage } from '@/types'

export default function ServicePackagesScreen() {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const userSlug = useUserStore((s) => s.userInfo?.slug)

  const [ready, setReady] = useState(false)
  useRunAfterTransition(() => setReady(true), [])

  const {
    data: packages,
    isPending,
    isError,
    refetch,
  } = useMyServicePackages(ready ? userSlug : undefined)
  // Cờ USE khoá ⇒ không có nút đặt món bằng gói
  const { enabled: canUsePackage } = useServicePackageUse()

  // BE: mỗi khách tối đa một gói đang dùng
  const active = useMemo(
    () => packages?.find((p) => p.status === ServicePackageStatus.ACTIVE),
    [packages],
  )
  const past = useMemo(
    () => packages?.filter((p) => p !== active) ?? [],
    [packages, active],
  )

  // Chỉ bán khi đã có danh sách gói, không có gói đang dùng (BE 161103) và
  // cờ SALE không khoá
  const { saleLocked } = useServicePackageSale()
  const canBuy = ready && !!packages && !active && !saleLocked
  const pendingQuery = usePendingServicePackageOrder(canBuy)
  const pendingOrder = canBuy ? pendingQuery.data : undefined
  // Chờ tra đơn chờ xong mới tải gói bán, để danh sách không nháy trước thẻ
  // đơn. Dùng isFetched: tải lại sau lỗi không được tắt danh sách đang hiện
  const canList = canBuy && pendingQuery.isFetched && !pendingOrder
  const forSaleQuery = useServicePackagesForSale(canList)
  const forSale = canList ? forSaleQuery.data : undefined
  const buyLoading =
    canBuy && !pendingOrder && !(canList && forSaleQuery.isFetched)
  const hasForSale = !!forSale?.length

  // refetch() chạy cả truy vấn đang tắt, nên chỉ gọi khi được phép
  const { refetch: refetchPending } = pendingQuery
  const { refetch: refetchForSale } = forSaleQuery
  const refreshAll = useCallback(
    () =>
      Promise.all([
        refetch(),
        canBuy ? refetchPending() : undefined,
        canList ? refetchForSale() : undefined,
      ]),
    [refetch, canBuy, refetchPending, canList, refetchForSale],
  )

  // Quay về từ màn mua / màn đơn: đơn QR mới tạo không làm mới truy vấn nào,
  // và đơn có thể đã hoàn tất — tải lại đơn chờ cùng danh sách gói. App trở
  // lại từ nền (vd. từ app ngân hàng) lúc màn đang mở cũng vậy
  const refocusRef = useRef<() => void>(() => {})
  useEffect(() => {
    refocusRef.current = () => {
      if (!canBuy) return
      void refetch()
      void refetchPending()
    }
  }, [canBuy, refetch, refetchPending])
  const focusedOnceRef = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (focusedOnceRef.current) refocusRef.current()
      focusedOnceRef.current = true
      return focusManager.subscribe((focused) => {
        if (focused) refocusRef.current()
      })
    }, []),
  )

  const bg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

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
    void refreshAll().finally(() => setUserRefreshing(false))
  }, [refreshAll])

  const handleRetry = useCallback(() => {
    void refetch()
  }, [refetch])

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
              onCancelFailed={refreshAll}
            />
          </View>
        ) : hasForSale ? (
          <View style={s.section}>
            <PackageForSaleList templates={forSale} isDark={isDark} />
          </View>
        ) : buyLoading ? (
          <View style={s.section} testID="package-buy-loading">
            <InsetListSkeleton isDark={isDark} rows={2} />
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
      hasForSale,
      forSale,
      buyLoading,
      refreshAll,
    ],
  )

  const showError = shouldShowQueryError({ isError, hasData: !!packages })

  // Có thẻ đơn chờ / gói đang bán (hoặc đang tải) thì không hiện khối trống
  const hideEmpty =
    !!packages?.length || !!pendingOrder || hasForSale || buyLoading

  const ListEmpty = hideEmpty ? null : showError ? (
    <QueryErrorState onRetry={handleRetry} />
  ) : (
    <View style={s.emptyWrap} testID="service-package-empty">
      <Package size={40} color={colors.gray[400]} />
      <Text style={[s.emptyTitle, { color: textColor }]}>
        {t('profile.servicePackage.emptyTitle')}
      </Text>
      <Text style={[s.emptyHint, { color: subColor }]}>
        {t('profile.servicePackage.emptyHint')}
      </Text>
    </View>
  )

  const isLoading = !ready || (isPending && !isError)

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
  emptyWrap: { paddingTop: 48, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyHint: {
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 18,
  },
})
