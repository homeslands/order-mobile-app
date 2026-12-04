/**
 * Coin Hub
 * Route: /profile/coin-hub
 *
 * Layout:
 *   [Hero — cố định, gradient fade, hiện số dư xu]
 *   [Filter bar — cố định, type chips + filter button + active date]
 *   [Danh sách — flex:1, scroll độc lập, infinite load 20/trang]
 */
import {
  FlashList,
  type FlashListRef,
  type ListRenderItem,
} from '@shopify/flash-list'
import dayjs from 'dayjs'
import { SlidersHorizontal, Wallet } from 'lucide-react-native'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CoinTransactionDetailSheet } from '@/app/profile/coin-transaction-detail-sheet'
import {
  CoinFilterSheet,
  DEFAULT_COIN_FILTER,
  isCoinFilterActive,
  type CoinFilter,
} from '@/components/coin/coin-filter-sheet'
import { coinTxToRow } from '@/components/coin/coin-tx-row'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { BalanceHeroCard } from '@/components/ui/balance-hero-card'
import {
  INSET_ROW_HEIGHT,
  InsetListItem,
  InsetListSkeleton,
  ListTitle,
} from '@/components/ui/recent-list-section'
import { colors, PointTransactionType } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  usePointTransactionAnalysis,
  usePointTransactionsInfinite,
} from '@/hooks/use-point-transaction'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import { useUserStore } from '@/stores'
import type { IPointTransaction } from '@/types'
import { formatPoints } from '@/utils'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import { Text } from '@/components/ui/text'

// ─── Constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20

// ─── Type filter bar ──────────────────────────────────────────────────────────

const TypeFilterBar = memo(function TypeFilterBar({
  selected,
  primaryColor,
  isDark,
  onSelect,
}: {
  selected: PointTransactionType | null
  primaryColor: string
  isDark: boolean
  onSelect: (v: PointTransactionType | null) => void
}) {
  const { t } = useTranslation('profile')
  const { t: tCommon } = useTranslation('common')

  const OPTS = useMemo(
    () => [
      { label: tCommon('common.all'), value: null },
      { label: t('profile.coin.typeIn'), value: PointTransactionType.IN },
      { label: t('profile.coin.typeOut'), value: PointTransactionType.OUT },
    ],
    [t, tCommon],
  )

  const chipBg = isDark ? colors.border.dark : colors.white.light
  const inactive = isDark ? colors.gray[400] : colors.gray[500]

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={tf.scroll}
    >
      {OPTS.map((opt) => {
        const active = selected === opt.value
        return (
          <Pressable
            key={String(opt.value)}
            onPress={() => onSelect(opt.value)}
            style={[
              tf.chip,
              { backgroundColor: active ? primaryColor : chipBg },
            ]}
          >
            <Text
              style={[
                tf.chipText,
                {
                  color: active ? colors.white.light : inactive,
                  fontWeight: active ? '700' : '500',
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
})

const tf = StyleSheet.create({
  scroll: { gap: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontSize: 12 },
})

// ─── Skeleton ─────────────────────────────────────────────────────────────────

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function CoinHubScreen() {
  const { t } = useTranslation('profile')
  const { t: tGift } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const userSlug = useUserStore((s) => s.userInfo?.slug)

  const [ready, setReady] = useState(false)
  const [filter, setFilter] = useState<CoinFilter>(DEFAULT_COIN_FILTER)
  const [quickType, setQuickType] = useState<PointTransactionType | null>(null)
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedTransaction, setSelectedTransaction] =
    useState<IPointTransaction | null>(null)

  const flashListRef = useRef<FlashListRef<IPointTransaction>>(null)

  useRunAfterTransition(() => setReady(true), [])

  const isFilterActive = isCoinFilterActive(filter)

  const bg = isDark ? colors.background.dark : colors.background.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const borderColor = isDark ? colors.border.dark : colors.gray[200]

  const listContentStyle = useMemo(
    () => ({
      paddingTop: 12,
      paddingBottom: bottom + 24,
    }),
    [bottom],
  )

  const effectiveType = useMemo(() => {
    if (quickType !== null) return quickType
    return filter.type ?? undefined
  }, [quickType, filter.type])

  // ── Data ─────────────────────────────────────────────────────────────────────

  const {
    data: analysis,
    isPending: loadingAnalysis,
    isError: analysisError,
    refetch: refetchAnalysis,
  } = usePointTransactionAnalysis(ready ? userSlug : undefined)

  // Chưa tải được thì undefined → hiện "—", không hiện 0 giả.
  const currentBalance = analysis?.netDifference

  const {
    data: txPages,
    isPending: loadingTx,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchTx,
    isError: txError,
  } = usePointTransactionsInfinite({
    userSlug: ready ? (userSlug ?? '') : '',
    size: PAGE_SIZE,
    type: effectiveType,
    fromDate: filter.fromDate
      ? dayjs(filter.fromDate).format('YYYY-MM-DD')
      : undefined,
    toDate: filter.toDate
      ? dayjs(filter.toDate).format('YYYY-MM-DD')
      : undefined,
  })

  const txList = useMemo(
    () => txPages?.pages.flatMap((p) => p.result.items) ?? [],
    [txPages],
  )

  const isLoading = !ready || loadingTx

  // Reset scroll khi filter thay đổi
  useEffect(() => {
    flashListRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filter, quickType])

  // ── Handlers ─────────────────────────────────────────────────────────────────

  // Spinner kéo-để-làm-mới chạy tới khi tải xong — trước để cố định false
  const [userRefreshing, setUserRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setUserRefreshing(true)
    void Promise.all([refetchAnalysis(), refetchTx()]).finally(() =>
      setUserRefreshing(false),
    )
  }, [refetchAnalysis, refetchTx])

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const handleRowPress = useCallback((item: IPointTransaction) => {
    setSelectedTransaction(item)
    setIsDetailOpen(true)
  }, [])

  const handleApplyFilter = useCallback((v: CoinFilter) => {
    setFilter(v)
    if (v.type !== null) setQuickType(null)
  }, [])

  const handleQuickType = useCallback((v: PointTransactionType | null) => {
    setQuickType(v)
    setFilter((prev) => ({ ...prev, type: null }))
  }, [])

  // ── Render helpers ────────────────────────────────────────────────────────────

  // Dòng kiểu nhóm iOS: các dòng liền nhau thành một thẻ trắng
  const lastIndex = txList.length - 1
  const renderItem: ListRenderItem<IPointTransaction> = useCallback(
    ({ item, index }) => (
      <InsetListItem
        row={coinTxToRow(item, { isDark, t, onPress: handleRowPress })}
        first={index === 0}
        last={index === lastIndex}
        isDark={isDark}
      />
    ),
    [isDark, t, handleRowPress, lastIndex],
  )

  const keyExtractor = useCallback((item: IPointTransaction) => item.slug, [])

  const overrideItemLayout = useCallback(
    (layout: { span?: number; size?: number }) => {
      layout.size = INSET_ROW_HEIGHT
    },
    [],
  )

  const ListFooter = isFetchingNextPage ? (
    <ActivityIndicator color={primaryColor} style={{ paddingVertical: 16 }} />
  ) : null

  const ListEmpty = !isLoading ? (
    shouldShowQueryError({ isError: txError, hasData: !!txPages }) ? (
      <QueryErrorState
        onRetry={() => {
          void refetchTx()
          void refetchAnalysis()
        }}
      />
    ) : (
      <View style={s.emptyWrap}>
        <Wallet size={40} color={colors.gray[400]} />
        <Text style={[s.emptyTitle, { color: textColor }]}>
          {t('profile.coin.emptyTitle')}
        </Text>
        <Text style={[s.emptyHint, { color: subColor }]}>
          {/* Chip Vào/Ra cũng là lọc — trước chọn chip mà trống thì hiện
              câu "chưa có giao dịch nào" */}
          {isFilterActive || quickType !== null
            ? t('profile.coin.emptyFiltered')
            : t('profile.coin.emptyHint')}
        </Text>
      </View>
    )
  ) : null

  // Tối: màu thẻ như các thẻ giao dịch — background.dark làm khối chìm vào nền
  const cardBg = isDark ? colors.card.dark : colors.gray[50]
  const cardBorder = isDark ? colors.border.dark : colors.gray[200]

  const ListHeader = useMemo(
    () => (
      <View style={s.listHeader}>
        {/* Thống kê trước, tiêu đề "Lịch sử giao dịch" ngay trên danh sách —
            trước tiêu đề nằm trên khối thống kê, đọc như thống kê là lịch sử */}
        {analysis && (
          <View
            style={[
              s.statsCard,
              { backgroundColor: cardBg, borderColor: cardBorder },
            ]}
          >
            <View style={s.statItem}>
              <Text style={[s.statLabel, { color: subColor }]}>
                {t('profile.coin.totalEarned')}
              </Text>
              <Text
                style={[
                  s.statValue,
                  {
                    color: isDark ? colors.success.dark : colors.success.solid,
                  },
                ]}
              >
                +{formatPoints(analysis.totalEarned)} {t('profile.coin.unit')}
              </Text>
            </View>
            <View style={[s.statDivider, { backgroundColor: cardBorder }]} />
            <View style={s.statItem}>
              <Text style={[s.statLabel, { color: subColor }]}>
                {t('profile.coin.totalSpent')}
              </Text>
              <Text style={[s.statValue, { color: colors.destructive.dark }]}>
                -{formatPoints(analysis.totalSpent)} {t('profile.coin.unit')}
              </Text>
            </View>
          </View>
        )}
        <ListTitle title={t('profile.coin.historyTitle')} isDark={isDark} />
      </View>
    ),
    [subColor, t, analysis, cardBg, cardBorder, isDark],
  )

  // ── Active date chips ─────────────────────────────────────────────────────────

  const dateParts: string[] = []
  if (filter.fromDate)
    dateParts.push(
      t('profile.coin.from', {
        date: dayjs(filter.fromDate).format('DD/MM/YY'),
      }),
    )
  if (filter.toDate)
    dateParts.push(
      t('profile.coin.to', { date: dayjs(filter.toDate).format('DD/MM/YY') }),
    )

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.coin.title')} />

      {/* ── Số dư — cố định dưới header nổi, cùng thẻ gradient với tab Thẻ
          quà (trước: khối cam cao 260) ─────────────────────────────────── */}
      <View style={[s.top, { paddingTop: STATIC_TOP_INSET + 84 }]}>
        <BalanceHeroCard
          label={t('profile.coin.balance')}
          value={currentBalance}
          unit={t('profile.coin.unit')}
          hint={tGift('wallet.rateHint')}
          toggleLabel={tGift('wallet.toggleBalance')}
          loading={loadingAnalysis && !analysisError}
          error={analysisError}
          onRetry={refetchAnalysis}
        />
      </View>

      {/* ── Filter bar — cố định ─────────────────────────────────────────── */}
      <View
        style={[
          s.filterBar,
          { backgroundColor: bg, borderBottomColor: borderColor },
        ]}
      >
        <View style={s.filterRow}>
          <View style={s.filterChipsWrap}>
            <TypeFilterBar
              selected={quickType}
              primaryColor={primaryColor}
              isDark={isDark}
              onSelect={handleQuickType}
            />
          </View>
          <Pressable
            onPress={() => setFilterSheetOpen(true)}
            hitSlop={8}
            style={[
              s.filterIconBtn,
              { backgroundColor: primaryColor, borderColor: primaryColor },
            ]}
          >
            <SlidersHorizontal size={16} color={colors.white.light} />
            {isFilterActive && (
              <View
                style={[s.filterDot, { backgroundColor: colors.white.light }]}
              />
            )}
          </Pressable>
        </View>

        {dateParts.length > 0 && (
          <View style={s.dateParts}>
            {dateParts.map((p) => (
              <View
                key={p}
                style={[s.dateBadge, { backgroundColor: `${primaryColor}15` }]}
              >
                <Text style={[s.dateBadgeText, { color: primaryColor }]}>
                  {p}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* ── Danh sách — scroll độc lập ───────────────────────────────────── */}
      <View style={s.listArea}>
        {isLoading ? (
          <InsetListSkeleton isDark={isDark} />
        ) : (
          <FlashList
            ref={flashListRef}
            data={txList}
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
              />
            }
          />
        )}
      </View>

      {selectedTransaction && (
        <CoinTransactionDetailSheet
          visible={isDetailOpen}
          transaction={selectedTransaction}
          onClose={() => {
            setIsDetailOpen(false)
            setSelectedTransaction(null)
          }}
        />
      )}

      {filterSheetOpen && (
        <CoinFilterSheet
          visible
          value={filter}
          primaryColor={primaryColor}
          isDark={isDark}
          onClose={() => setFilterSheetOpen(false)}
          onApply={handleApplyFilter}
        />
      )}
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  top: { paddingHorizontal: 16, paddingBottom: 4 },

  // ── Filter bar
  filterBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterChipsWrap: { flex: 1 },
  filterIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  filterDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'white',
  },

  // ── Date badges
  dateParts: { flexDirection: 'row', gap: 6 },
  dateBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  dateBadgeText: { fontSize: 12, fontWeight: '600' },

  // ── List
  listArea: { flex: 1 },

  // ── List header
  listHeader: { gap: 12, marginTop: 8 },
  statsCard: {
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
  },
  statItem: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, gap: 4 },
  statLabel: { fontSize: 11, fontWeight: '500' },
  statValue: { fontSize: 15, fontWeight: '700' },
  statDivider: { width: StyleSheet.hairlineWidth },

  // ── Empty
  emptyWrap: { paddingTop: 48, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyHint: {
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 18,
  },
})
