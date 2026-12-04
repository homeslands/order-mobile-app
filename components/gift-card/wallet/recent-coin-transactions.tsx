/**
 * 3 giao dịch xu mới nhất ngay dưới số dư — "Xem tất cả" mở ví xu đầy đủ
 * (lọc, thống kê). Nhãn theo loại như ví xu. Bố cục dùng chung với "Đơn hàng
 * gần đây" ở Home (RecentListSection).
 */
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { coinTxToRow } from '@/components/coin/coin-tx-row'
import {
  type RecentListRow,
  RecentListSection,
} from '@/components/ui/recent-list-section'
import type { IPointTransaction } from '@/types'

interface RecentCoinTransactionsProps {
  /** undefined = chưa tải xong / không tải được. */
  items?: IPointTransaction[]
  loading: boolean
  error: boolean
  isDark: boolean
  onRetry: () => void
  onSeeAll: () => void
}

export const RecentCoinTransactions = memo(function RecentCoinTransactions({
  items,
  loading,
  error,
  isDark,
  onRetry,
  onSeeAll,
}: RecentCoinTransactionsProps) {
  const { t } = useTranslation('giftCard')
  const { t: tProfile } = useTranslation('profile')
  const { t: tCommon } = useTranslation('common')

  const rows = useMemo<RecentListRow[] | undefined>(
    () =>
      items
        ?.slice(0, 3)
        .map((item) =>
          coinTxToRow(item, { isDark, t: tProfile, onPress: onSeeAll }),
        ),
    [items, isDark, tProfile, onSeeAll],
  )

  return (
    <RecentListSection
      title={t('wallet.recent')}
      seeAllLabel={t('wallet.seeAll')}
      onSeeAll={onSeeAll}
      rows={rows}
      loading={loading}
      error={error}
      emptyText={t('wallet.recentEmpty')}
      errorText={t('wallet.recentError')}
      retryLabel={tCommon('common.loadError.retry')}
      onRetry={onRetry}
      isDark={isDark}
      testIDPrefix="recent-tx"
    />
  )
})
