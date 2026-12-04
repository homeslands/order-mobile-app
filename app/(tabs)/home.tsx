/** Tab Home. */
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Dimensions,
  InteractionManager,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  useColorScheme,
} from 'react-native'
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'

import {
  BalanceCard,
  HighlightMenuCarousel,
  HomeActionGrid,
  HomeBannerCard,
  HomeGreeting,
  HomeWalletActivity,
  RecentOrders,
  SwiperBanner,
} from '@/components/home'
import { TabScreenLayout, useTabBarBottomPadding } from '@/components/layout'
import { SeasonalHero } from '@/components/seasonal/seasonal-hero'
import { SeasonalStatusBar } from '@/components/seasonal/seasonal-status-bar'
import { Skeleton } from '@/components/ui'
import { BannerPage, QUERYKEY, colors } from '@/constants'
import { SEASONAL_HERO_HEIGHT } from '@/constants/seasonal-theme.constant'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useRunAfterTransition } from '@/hooks'
import { useBanners } from '@/hooks/use-banner'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { prefetchMenu } from '@/lib/menu-queries'
import {
  useAuthStore,
  useBranchStore,
  useMenuFilterStore,
  useUserStore,
} from '@/stores'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'
import type { IBanner } from '@/types'
import { Text } from '@/components/ui/text'

const SCREEN_W = Dimensions.get('window').width

/**
 * Banner tràn lên thanh trạng thái, đủ bề ngang (SwiperBanner khoá slide =
 * SCREEN_W và phân trang theo contentOffset.x / SCREEN_W), khung 16:9 để ảnh
 * hiện đủ. Đo banner thật (2026-10-30): "Món mới", "metro" 1672×941 (16:9);
 * "Matcha", "Đăng ký thành viên" 2048×878 (21:9) — đã thống nhất là admin
 * tải lại theo 16:9. Trong lúc chờ, ảnh dùng contain nên ảnh 21:9 hiện đủ với
 * dải trống trên dưới thay vì bị cắt.
 */
const BANNER_H = Math.round((SCREEN_W * 9) / 16)
/** Scrim thanh trạng thái hiện dần trong đoạn cuộn cuối trước khi banner khuất. */
const SCRIM_FADE = 24

const FALLBACK_BANNER: IBanner = {
  slug: 'fallback',
  createdAt: '',
  title: 'TREND Coffee',
  content: '',
  url: '',
  useButtonUrl: false,
  image: '',
  isActive: true,
  page: BannerPage.HOME,
}

export default function HomeScreen() {
  const { t } = useTranslation('home')
  const router = useRouter()
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const bottomPadding = useTabBarBottomPadding()
  const theme = useSeasonalThemeStore((s) => s.theme)

  const [ready, setReady] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  // Ẩn số dư — một nút mắt ở thẻ ví che cả số dư lẫn giao dịch gần đây
  const [amountsHidden, setAmountsHidden] = useState(false)
  const toggleAmounts = useCallback(() => setAmountsHidden((v) => !v), [])

  const {
    data: bannerResponse,
    isLoading: isBannerLoading,
    refetch: refetchBanners,
  } = useBanners({ page: BannerPage.HOME, isActive: true })

  useRunAfterTransition(() => setReady(true), [])

  const banners: IBanner[] = useMemo(() => {
    const raw = bannerResponse?.result
    return raw && raw.length > 0 ? raw : [FALLBACK_BANNER]
  }, [bannerResponse?.result])
  const showBannerSkeleton = !ready || isBannerLoading
  // Thẻ banner trong mùa lễ không có banner dự phòng: rỗng thì ẩn thẻ.
  const cardBanners: IBanner[] = useMemo(
    () => bannerResponse?.result ?? [],
    [bannerResponse?.result],
  )
  // Mùa lễ: banner thành thẻ, nằm sau tấm QR — không chen trước các nút trả /
  // quét khách mở app để làm ở quầy. useMemo: lưới nút là memo.
  const bannerCard = useMemo(
    () =>
      theme ? (
        <HomeBannerCard banners={cardBanners} loading={showBannerSkeleton} />
      ) : null,
    [theme, cardBanners, showBannerSkeleton],
  )

  const queryClient = useQueryClient()

  // Home đã rảnh: tải trước Menu (danh mục + đợt món đầu) đúng khoá màn Menu
  // đọc, để bấm sang tab Menu là có món ngay. Đọc store qua getState: không
  // cần render lại Home khi các giá trị này đổi.
  useEffect(() => {
    if (!ready) return
    const task = InteractionManager.runAfterInteractions(() => {
      const userSlug = useUserStore.getState().userInfo?.slug
      void prefetchMenu(queryClient, {
        hasUser: useAuthStore.getState().isAuthenticated() && !!userSlug,
        branchSlug: useBranchStore.getState().branch?.slug,
        menuFilter: useMenuFilterStore.getState().menuFilter,
      })
    })
    return () => task.cancel()
  }, [ready, queryClient])
  // Home là màn dạng ví: kéo để làm mới thì khách chờ số dư mới, không chỉ
  // banner. Invalidate theo tiền tố — Home không giữ slug, và tiền tố
  // loyaltyPoints phủ cả key tổng điểm mà không phải dựng lại key đó ở đây.
  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([
      refetchBanners(),
      queryClient.invalidateQueries({
        queryKey: [QUERYKEY.profile, 'balance'],
      }),
      queryClient.invalidateQueries({ queryKey: [QUERYKEY.loyaltyPoints] }),
      queryClient.invalidateQueries({ queryKey: ['orders', 'history'] }),
      queryClient.invalidateQueries({ queryKey: [QUERYKEY.pointTransactions] }),
      queryClient.invalidateQueries({ queryKey: [QUERYKEY.cardOrder] }),
    ])
    setRefreshing(false)
  }, [refetchBanners, queryClient])

  const goMenu = useCallback(() => {
    router.push('/(tabs)/menu' as never)
  }, [router])

  const refreshControl = useMemo(
    () => (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={handleRefresh}
        tintColor={primaryColor}
        colors={[primaryColor]}
        // ScrollView bắt đầu từ y=0 dưới giờ/pin: đẩy vòng xoay xuống khỏi
        // thanh trạng thái, trên CẢ hai nền tảng — iOS có hỗ trợ prop này, và
        // offset 0 thì vòng xoay nằm sau tai thỏ / Dynamic Island.
        progressViewOffset={STATIC_TOP_INSET}
      />
    ),
    [refreshing, handleRefresh, primaryColor],
  )

  // Nền trang xám của app, thẻ trắng nổi trên đó — như mọi tab khác.
  const pageBg = isDark ? colors.background.dark : colors.background.light
  const foreground = isDark ? colors.foreground.dark : colors.foreground.light

  // Banner chạy dưới thanh trạng thái nên không có header cố định. Khi cuộn
  // qua banner, nội dung sẽ đè lên giờ/pin — một lớp nền cao bằng thanh trạng
  // thái hiện dần ngay trước khi banner khuất hẳn.
  const scrollY = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y
  })
  const topBlockHeight = theme ? SEASONAL_HERO_HEIGHT : BANNER_H
  const scrimOpaqueAt = topBlockHeight - STATIC_TOP_INSET
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [scrimOpaqueAt - SCRIM_FADE, scrimOpaqueAt],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }))

  return (
    <TabScreenLayout backgroundColor={pageBg}>
      {theme && (
        <SeasonalStatusBar scrollY={scrollY} threshold={scrimOpaqueAt} />
      )}
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={refreshControl}
      >
        {/* 1. Mùa lễ: cảnh lễ hội; ngoài mùa: banner khuyến mãi — cả hai
            tràn lên thanh trạng thái */}
        {theme ? (
          <SeasonalHero theme={theme} />
        ) : (
          <View
            testID="home-banner"
            style={{ height: BANNER_H, backgroundColor: pageBg }}
          >
            {showBannerSkeleton ? (
              <Skeleton className="h-full w-full rounded-none" />
            ) : (
              <SwiperBanner bannerData={banners} height={BANNER_H} />
            )}
          </View>
        )}

        {/* 2–4. Lời chào, số dư và các nút — KHÔNG chờ `ready`: đây là lớp
            điều khiển dùng ở quầy, chờ transition xong mới hiện là mất ý
            nghĩa. */}
        <HomeGreeting showBell={!theme} />
        <BalanceCard hidden={amountsHidden} onToggleHidden={toggleAmounts} />
        <HomeActionGrid afterQr={bannerCard} />

        {/* 5. Hoạt động ví — đơn chờ + giao dịch gần đây gạt Xu / Điểm;
            nút mắt ở thẻ ví che luôn số tiền ở đây (dùng ở quầy) */}
        <HomeWalletActivity ready={ready} hidden={amountsHidden} />

        {/* 6. Đơn hàng gần đây — chung kiểu dòng với giao dịch xu ở ví */}
        <RecentOrders ready={ready} />

        {/* 7. Sản phẩm nổi bật */}
        {ready && (
          <Animated.View
            style={s.sectionSpacing}
            entering={FadeInDown.duration(350).delay(140)}
          >
            <View style={s.sectionHeader}>
              <Text
                className="font-sans-semibold"
                style={[s.sectionTitle, { color: foreground }]}
              >
                {t('exploreMenu')}
              </Text>
              <Pressable onPress={goMenu} hitSlop={8}>
                <Text
                  className="font-sans-medium"
                  style={[s.sectionLink, { color: primaryColor }]}
                >
                  {t('viewMore')}
                </Text>
              </Pressable>
            </View>
            <HighlightMenuCarousel primaryColor={primaryColor} />
          </Animated.View>
        )}
      </Animated.ScrollView>

      <Animated.View
        testID="home-status-scrim"
        pointerEvents="none"
        style={[
          s.statusScrim,
          { height: STATIC_TOP_INSET, backgroundColor: pageBg },
          scrimStyle,
        ]}
      />
    </TabScreenLayout>
  )
}

const s = StyleSheet.create({
  statusScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  sectionSpacing: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  // Độ đậm đi qua họ font (font-sans-semibold/-medium), không qua fontWeight:
  // mỗi độ đậm của BeVietnamPro là một họ font riêng.
  sectionTitle: {
    fontSize: 18,
  },
  sectionLink: {
    fontSize: 14,
  },
})
