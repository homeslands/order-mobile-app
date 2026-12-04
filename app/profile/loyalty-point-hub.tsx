/**
 * Loyalty Point Hub
 * Route: /profile/loyalty-point-hub
 *
 * Layout:
 *   [Hero — cố định, gradient fade]
 *   [Filter bar — cố định, type chips + filter button + active date]
 *   [Danh sách — flex:1, scroll độc lập, infinite load 20/trang]
 */
import {
  FlashList,
  type FlashListRef,
  type ListRenderItem,
} from '@shopify/flash-list'
import dayjs from 'dayjs'
import { SlidersHorizontal, Trophy } from 'lucide-react-native'
import { useFocusEffect } from '@react-navigation/native'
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

import { LoyaltyPointDetailHistoryDialog } from '@/app/profile/loyalty-point-detail-dialog'
import {
  DEFAULT_LOYALTY_FILTER,
  isLoyaltyFilterActive,
  LoyaltyPointFilterSheet,
  type LoyaltyPointFilter,
} from '@/components/loyalty-point/loyalty-point-filter-sheet'
import { loyaltyTxToRow } from '@/components/loyalty-point/loyalty-tx-row'
import {
  QueryErrorState,
  shouldShowQueryError,
} from '@/components/ui/query-error-state'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { BalanceHeroCard } from '@/components/ui/balance-hero-card'
import {
  INSET_ROW_HEIGHT,
  InsetListItem,
  InsetListSkeleton,
  ListTitle,
} from '@/components/ui/recent-list-section'
import { colors, LoyaltyPointHistoryType } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  useLoyaltyPointHistoryInfinite,
  useLoyaltyPoints,
} from '@/hooks/use-loyalty-point'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import { useUserStore } from '@/stores'
import type { ILoyaltyPointHistory } from '@/types'
import { Text } from '@/components/ui/text'

// ─── Constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20
const ALL_TYPES = [
  LoyaltyPointHistoryType.ADD,
  LoyaltyPointHistoryType.USE,
  LoyaltyPointHistoryType.RESERVE,
  LoyaltyPointHistoryType.REFUND,
]

// ─── Type filter bar ──────────────────────────────────────────────────────────

const TypeFilterBar = memo(function TypeFilterBar({
  selected,
  primaryColor,
  isDark,
  onSelect,
}: {
  /** null = Tất cả; undefined = lọc nhiều loại trong sheet, không chip nào sáng */
  selected: LoyaltyPointHistoryType | null | undefined
  primaryColor: string
  isDark: boolean
  onSelect: (v: LoyaltyPointHistoryType | null) => void
}) {
  const { t } = useTranslation('profile')
  const { t: tCommon } = useTranslation('common')

  const OPTS = useMemo(
    () => [
      { label: tCommon('common.all'), value: null },
      { label: t('profile.points.add'), value: LoyaltyPointHistoryType.ADD },
      { label: t('profile.points.use'), value: LoyaltyPointHistoryType.USE },
      {
        label: t('profile.points.reserve'),
        value: LoyaltyPointHistoryType.RESERVE,
      },
      {
        label: t('profile.points.refund'),
        value: LoyaltyPointHistoryType.REFUND,
      },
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

export default function LoyaltyPointHubScreen() {
  const { t } = useTranslation('profile')
  const { t: tGift } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom } = useSafeAreaInsets()
  const userSlug = useUserStore((s) => s.userInfo?.slug)

  const [ready, setReady] = useState(false)
  const [filter, setFilter] = useState<LoyaltyPointFilter>(
    DEFAULT_LOYALTY_FILTER,
  )
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedHistory, setSelectedHistory] =
    useState<ILoyaltyPointHistory | null>(null)

  const flashListRef = useRef<FlashListRef<ILoyaltyPointHistory>>(null)

  useRunAfterTransition(() => setReady(true), [])

  const isFilterActive = isLoyaltyFilterActive(filter)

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

  // Chip lọc nhanh và sheet lọc cùng ghi vào filter.types — trước là hai
  // trạng thái riêng, chip và sheet hiện lệch nhau
  const effectiveTypes = filter.types.length > 0 ? filter.types : ALL_TYPES
  const chipSelected =
    filter.types.length === 0
      ? null
      : filter.types.length === 1
        ? filter.types[0]
        : undefined

  // ── Data ─────────────────────────────────────────────────────────────────────

  const {
    data: loyaltyPointData,
    isPending: loadingTotal,
    isError: totalError,
    refetch: refetchTotal,
  } = useLoyaltyPoints(ready ? (userSlug ?? undefined) : undefined)
  // Chưa tải được thì hiện "—", không hiện 0 — khách tưởng mất hết điểm
  const totalPoints = loyaltyPointData?.totalPoints

  const {
    data: historyPages,
    isPending: loadingHistory,
    isError: historyError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchHistory,
  } = useLoyaltyPointHistoryInfinite({
    slug: ready ? (userSlug ?? '') : '',
    size: PAGE_SIZE,
    types: effectiveTypes,
    fromDate: filter.fromDate
      ? dayjs(filter.fromDate).format('YYYY-MM-DD')
      : undefined,
    toDate: filter.toDate
      ? dayjs(filter.toDate).format('YYYY-MM-DD')
      : undefined,
  })

  const historyList = useMemo(() => {
    // BE phân trang offset, sắp date DESC không tie-breaker — giao dịch mới
    // chen vào giữa hai lần tải trang làm trang sau lặp lại cuối trang trước
    // (trùng key trong FlashList). Bỏ hàng trùng slug.
    const seen = new Set<string>()
    return (
      historyPages?.pages
        .flatMap((p) => p.result.items)
        .filter((it) => {
          const key = it.slug ?? it.id
          if (seen.has(key)) return false
          seen.add(key)
          return true
        }) ?? []
    )
  }, [historyPages])

  const isLoading = !ready || loadingHistory

  // Reset scroll khi filter thay đổi
  useEffect(() => {
    flashListRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filter])

  // ── Handlers ─────────────────────────────────────────────────────────────────

  // Spinner kéo-để-làm-mới chạy tới khi tải xong — không theo isRefetching
  // vì cờ đó bật cả khi tự tải lại lúc quay về màn
  const [userRefreshing, setUserRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setUserRefreshing(true)
    void Promise.all([refetchTotal(), refetchHistory()]).finally(() =>
      setUserRefreshing(false),
    )
  }, [refetchTotal, refetchHistory])

  const handleRetry = useCallback(() => {
    void refetchTotal()
    void refetchHistory()
  }, [refetchTotal, refetchHistory])

  // Quay lại màn thì tải lại. Callback giữ cố định (đọc qua ref) và bỏ lần
  // focus đầu — trước callback đổi theo `ready`, chạy lại đúng lúc query vừa
  // bật và đang tự tải → mỗi query gọi API hai lần khi mở màn.
  const focusRefetchRef = useRef({ ready, refetchTotal, refetchHistory })
  useEffect(() => {
    focusRefetchRef.current = { ready, refetchTotal, refetchHistory }
  }, [ready, refetchTotal, refetchHistory])
  const isFirstFocusRef = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocusRef.current) {
        isFirstFocusRef.current = false
        return
      }
      const {
        ready: isReady,
        refetchTotal: rt,
        refetchHistory: rh,
      } = focusRefetchRef.current
      if (isReady) {
        void rt()
        void rh()
      }
    }, []),
  )

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const handleRowPress = useCallback((item: ILoyaltyPointHistory) => {
    setSelectedHistory(item)
    setIsDetailOpen(true)
  }, [])

  const handleApplyFilter = useCallback((v: LoyaltyPointFilter) => {
    setFilter(v)
  }, [])

  const handleQuickType = useCallback((v: LoyaltyPointHistoryType | null) => {
    setFilter((prev) => ({ ...prev, types: v ? [v] : [] }))
  }, [])

  // ── Render helpers ────────────────────────────────────────────────────────────

  // Dòng kiểu nhóm iOS: các dòng liền nhau thành một thẻ trắng
  const lastIndex = historyList.length - 1
  const renderItem: ListRenderItem<ILoyaltyPointHistory> = useCallback(
    ({ item, index }) => (
      <InsetListItem
        row={loyaltyTxToRow(item, { isDark, t, onPress: handleRowPress })}
        first={index === 0}
        last={index === lastIndex}
        isDark={isDark}
      />
    ),
    [isDark, t, handleRowPress, lastIndex],
  )

  const keyExtractor = useCallback(
    (item: ILoyaltyPointHistory) => item.slug ?? item.id,
    [],
  )

  const overrideItemLayout = useCallback(
    (layout: { span?: number; size?: number }) => {
      layout.size = INSET_ROW_HEIGHT
    },
    [],
  )

  // Tiêu đề danh sách như "Giao dịch gần đây" ở tab Thẻ quà
  const ListHeader = useMemo(
    () => (
      <View style={s.listHeader}>
        <ListTitle
          title={t('profile.loyaltyPoint.hub.transactionHistory')}
          isDark={isDark}
        />
      </View>
    ),
    [t, isDark],
  )

  const ListFooter = isFetchingNextPage ? (
    <ActivityIndicator color={primaryColor} style={{ paddingVertical: 16 }} />
  ) : null

  const ListEmpty = isLoading ? null : shouldShowQueryError({
      isError: historyError,
      hasData: !!historyPages,
    }) ? (
    <QueryErrorState onRetry={handleRetry} />
  ) : (
    <View style={s.emptyWrap}>
      <Trophy size={40} color={colors.gray[400]} />
      <Text style={[s.emptyTitle, { color: textColor }]}>
        {t('profile.points.emptyTitle')}
      </Text>
      <Text style={[s.emptyHint, { color: subColor }]}>
        {isFilterActive
          ? t('profile.points.emptyFiltered')
          : t('profile.points.emptyHint')}
      </Text>
    </View>
  )

  // ── Active date chips ─────────────────────────────────────────────────────────

  const dateParts: string[] = []
  if (filter.fromDate)
    dateParts.push(
      t('profile.points.from', {
        date: dayjs(filter.fromDate).format('DD/MM/YY'),
      }),
    )
  if (filter.toDate)
    dateParts.push(
      t('profile.points.to', { date: dayjs(filter.toDate).format('DD/MM/YY') }),
    )

  return (
    <View style={[s.container, { backgroundColor: bg }]}>
      <FloatingHeader title={t('profile.points.title')} />

      {/* ── Số dư — cố định dưới header nổi, cùng thẻ gradient với tab Thẻ
          quà / ví xu (trước: khối cam cao) ─────────────────────────────── */}
      <View style={[s.top, { paddingTop: STATIC_TOP_INSET + 84 }]}>
        {/* Điểm dùng để làm gì — BE trừ thẳng vào tiền đơn, 1 điểm = 1đ.
            Tỉ lệ tích là cấu hình hệ thống app không đọc được nên không ghi. */}
        <BalanceHeroCard
          label={t('profile.loyaltyPoint.hub.balance')}
          value={totalPoints}
          unit={t('profile.points.point')}
          hint={t('profile.loyaltyPoint.hub.useHint')}
          toggleLabel={tGift('wallet.toggleBalance')}
          loading={loadingTotal && !totalError}
          error={totalError}
          onRetry={refetchTotal}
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
              selected={chipSelected}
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
            data={historyList}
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

      {selectedHistory && (
        <LoyaltyPointDetailHistoryDialog
          isOpen={isDetailOpen}
          onOpenChange={setIsDetailOpen}
          history={selectedHistory}
          onCloseSheet={() => setSelectedHistory(null)}
        />
      )}

      {filterSheetOpen && (
        <LoyaltyPointFilterSheet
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
  listHeader: { marginTop: 8 },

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
