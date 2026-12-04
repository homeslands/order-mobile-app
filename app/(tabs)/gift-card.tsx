/**
 * Tab "Thẻ quà" = ví xu (spec 2026-12-02 mục 5.2, mô phỏng wallet-tab-v2.html).
 * Một nơi cho ba việc: xem số dư, mua / nạp thẻ, theo dõi giao dịch.
 *
 * Từ trên xuống: số dư + Mua thẻ / Nạp thẻ / Trả bằng xu → đơn chờ thanh toán
 * (nếu có) → 3 giao dịch xu gần nhất → "Mã thẻ đã mua" / "Đơn mua thẻ".
 * Danh sách mệnh giá ở màn Mua thẻ (/gift-card/buy).
 *
 * Mỗi khối có trạng thái lỗi riêng; kéo để làm mới gọi lại tất cả; quay lại
 * tab thì làm mới (app tắt refetchOnWindowFocus).
 */
import { useFocusEffect } from 'expo-router'
import { Gift } from 'lucide-react-native'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'

import {
  TabHeader,
  TabScreenLayout,
  useTabBarBottomPadding,
} from '@/components/layout'
import {
  PendingOrderBanner,
  RecentCoinTransactions,
  WalletBalanceCard,
  WalletTiles,
} from '@/components/gift-card/wallet'
import { NotificationBell } from '@/components/notification/notification-bell'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { CardOrderStatus } from '@/constants/card-order.constant'
import { GiftCardUsageStatus } from '@/constants/gift-card.constant'
import { useCardOrders } from '@/hooks/use-card-order'
import { useCoinBalance } from '@/hooks/use-coin-balance'
import { useUserGiftCards } from '@/hooks/use-gift-cards'
import { useRecentCoinTransactions } from '@/hooks/use-point-transaction'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useQrActions } from '@/hooks/use-qr-actions'
import { navigateNative } from '@/lib/navigation'
import { useAuthStore, useUserStore } from '@/stores'
import { pickPendingOrder } from '@/utils/wallet-tab'

type Route = Parameters<typeof navigateNative.push>[0]
const go = (route: string) => navigateNative.push(route as Route)

export default function GiftCardWalletTab() {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const bottomPadding = useTabBarBottomPadding()
  const { openCoinPayment } = useQrActions()

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated())
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const enabled = isAuthenticated && !!userSlug

  // ── Dữ liệu ───────────────────────────────────────────────────────────────
  const balanceQ = useCoinBalance(enabled)
  const pendingQ = useCardOrders(
    {
      customerSlug: userSlug,
      status: CardOrderStatus.PENDING,
      page: 1,
      size: 10,
    },
    { enabled },
  )
  const ordersQ = useCardOrders(
    { customerSlug: userSlug, page: 1, size: 1 },
    { enabled },
  )
  const codesQ = useUserGiftCards(
    {
      customerSlug: userSlug,
      status: GiftCardUsageStatus.AVAILABLE,
      page: 1,
      size: 1,
    },
    { enabled },
  )
  const recentQ = useRecentCoinTransactions(userSlug, enabled)

  // Đồng hồ cho đơn chờ: mốc đặt lúc vào tab / làm mới / hết giờ, và không
  // sớm hơn lúc dữ liệu về — không đọc giờ trong lúc render
  const [clock, setClock] = useState(() => Date.now())
  const now = Math.max(clock, pendingQ.dataUpdatedAt)
  const pendingItems = pendingQ.data?.items
  const pick = useMemo(
    () => pickPendingOrder(pendingItems ?? [], now),
    [pendingItems, now],
  )
  const pendingCount = pick ? pick.others + 1 : 0

  const { refetch: refetchBalance } = balanceQ
  const refetchPending = pendingQ.refetch
  const refetchOrders = ordersQ.refetch
  const refetchCodes = codesQ.refetch
  const refetchRecent = recentQ.refetch

  const refetchAll = useCallback(
    () =>
      Promise.allSettled([
        refetchBalance(),
        refetchPending(),
        refetchOrders(),
        refetchCodes(),
        refetchRecent(),
      ]),
    [
      refetchBalance,
      refetchPending,
      refetchOrders,
      refetchCodes,
      refetchRecent,
    ],
  )

  // Quay lại tab (từ lần focus thứ hai): làm mới cả ví
  const firstFocus = useRef(true)
  useFocusEffect(
    useCallback(() => {
      setClock(Date.now())
      if (firstFocus.current) {
        firstFocus.current = false
        return
      }
      if (enabled) void refetchAll()
    }, [enabled, refetchAll]),
  )

  // Spinner chạy tới khi mọi khối tải xong
  const [refreshing, setRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    void refetchAll().finally(() => {
      setClock(Date.now())
      setRefreshing(false)
    })
  }, [refetchAll])

  const handlePendingExpire = useCallback(() => {
    setClock(Date.now())
    void refetchPending()
  }, [refetchPending])

  // ── Điều hướng ────────────────────────────────────────────────────────────
  // Mỗi nút vào thẳng luồng của nó (spec mục 10)
  const openTopUp = useCallback(() => go('/gift-card/buy?intent=self'), [])
  const openGift = useCallback(() => go('/gift-card/buy?intent=gift'), [])
  const openEnterCode = useCallback(() => go('/gift-card/redeem'), [])
  const openPay = useCallback(
    (slug: string) => go(`/gift-card/checkout/${slug}`),
    [],
  )
  const openCoinHub = useCallback(() => go('/profile/coin-hub'), [])
  const openCodes = useCallback(() => go('/profile/gift-cards'), [])
  const openOrders = useCallback(() => go('/profile/gift-card-orders'), [])
  const openLogin = useCallback(() => go('/auth/login'), [])

  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const bellColor = isDark
    ? colors.mutedForeground.dark
    : colors.mutedForeground.light

  return (
    <TabScreenLayout>
      <TabHeader
        variant="title"
        title={t('wallet.title')}
        rightActions={<NotificationBell color={bellColor} />}
      />

      {!isAuthenticated ? (
        <View style={s.empty}>
          <Gift size={48} color={colors.gray[300]} />
          <Text style={[s.emptyText, { color: subColor }]}>
            {t('menu.loginRequired')}
          </Text>
          <TouchableOpacity
            onPress={openLogin}
            activeOpacity={0.7}
            accessibilityRole="button"
            style={[s.loginBtn, { backgroundColor: primaryColor }]}
          >
            <Text style={s.loginText}>{t('menu.login')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: 8,
            paddingBottom: bottomPadding + 16,
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={primaryColor}
            />
          }
        >
          <WalletBalanceCard
            balance={balanceQ.hasData ? balanceQ.balance : undefined}
            loading={balanceQ.isLoading && !balanceQ.isError}
            error={balanceQ.isError}
            onRetry={refetchBalance}
            onTopUp={openTopUp}
            onGift={openGift}
            onEnterCode={openEnterCode}
            onPayWithCoins={openCoinPayment}
          />
          <PendingOrderBanner
            pick={pick}
            // Lỗi chỉ khi chưa có dữ liệu — có dữ liệu cũ thì vẫn hiện đơn
            error={pendingQ.isError && !pendingQ.data}
            onRetry={refetchPending}
            onPay={openPay}
            onExpire={handlePendingExpire}
          />
          <RecentCoinTransactions
            items={recentQ.data}
            loading={recentQ.isPending && !recentQ.isError}
            error={recentQ.isError}
            isDark={isDark}
            onRetry={refetchRecent}
            onSeeAll={openCoinHub}
          />
          <WalletTiles
            boughtCodes={codesQ.data?.total}
            orders={ordersQ.data?.total}
            pendingCount={pendingCount}
            loading={codesQ.isPending || ordersQ.isPending}
            onOpenCodes={openCodes}
            onOpenOrders={openOrders}
          />
        </ScrollView>
      )}
    </TabScreenLayout>
  )
}

const s = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyText: { fontSize: 15 },
  loginBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 999,
  },
  loginText: { color: colors.white.light, fontSize: 14, fontWeight: '600' },
})
