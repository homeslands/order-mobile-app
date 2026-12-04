import { FlashList } from '@shopify/flash-list'
import dayjs from 'dayjs'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useColorScheme, View } from 'react-native'

import {
  MenuImagePhaseContext,
  MenuItemRow,
  MENU_CARD_GAP,
  type MenuDisplayItem,
} from '@/app/(tabs)/menu/menu-item-row'
import { StickySectionHeader } from '@/components/ui/sticky-section-header'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { useCatalog } from '@/hooks'
import { useCatalogMenuPages } from '@/hooks/use-catalog-menu-pages'
import { toMenuDisplayItem } from '@/lib/menu-display-item'
import { buildMenuSections, type MenuSectionRow } from '@/lib/menu-sections'
import { scheduleStoreUpdate } from '@/lib/navigation'
import { useAuthStore, useOrderFlowStore } from '@/stores'
import type { IOrderItem } from '@/types'
import { capitalizeFirst, showToast } from '@/utils'

interface UpdateOrderMenusProps {
  branchSlug: string
  primaryColor: string
}

type Row = MenuSectionRow<MenuDisplayItem>

/**
 * Tắt maintainVisibleContentPosition (FlashList v2 bật mặc định): catalog load
 * progressive và resolve không theo thứ tự → item chèn phía trên làm MVCP đẩy
 * offset xuống, list mới vào đã ở giữa chừng. Xem app/(tabs)/menu/index.tsx.
 */
const MENU_MAINTAIN_POSITION = { disabled: true } as const
/** Hiện ảnh cho mọi thẻ khi đã qua khung hình đầu (giống Menu sau khi tải). */
const ALL_IMAGES = Number.MAX_SAFE_INTEGER

const getRowType = (row: Row) => row._kind
const rowKey = (row: Row) => (row._kind === 'header' ? row.key : row.data.id)

// Khoảng cách chỉ giữa hai thẻ món liền nhau (như Menu)
function RowSeparator({
  leadingItem,
  trailingItem,
}: {
  leadingItem?: Row
  trailingItem?: Row
}) {
  if (leadingItem?._kind !== 'item' || trailingItem?._kind !== 'item') {
    return null
  }
  return <View style={s.separator} />
}

/**
 * Tab "Thêm món" khi sửa đơn — cùng thẻ món (MenuItemRow) và dòng tiêu đề
 * nhóm như màn Menu (không ghim khi cuộn). Bấm thẻ hoặc nút + là thêm size rẻ
 * nhất vào đơn.
 */
export default function UpdateOrderMenus({
  branchSlug,
  primaryColor,
}: UpdateOrderMenusProps) {
  const { t } = useTranslation('menu')
  const { t: tToast } = useTranslation('toast')
  const isDark = useColorScheme() === 'dark'
  const { data: catalogs, isPending: isLoadingCatalog } = useCatalog()
  const hasUpdatingData = useOrderFlowStore((s) => s.updatingData !== null)
  const addDraftItem = useOrderFlowStore((s) => s.addDraftItem)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated())

  const menuRequest = useMemo(
    () => ({ branch: branchSlug, date: dayjs().format('YYYY-MM-DD') }),
    [branchSlug],
  )

  const catalogList = useMemo(() => catalogs?.result ?? [], [catalogs?.result])
  const catalogSlugs = useMemo(
    () => catalogList.map((c) => c.slug),
    [catalogList],
  )

  const catalogPages = useCatalogMenuPages({
    catalogSlugs,
    request: menuRequest,
    hasUser: isAuthenticated,
    enabled: !!branchSlug,
    batch: 3,
  })

  // Món còn đặt được lên trước, món khoá / hết hàng xuống cuối nhóm
  const displayItems = useMemo(() => {
    const items = catalogPages.menuItems
    if (!items) return undefined
    return items.map(toMenuDisplayItem).sort((a, b) => {
      if (a.menuItem.isLocked !== b.menuItem.isLocked)
        return Number(a.menuItem.isLocked) - Number(b.menuItem.isLocked)
      return Number(b.hasStock) - Number(a.hasStock)
    })
  }, [catalogPages.menuItems])

  const { rows } = useMemo(
    () => buildMenuSections(displayItems ?? [], catalogList, true),
    [displayItems, catalogList],
  )

  // Tra món theo id lúc bấm — ref để handleAdd ổn định (thẻ memo không vẽ lại
  // mỗi lần tải thêm nhóm)
  const itemsByIdRef = useRef(new Map<string, MenuDisplayItem>())
  useEffect(() => {
    const m = new Map<string, MenuDisplayItem>()
    for (const it of displayItems ?? []) m.set(it.id, it)
    itemsByIdRef.current = m
  }, [displayItems])

  const handleAdd = useCallback(
    (id: string) => {
      const data = itemsByIdRef.current.get(id)
      // Món hết hàng / bị khoá không thêm được vào đơn
      if (!data?.hasStock) return
      if (!useOrderFlowStore.getState().updatingData) return
      const product = data.menuItem.product
      const variant = data.cheapestVariant ?? product.variants?.[0]
      if (!variant) return
      const orderItem: IOrderItem = {
        id: `item_${dayjs().valueOf()}_${Math.random().toString(36).slice(2, 11)}`,
        slug: product.slug,
        image: product.image,
        name: product.name,
        quantity: 1,
        size: variant.size?.name,
        allVariants: product.variants,
        variant,
        originalPrice: variant.price,
        productSlug: product.slug,
        description: product.description,
        isLimit: product.isLimit,
        isGift: product.isGift,
        promotion: data.menuItem.promotion ?? null,
        promotionValue: data.menuItem.promotion?.value ?? 0,
        note: '',
      }
      scheduleStoreUpdate(() => addDraftItem(orderItem))
      showToast(tToast('toast.addSuccess'))
    },
    [addDraftItem, tToast],
  )

  // Ảnh bật sau khung hình đầu — tránh giải mã nặng lúc vừa chuyển tab
  const [showImage, setShowImage] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShowImage(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      if (item._kind === 'header') {
        // Tiêu đề nhóm chỉ là một dòng trong danh sách — không ghim khi cuộn
        return (
          <StickySectionHeader
            title={capitalizeFirst(item.name)}
            subtitle={t('menu.catalogItemCount', { count: item.count })}
            stuck={false}
            isDark={isDark}
          />
        )
      }
      const { data } = item
      return (
        <MenuItemRow
          id={data.id}
          name={data.name}
          imageUrl={data.imageUrl}
          listIndex={data.listIndex}
          description={data.description}
          isTopSell={data.isTopSell}
          isNew={data.isNew}
          rawPrice={data.rawPrice}
          promotionValue={data.promotionValue}
          primaryColor={primaryColor}
          isDark={isDark}
          hasStock={data.hasStock}
          onDetail={handleAdd}
          onAddToCart={handleAdd}
        />
      )
    },
    [handleAdd, primaryColor, isDark, t],
  )

  const muted = isDark ? colors.gray[400] : colors.gray[500]

  if (!hasUpdatingData) return null

  if (!branchSlug) {
    return (
      <View style={s.center}>
        <Text style={[s.grayText, { color: muted }]}>
          {t(
            'menu.noBranchForMenu',
            'Không xác định được chi nhánh để tải thực đơn',
          )}
        </Text>
      </View>
    )
  }

  if (catalogPages.isLoading || isLoadingCatalog) {
    return (
      <View style={s.skeletonList}>
        {Array.from({ length: 5 }).map((_, i) => (
          <View
            key={i}
            style={[
              s.skeletonItem,
              { backgroundColor: isDark ? colors.gray[700] : colors.gray[200] },
            ]}
          />
        ))}
      </View>
    )
  }

  if (!displayItems || displayItems.length === 0) {
    return (
      <View style={s.center}>
        <Text style={[s.grayText, { color: muted }]}>
          {t('menu.noData', 'Không có dữ liệu')}
        </Text>
      </View>
    )
  }

  return (
    <View style={s.container}>
      <MenuImagePhaseContext.Provider value={showImage ? ALL_IMAGES : 0}>
        <FlashList<Row>
          data={rows}
          keyExtractor={rowKey}
          getItemType={getRowType}
          renderItem={renderItem}
          ItemSeparatorComponent={RowSeparator}
          maintainVisibleContentPosition={MENU_MAINTAIN_POSITION}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.listContent}
          onEndReached={() => {
            if (catalogPages.hasMore && !catalogPages.isLoadingMore)
              catalogPages.loadMore()
          }}
          onEndReachedThreshold={0.6}
        />
      </MenuImagePhaseContext.Provider>
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1 },
  listContent: { paddingTop: 8, paddingBottom: 32 },
  separator: { height: MENU_CARD_GAP },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 48,
  },
  grayText: { textAlign: 'center' },
  skeletonList: { padding: 16, gap: 12 },
  skeletonItem: { height: 104, borderRadius: 16, marginHorizontal: 16 },
})
