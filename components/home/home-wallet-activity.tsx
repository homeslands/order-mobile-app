/**
 * Trang chủ gộp (spec home-wallet-merge) — hoạt động ví dưới lưới nút:
 * - Đơn mua thẻ đang chờ thanh toán (chỉ khi có), như tab Thẻ quà.
 * - "Giao dịch gần đây" gạt Xu / Điểm, 3 dòng; nút mắt ở thẻ ví che luôn số
 *   tiền ở đây (Trang chủ dùng ở quầy).
 *
 * - Bấm một giao dịch mở sheet chi tiết của nó ngay trên Trang chủ; "Xem tất
 *   cả" mới sang màn lịch sử.
 *
 * Chỉ gọi API khi đã chuyển màn xong (`ready`) và đã đăng nhập; giao dịch
 * điểm chỉ tải khi khách gạt sang "Điểm" lần đầu.
 */
import { useFocusEffect } from '@react-navigation/native'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useColorScheme } from 'react-native'

import { CoinTransactionDetailSheet } from '@/app/profile/coin-transaction-detail-sheet'
import { LoyaltyPointDetailHistoryDialog } from '@/app/profile/loyalty-point-detail-dialog'
import { coinTxToRow } from '@/components/coin/coin-tx-row'
import { PendingOrderBanner } from '@/components/gift-card/wallet/pending-order-banner'
import { loyaltyTxToRow } from '@/components/loyalty-point/loyalty-tx-row'
import {
  type RecentListRow,
  RecentListSection,
} from '@/components/ui/recent-list-section'
import { SegmentedToggle } from '@/components/ui/segmented-toggle'
import { useRecentLoyaltyHistory } from '@/hooks/use-loyalty-point'
import { usePendingCardOrder } from '@/hooks/use-pending-card-order'
import { useRecentCoinTransactions } from '@/hooks/use-point-transaction'
import { navigateNative } from '@/lib/navigation'
import { useUserStore } from '@/stores'
import type { ILoyaltyPointHistory, IPointTransaction } from '@/types'

type WalletTab = 'coin' | 'points'
type Route = Parameters<typeof navigateNative.push>[0]

export const HomeWalletActivity = memo(function HomeWalletActivity({
  ready,
  hidden,
}: {
  /** Trang chủ đã chuyển màn xong. */
  ready: boolean
  /** Nút mắt ở thẻ ví — che số tiền ở giao dịch gần đây. */
  hidden: boolean
}) {
  const { t } = useTranslation('home')
  const { t: tGift } = useTranslation('giftCard')
  const { t: tProfile } = useTranslation('profile')
  const { t: tCommon } = useTranslation('common')
  const isDark = useColorScheme() === 'dark'
  const slug = useUserStore((s) => s.userInfo?.slug)
  const enabled = ready && !!slug

  const [tab, setTab] = useState<WalletTab>('coin')
  // Đã gạt sang Điểm ít nhất một lần — giữ bật để gạt qua lại không tắt /
  // gọi lại truy vấn
  const [pointsSeen, setPointsSeen] = useState(false)

  const pending = usePendingCardOrder(slug, enabled)
  const coinQ = useRecentCoinTransactions(slug, enabled)
  const pointsQ = useRecentLoyaltyHistory(slug, enabled && pointsSeen)

  const { markNow, refetch: refetchPending, handleExpire } = pending
  const refetchCoin = coinQ.refetch
  const refetchPoints = pointsQ.refetch

  // Focus chỉ làm mới khối đang hiện; khối kia ghi lại ở đây và được làm mới
  // khi gạt sang — để danh sách khớp số dư trên thẻ ví (vd. vừa được cộng điểm)
  const staleTab = useRef<WalletTab | null>(null)
  const handleTab = useCallback(
    (v: WalletTab) => {
      setTab(v)
      if (staleTab.current === v) {
        staleTab.current = null
        // Lần đầu gạt Điểm: truy vấn vừa bật tự tải, không gọi thêm
        if (v === 'coin') void refetchCoin()
        else if (pointsSeen) void refetchPoints()
      }
      if (v === 'points') setPointsSeen(true)
    },
    [pointsSeen, refetchCoin, refetchPoints],
  )

  // Quay lại Trang chủ (focus lần 2+): đặt lại mốc giờ đơn chờ, làm mới đơn
  // chờ và khối đang hiện — Home không unmount, refetchOnWindowFocus tắt
  const firstFocus = useRef(true)
  // Khối đang hiện, đọc trong callback focus — không đưa `tab` vào deps để
  // gạt Xu / Điểm không chạy lại callback focus (sẽ gọi làm mới thừa)
  const tabRef = useRef(tab)
  useEffect(() => {
    tabRef.current = tab
  }, [tab])
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false
        return
      }
      if (!slug) return
      markNow()
      void refetchPending()
      if (tabRef.current === 'coin') void refetchCoin()
      else void refetchPoints()
      staleTab.current = tabRef.current === 'coin' ? 'points' : 'coin'
    }, [slug, markNow, refetchPending, refetchCoin, refetchPoints]),
  )

  const openPay = useCallback(
    (orderSlug: string) =>
      navigateNative.push(`/gift-card/checkout/${orderSlug}` as Route),
    [],
  )
  const openCoinHistory = useCallback(
    () => navigateNative.push('/profile/coin-hub' as Route),
    [],
  )
  const openPointsHistory = useCallback(
    () => navigateNative.push('/profile/loyalty-point-hub' as Route),
    [],
  )
  const [coinDetail, setCoinDetail] = useState<IPointTransaction | null>(null)
  const [pointDetail, setPointDetail] = useState<ILoyaltyPointHistory | null>(
    null,
  )
  const closeCoinDetail = useCallback(() => setCoinDetail(null), [])
  const closePointDetail = useCallback(() => setPointDetail(null), [])
  const onPointDetailOpenChange = useCallback((open: boolean) => {
    if (!open) setPointDetail(null)
  }, [])
  const retry = useCallback(() => {
    if (tab === 'coin') void refetchCoin()
    else void refetchPoints()
  }, [tab, refetchCoin, refetchPoints])

  const coinRows = useMemo<RecentListRow[] | undefined>(
    () =>
      coinQ.data
        ?.slice(0, 3)
        .map((item) =>
          coinTxToRow(item, { isDark, t: tProfile, onPress: setCoinDetail }),
        ),
    [coinQ.data, isDark, tProfile],
  )
  const pointRows = useMemo<RecentListRow[] | undefined>(
    () =>
      pointsQ.data?.slice(0, 3).map((item) =>
        loyaltyTxToRow(item, {
          isDark,
          t: tProfile,
          onPress: setPointDetail,
        }),
      ),
    [pointsQ.data, isDark, tProfile],
  )

  const segOptions = useMemo(
    () => [
      { value: 'coin' as const, label: t('wallet.segCoin') },
      { value: 'points' as const, label: t('wallet.segPoints') },
    ],
    [t],
  )

  if (!slug) return null

  const isCoin = tab === 'coin'
  const q = isCoin ? coinQ : pointsQ

  return (
    <>
      <PendingOrderBanner
        pick={enabled ? pending.pick : null}
        error={enabled && pending.isError && !pending.hasData}
        onRetry={refetchPending}
        onPay={openPay}
        onExpire={handleExpire}
      />
      <RecentListSection
        title={t('wallet.recent')}
        seeAllLabel={tGift('wallet.seeAll')}
        onSeeAll={isCoin ? openCoinHistory : openPointsHistory}
        accessory={
          <SegmentedToggle
            options={segOptions}
            value={tab}
            onChange={handleTab}
            isDark={isDark}
            testID="home-wallet-seg"
          />
        }
        rows={isCoin ? coinRows : pointRows}
        loading={q.isPending && !q.isError}
        error={q.isError}
        masked={hidden}
        emptyText={
          isCoin ? tGift('wallet.recentEmpty') : t('wallet.pointsEmpty')
        }
        errorText={
          isCoin ? tGift('wallet.recentError') : t('wallet.pointsError')
        }
        retryLabel={tCommon('common.loadError.retry')}
        onRetry={retry}
        isDark={isDark}
        testIDPrefix="home-tx"
      />
      {coinDetail && (
        <CoinTransactionDetailSheet
          visible
          transaction={coinDetail}
          onClose={closeCoinDetail}
        />
      )}
      {pointDetail && (
        <LoyaltyPointDetailHistoryDialog
          isOpen
          onOpenChange={onPointDetailOpenChange}
          history={pointDetail}
          onCloseSheet={closePointDetail}
        />
      )}
    </>
  )
})
