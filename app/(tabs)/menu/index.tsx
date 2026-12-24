/**
 * Tab Menu — FlashList + phase-gated images + ref-stable callbacks.
 * UI & logic ported from perf/index.tsx, store bridged to order-flow.
 */
import {
  extractMenuItems,
  getPublicSpecificMenu,
  getSpecificMenu,
} from '@/api/menu'
import { Images } from '@/assets/images'
import { BranchHint, SelectBranchDropdown } from '@/components/branch'
import { TabScreenLayout, useTabBarBottomPadding } from '@/components/layout'
import { StickySectionHeader } from '@/components/ui/sticky-section-header'
import { MenuItemRowSkeleton } from '@/components/menu/menu-item-row-skeleton'
import { MenuSourceTabs } from '@/components/menu/menu-source-tabs'
import { PriceFilterSheet } from '@/components/menu/price-sheet'
import { PressableWithFeedback } from '@/components/navigation/pressable-with-feedback'
import { NotificationBell } from '@/components/notification/notification-bell'
import { colors, OrderFlowStep, QUERYKEY } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useCatalog } from '@/hooks/use-catalog'
import { MENU_QUERY_SKIP_CODES } from '@/lib/global-error-gate'
import { useCatalogMenuPages } from '@/hooks/use-catalog-menu-pages'
import { useEntryFetchGate } from '@/hooks/use-entry-fetch-gate'
import { useMenuScreenState } from '@/hooks/use-menu-screen-state'
import {
  MENU_CATALOG_BATCH,
  menuRequestForFilter,
  PACKAGE_MENU_SKIP_CODES,
  packageMenuGoneCode,
} from '@/lib/menu-queries'
import { addWithCartKind, buildPackageOrderItem } from '@/lib/cart-kind-guard'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { prefetchThumbnails } from '@/lib/image/on-device-resize'
import { THUMBNAIL_AHEAD_MAX } from '@/lib/image/resize-config'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useOrderFlowStore, useUserStore } from '@/stores'
import { useLoginSheetStore } from '@/stores/login-sheet.store'
import { useMenuSourceStore } from '@/stores/menu-source.store'
import { useSetMenuFilter } from '@/stores/selectors'
import { useTransientNavStore } from '@/stores/transient-nav.store'
import type { ISpecificMenuRequest } from '@/types'
import { IOrderItem } from '@/types'
import { getAheadImageUrls } from '@/utils/menu-image-prefetch'
import { getMenuListEmptyState, isMenuLoadError } from '@/utils/menu-stock'
import { getProductImageUrl, IMAGE_PRESET } from '@/utils/product-image-url'
import { capitalizeFirst } from '@/utils/format'
import { showErrorToast, showToast } from '@/utils/toast'
import { useFocusEffect } from '@react-navigation/native'
import {
  FlashList,
  type FlashListRef,
  type RenderTarget,
} from '@shopify/flash-list'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { CloudOff, MapPin } from 'lucide-react-native'
import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  AppState,
  InteractionManager,
  Pressable,
  RefreshControl,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'

import { Text } from '@/components/ui/text'
import type { CatalogChipData } from './menu-filter-bar'
import { MenuFilterBar } from './menu-filter-bar'
import { buildMenuSections, type MenuSectionRow } from '@/lib/menu-sections'
import { toMenuDisplayItem } from '@/lib/menu-display-item'
import type { MenuDisplayItem } from './menu-item-row'
import {
  MENU_CARD_GAP,
  MENU_IMAGE_HIGH_PRIORITY_COUNT,
  MenuImagePhaseContext,
  MenuItemRow,
  menuViewabilityConfig,
} from './menu-item-row'

type FlatItem = MenuSectionRow<MenuDisplayItem>

const menuKeyExtractor = (item: FlatItem) =>
  item._kind === 'header' ? item.key : item.data.id

const menuGetItemType = (item: FlatItem) => item._kind

/** Khoảng trống giữa hai thẻ món liền nhau (không đặt quanh tiêu đề nhóm). */
function MenuRowSeparator({
  leadingItem,
  trailingItem,
}: {
  leadingItem?: FlatItem
  trailingItem?: FlatItem
}) {
  if (leadingItem?._kind !== 'item' || trailingItem?._kind !== 'item') {
    return null
  }
  return <View style={{ height: MENU_CARD_GAP }} />
}

const MENU_IMAGE_PREFETCH_DEBOUNCE_MS = 100
const MENU_ENTRY_IMAGE_DELAY_MS = 300
/**
 * Hạn chót mở toàn bộ ảnh, tính từ lúc màn nhận focus. Rộng hơn nhiều so với
 * đường đi bình thường (`runAfterInteractions` + 300ms + một frame) nên không
 * cướp việc của cơ chế giãn tải; chỉ cứu khi đường đó không bao giờ tới đích.
 */
const MENU_IMAGE_REVEAL_MAX_WAIT_MS = 2500
const ENABLE_SCROLL_PREFETCH = true
const SEARCH_DEBOUNCE_MS = 300

/**
 * FlashList v2 bật maintainVisibleContentPosition mặc định. Menu load
 * progressive theo từng catalog và các query resolve KHÔNG theo thứ tự, nên
 * item của catalog trước có thể bị chèn phía trên → MVCP giữ neo item đang
 * thấy và đẩy offset xuống, làm list "mới vào" đã nằm giữa chừng.
 * Đây là list top-down thường, không cần giữ neo → tắt.
 */
const MENU_MAINTAIN_POSITION = { disabled: true } as const

export default function MenuPage() {
  const router = useRouter()
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { t } = useTranslation('menu')
  const { userSlug, isAuthenticated, menuFilter, branchSlug } =
    useMenuScreenState()
  const setMenuFilter = useSetMenuFilter()
  const bottomPadding = useTabBarBottomPadding()
  const { pkg, enabled: packageEnabled } = useServicePackageUse()
  const menuSource = useMenuSourceStore((s) => s.source)
  const setMenuSource = useMenuSourceStore((s) => s.setSource)
  // Nguồn "Gói của tôi": chỉ món trong gói, không lọc / tìm.
  const isPackageSource = menuSource === 'package' && packageEnabled
  const [imagePhaseCount, setImagePhaseCount] = useState(0)

  // ── Order flow store bridge (read via getState to avoid re-render deps) ──

  // ── Search: local input + debounced filter keyword ──
  const [searchText, setSearchText] = useState('')
  const [searchKeyword, setSearchKeyword] = useState('')
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSearchChange = useCallback((text: string) => {
    setSearchText(text)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => {
      setSearchKeyword(text.trim().toLowerCase())
    }, SEARCH_DEBOUNCE_MS)
  }, [])

  const handleSearchClear = useCallback(() => {
    setSearchText('')
    setSearchKeyword('')
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
  }, [])

  useEffect(
    () => () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    },
    [],
  )

  // Stable ref map — handlers read from here instead of closing over itemsRaw.
  const itemsMapRef = React.useRef<Map<string, MenuDisplayItem>>(new Map())
  const shouldClearMemoryCacheOnBlurRef = React.useRef(false)
  const hasUserStartedScrollRef = React.useRef(false)
  const hasLoadedImagesOnceRef = React.useRef(false)
  const prefetchTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )

  useFocusEffect(
    useCallback(() => {
      const isFirstLoad = !hasLoadedImagesOnceRef.current

      // Cổng ảnh chỉ để giãn lượt giải mã ở LẦN VÀO ĐẦU. Lần sau quay lại thì
      // mở hết ngay — vừa đúng ý đồ, vừa là lưới an toàn: nếu lần trước chuỗi
      // hẹn giờ bị cắt giữa chừng và kẹt ở 4 ảnh đầu, lần này tự chữa.
      setImagePhaseCount(isFirstLoad ? 0 : Number.MAX_SAFE_INTEGER)

      let imageTimer: ReturnType<typeof setTimeout> | null = null

      // Đánh dấu "đã vào một lần" CHỈ khi ảnh đã mở hết. Nếu đặt sớm hơn, một
      // lần chuyển tab đúng lúc sẽ khoá vĩnh viễn màn ở trạng thái 4 ảnh.
      const revealAll = () => {
        hasLoadedImagesOnceRef.current = true
        startTransition(() => setImagePhaseCount(Number.MAX_SAFE_INTEGER))
      }

      const task = InteractionManager.runAfterInteractions(() => {
        if (!isFirstLoad) return
        // Defer the image reveal, then stagger it across two frames to avoid a
        // single-commit native decode/texture storm on first entry.
        imageTimer = setTimeout(() => {
          startTransition(() =>
            setImagePhaseCount(MENU_IMAGE_HIGH_PRIORITY_COUNT),
          )
          requestAnimationFrame(revealAll)
        }, MENU_ENTRY_IMAGE_DELAY_MS)
      })

      // Lưới an toàn: `runAfterInteractions` không chạy chừng nào còn một
      // interaction handle chưa được trả, và `requestAnimationFrame` không chạy
      // khi app xuống nền. Không để ảnh trắng vĩnh viễn vì hai chuyện đó.
      const fallbackTimer = setTimeout(revealAll, MENU_IMAGE_REVEAL_MAX_WAIT_MS)

      return () => {
        task.cancel()
        if (imageTimer) clearTimeout(imageTimer)
        clearTimeout(fallbackTimer)
      }
    }, []),
  )

  useEffect(() => {
    const subscription = AppState.addEventListener('memoryWarning', () => {
      shouldClearMemoryCacheOnBlurRef.current = true
    })
    return () => {
      subscription.remove()
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (!shouldClearMemoryCacheOnBlurRef.current) return
        shouldClearMemoryCacheOnBlurRef.current = false
        queueMicrotask(() => Image.clearMemoryCache())
        hasUserStartedScrollRef.current = false
      }
    }, []),
  )

  const hasUser = isAuthenticated && !!userSlug

  // Chưa có menu trong cache thì gọi ngay khi vào màn; có rồi thì chỉ hoãn
  // lần làm mới qua chuyển màn (useEntryFetchGate). Chỉ đọc lúc mount.
  const queryClient = useQueryClient()
  const [hasCachedMenu] = useState(() =>
    queryClient
      .getQueriesData({
        queryKey: [hasUser ? 'specific-menu' : 'public-specific-menu'],
      })
      .some(([, d]) => d !== undefined),
  )
  const allowFetch = useEntryFetchGate(hasCachedMenu, [
    hasUser ? 'specific-menu' : 'public-specific-menu',
  ])
  const hasBranch = !!menuFilter.branch || !!branchSlug

  // ── Catalog chips ──
  const {
    data: catalogRes,
    isLoading: catalogLoading,
    isError: catalogIsError,
    isFetching: catalogFetching,
    refetch: refetchCatalog,
  } = useCatalog({
    enabled: hasBranch,
  })
  const catalogList = useMemo<CatalogChipData[]>(
    () =>
      catalogRes?.result?.map((c) => ({ slug: c.slug, name: c.name })) ?? [],
    [catalogRes],
  )
  const handleCatalogSelect = useCallback(
    (slug: string | undefined) => {
      setMenuFilter((prev) => ({
        ...prev,
        catalog: slug,
        isNewProduct: undefined,
        isTopSell: undefined,
      }))
    },
    [setMenuFilter],
  )

  const handleSpecialFilterSelect = useCallback(
    (key: 'isNewProduct' | 'isTopSell') => {
      setMenuFilter((prev) => {
        const active = !!prev[key]
        return {
          ...prev,
          catalog: undefined,
          isNewProduct: undefined,
          isTopSell: undefined,
          [key]: active ? undefined : true,
        }
      })
    },
    [setMenuFilter],
  )

  const [openBranchSheet, setOpenBranchSheet] = useState(false)
  const handleOpenBranchSheet = useCallback(() => setOpenBranchSheet(true), [])
  const handleBranchSheetConsumed = useCallback(
    () => setOpenBranchSheet(false),
    [],
  )

  const [priceSheetVisible, setPriceSheetVisible] = useState(false)
  const handleOpenPriceSheet = useCallback(() => setPriceSheetVisible(true), [])
  const handleClosePriceSheet = useCallback(
    () => setPriceSheetVisible(false),
    [],
  )
  const handlePriceSelect = useCallback(
    (min: number, max: number) => {
      setMenuFilter((prev) => ({
        ...prev,
        minPrice: min,
        maxPrice: max,
      }))
    },
    [setMenuFilter],
  )

  const menuBranch = menuFilter.branch
  const menuCatalog = menuFilter.catalog
  const menuMinPrice = menuFilter.minPrice
  const menuMaxPrice = menuFilter.maxPrice
  const menuIsNewProduct = menuFilter.isNewProduct
  const menuIsTopSell = menuFilter.isTopSell
  // Dựng qua lib/menu-queries — cùng chỗ với việc tải trước từ Home, để dữ
  // liệu tải trước nằm đúng khoá màn này đọc.
  const request = useMemo<ISpecificMenuRequest>(
    () => menuRequestForFilter(menuFilter, branchSlug),
    [menuFilter, branchSlug],
  )

  // Special filters (isNewProduct/isTopSell) don't combine with per-catalog
  // fetches — they take the single-query fallback path.
  const useSpecialPath = !!(menuIsNewProduct || menuIsTopSell)
  const catalogSlugs = useMemo(
    () => catalogList.map((c) => c.slug),
    [catalogList],
  )
  const displaySlugs = useMemo(
    () => (menuCatalog ? [menuCatalog] : catalogSlugs),
    [menuCatalog, catalogSlugs],
  )
  // Search filters client-side across the full menu — load all catalogs at once.
  const catalogBatch = searchKeyword
    ? displaySlugs.length || 1
    : MENU_CATALOG_BATCH

  // Per-catalog progressive path (default / chip / price / search).
  const catalogPages = useCatalogMenuPages({
    catalogSlugs: displaySlugs,
    request,
    hasUser,
    enabled: hasBranch && allowFetch && !useSpecialPath && !isPackageSource,
    batch: catalogBatch,
  })

  // Single-query path for special filters.
  const {
    data: specialData,
    error: specialError,
    isFetching: specialFetching,
    refetch: refetchSpecial,
  } = useQuery({
    queryKey: [hasUser ? 'specific-menu' : 'public-specific-menu', request],
    queryFn: () => (hasUser ? getSpecificMenu : getPublicSpecificMenu)(request),
    enabled: hasBranch && allowFetch && useSpecialPath && !isPackageSource,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    refetchOnMount: false,
    meta: { skipGlobalErrorCodes: MENU_QUERY_SKIP_CODES },
  })
  const specialItems = useMemo(
    () => extractMenuItems(specialData?.result),
    [specialData],
  )

  // Không còn dùng được gói (khoá cờ, hết gói) ⇒ về "Tất cả".
  useEffect(() => {
    if (menuSource === 'package' && !packageEnabled) setMenuSource('all')
  }, [menuSource, packageEnabled, setMenuSource])

  // Nguồn gói: một truy vấn menu gói, khoá riêng với menu thường.
  const packageSlug = isPackageSource ? pkg?.slug : undefined
  const packageRequest = useMemo(
    () =>
      packageSlug
        ? menuRequestForFilter(menuFilter, branchSlug, packageSlug)
        : undefined,
    [menuFilter, branchSlug, packageSlug],
  )
  const {
    data: packageData,
    error: packageError,
    isFetching: packageFetching,
    refetch: refetchPackage,
  } = useQuery({
    queryKey: ['specific-menu', packageRequest],
    queryFn: () => getSpecificMenu(packageRequest ?? {}),
    enabled: hasBranch && allowFetch && !!packageRequest,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    refetchOnMount: false,
    meta: { skipGlobalErrorCodes: PACKAGE_MENU_SKIP_CODES },
  })
  const packageItems = useMemo(
    () => extractMenuItems(packageData?.result),
    [packageData],
  )

  // Gói hết hạn / hết ly / không còn ⇒ về "Tất cả", báo theo mã, tải lại gói.
  useEffect(() => {
    if (!isPackageSource) return
    const code = packageMenuGoneCode(packageError)
    if (code == null) return
    setMenuSource('all')
    showErrorToast(code)
    void queryClient.invalidateQueries({
      queryKey: [QUERYKEY.servicePackages],
    })
  }, [isPackageSource, packageError, setMenuSource, queryClient])

  const { refetchAll: refetchCatalogs } = catalogPages
  const sourceItems = isPackageSource
    ? packageItems
    : useSpecialPath
      ? specialItems
      : catalogPages.menuItems
  // Treat "fetch allowed but catalog list not yet loaded" as loading, so a cold
  // start shows the loading state instead of a brief "catalog empty" flash.
  const isFetching = isPackageSource
    ? packageFetching
    : useSpecialPath
      ? specialFetching
      : catalogPages.isLoading ||
        (hasBranch && catalogList.length === 0 && catalogLoading)

  // Lỗi tải thật (mạng / máy chủ). Danh sách danh mục lỗi mà chưa có dữ liệu
  // thì không có gì để tải món — cũng tính là lỗi.
  const isMenuError = isPackageSource
    ? isMenuLoadError(packageError)
    : useSpecialPath
      ? isMenuLoadError(specialError)
      : catalogPages.isError || (catalogIsError && catalogList.length === 0)

  const [isRefreshing, setIsRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true)
    const done = isPackageSource
      ? refetchPackage()
      : useSpecialPath
        ? refetchSpecial()
        : refetchCatalogs()
    Promise.resolve(done).finally(() => setIsRefreshing(false))
  }, [
    isPackageSource,
    useSpecialPath,
    refetchPackage,
    refetchSpecial,
    refetchCatalogs,
  ])

  const handleRetry = useCallback(() => {
    if (catalogIsError) refetchCatalog()
    handleRefresh()
  }, [catalogIsError, refetchCatalog, handleRefresh])

  const refreshControlEl = useMemo(
    () => (
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
        tintColor={primaryColor}
        colors={[primaryColor]}
      />
    ),
    [isRefreshing, handleRefresh, primaryColor],
  )

  const itemsRaw = useMemo<MenuDisplayItem[]>(() => {
    const raw = sourceItems
    return raw.map(toMenuDisplayItem)
  }, [sourceItems])

  // Keep O(1) lookup map and raw ref in sync with latest items
  useEffect(() => {
    const m = new Map<string, MenuDisplayItem>()
    for (const item of itemsRaw) m.set(item.id, item)
    itemsMapRef.current = m
  }, [itemsRaw])

  // Client-side filter — no API round-trip, instant UI response.
  const filteredItems = useMemo(() => {
    if (!searchKeyword || isPackageSource) return itemsRaw
    return itemsRaw.filter((item) =>
      item.name.toLowerCase().includes(searchKeyword),
    )
  }, [itemsRaw, searchKeyword, isPackageSource])

  // "Tất cả" (không lọc danh mục, không tìm): món theo nhóm, tiêu đề nhóm dính
  // trên đầu khi cuộn. Đang lọc / tìm: danh sách phẳng.
  const { rows: flatItems, stickyHeaderIndices } = useMemo(
    () =>
      buildMenuSections(
        filteredItems,
        catalogList,
        !isPackageSource && !menuCatalog && !searchKeyword,
      ),
    [filteredItems, catalogList, menuCatalog, searchKeyword, isPackageSource],
  )

  // Chỉ số ô đang hiện của FlashList đếm cả dòng tiêu đề danh mục, nên tải
  // trước phải đi trên chính mảng dòng này (không phải mảng chỉ có món).
  const flatItemsRef = React.useRef<FlatItem[]>(flatItems)
  useEffect(() => {
    flatItemsRef.current = flatItems
  }, [flatItems])

  // Dữ liệu vừa về: xếp sẵn thumbnail cho các món đầu (mức thấp, nhường ô
  // đang hiện). Ảnh đã có cache hoặc đang xử lý thì hàng đợi tự bỏ qua.
  const initialPrefetchDoneRef = React.useRef(false)
  useEffect(() => {
    if (flatItems.length === 0 || initialPrefetchDoneRef.current) return
    initialPrefetchDoneRef.current = true
    prefetchThumbnails(
      getAheadImageUrls(flatItems, -1, THUMBNAIL_AHEAD_MAX),
      IMAGE_PRESET.THUMB,
    )
  }, [flatItems])

  const onViewableItemsChanged = useCallback(
    (info: { viewableItems: Array<{ index: number | null }> }) => {
      if (!ENABLE_SCROLL_PREFETCH) return

      if (prefetchTimeoutRef.current) {
        clearTimeout(prefetchTimeoutRef.current)
      }

      prefetchTimeoutRef.current = setTimeout(() => {
        const visibleIndexes = info.viewableItems
          .map((entry) => entry.index)
          .filter((index): index is number => index != null && index >= 0)

        if (visibleIndexes.length === 0) {
          prefetchTimeoutRef.current = null
          return
        }

        prefetchThumbnails(
          getAheadImageUrls(
            flatItemsRef.current,
            Math.max(...visibleIndexes),
            THUMBNAIL_AHEAD_MAX,
          ),
          IMAGE_PRESET.THUMB,
        )
        prefetchTimeoutRef.current = null
      }, MENU_IMAGE_PREFETCH_DEBOUNCE_MS)
    },
    [],
  )

  useEffect(
    () => () => {
      if (prefetchTimeoutRef.current) {
        clearTimeout(prefetchTimeoutRef.current)
      }
    },
    [],
  )

  // Stable handlers: read from ref, no itemsRaw dep → renderItem reference
  // never changes on background refetch → FlashList skips full re-render.
  const handleOpenDetail = useCallback(
    (itemId: string) => {
      const selectedItem = itemsMapRef.current.get(itemId)
      if (!selectedItem) return

      // Hand hero image URLs via in-memory store instead of stringifying
      // through route params — computed lazily here (only the tapped item),
      // not eagerly for every list row.
      const heroImageUrls = selectedItem.heroImagePaths
        .map((p) => getProductImageUrl(p, { maxWidth: IMAGE_PRESET.HERO }))
        .filter((u): u is string => !!u)
      useTransientNavStore.getState().setHeroImageUrls(heroImageUrls)

      router.push({
        pathname: '/product/[id]',
        params: {
          id: selectedItem.id,
          name: selectedItem.name,
          basePrice: String(selectedItem.rawPrice),
          promotionValue: String(selectedItem.promotionValue),
          imageUrl: selectedItem.imageUrl ?? '',
          ...(useMenuSourceStore.getState().source === 'package'
            ? { pkg: '1' }
            : {}),
        },
      })
    },
    [router],
  )

  const handleAddToCart = useCallback(
    (itemId: string) => {
      const displayItem = itemsMapRef.current.get(itemId)
      // Nút + của món hết hàng đã tắt; chặn thêm ở đây cho chắc.
      if (!displayItem?.hasStock) return

      if (!useUserStore.getState().userInfo?.slug) {
        useLoginSheetStore.getState().open()
        return
      }

      // Read store state at call time — no hook deps, no re-render cascade
      const store = useOrderFlowStore.getState()
      if (!store.isHydrated) return
      if (store.currentStep !== OrderFlowStep.ORDERING) {
        store.setCurrentStep(OrderFlowStep.ORDERING)
      }
      if (!store.orderingData) {
        store.initializeOrdering()
      }
      const userSlug = useUserStore.getState().userInfo?.slug
      if (userSlug && !store.orderingData?.owner?.trim()) {
        store.initializeOrdering()
      }

      const mi = displayItem.menuItem
      const isPackage = useMenuSourceStore.getState().source === 'package'
      let orderItem: IOrderItem
      if (isPackage) {
        // Nguồn "Gói": size theo gói thay cho size rẻ nhất của menu.
        const built = pkg ? buildPackageOrderItem(mi, pkg) : null
        if (!built) return
        orderItem = built
      } else {
        const variants = mi.product?.variants ?? []
        const cheapestVariant = displayItem.cheapestVariant

        if (!cheapestVariant) return

        orderItem = {
          id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
          slug: mi.product?.slug || '',
          image: mi.product?.image || '',
          name: mi.product?.name || '',
          quantity: 1,
          size: cheapestVariant.size?.name || '',
          allVariants: variants,
          variant: cheapestVariant,
          originalPrice: cheapestVariant.price,
          productSlug: mi.product?.slug || '',
          description: mi.product?.description || '',
          isLimit: mi.product?.isLimit || false,
          isGift: mi.product?.isGift || false,
          promotion: mi.promotion ? mi.promotion : null,
          promotionValue: mi.promotion ? mi.promotion.value : 0,
          note: '',
        }
      }

      addWithCartKind({
        kind: isPackage ? 'package' : 'regular',
        packageSlug: pkg?.slug,
        remainingToday: pkg?.remainingToday,
        quantity: orderItem.quantity,
        add: () => {
          useOrderFlowStore.getState().addOrderingItem(orderItem)
          // Nút + thêm size rẻ nhất — báo rõ size để khách không bất ngờ ở giỏ.
          showToast(
            orderItem.size
              ? t('menu.addedToCartWithSize', {
                  name: displayItem.name,
                  size: orderItem.size,
                })
              : t('menu.addedToCart', { name: displayItem.name }),
          )
        },
      })
    },
    [t, pkg],
  )

  // Nền xám, mỗi món một thẻ trắng. Tiêu đề nhóm dính dùng nền xám đặc để che
  // món cuộn qua.
  const listBg = isDark ? colors.background.dark : colors.background.light

  const isMenuLoading = !allowFetch || isFetching
  const emptyState = getMenuListEmptyState({
    isLoading: isMenuLoading,
    isError: isMenuError,
    isRetrying: isRefreshing || catalogFetching,
  })
  const listEmptyComponent = useMemo(() => {
    // Đang tải: khung dòng món thay cho chữ chờ — dữ liệu về là thay đúng chỗ,
    // không nhảy bố cục.
    if (emptyState === 'loading') return <MenuItemRowSkeleton isDark={isDark} />
    if (emptyState === 'error') {
      return (
        <View style={styles.catalogEmptyBox}>
          <CloudOff
            size={40}
            color={isDark ? colors.gray[500] : colors.gray[400]}
            strokeWidth={1.5}
          />
          <Text
            style={[
              styles.catalogEmptyText,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {t('menu.loadError')}
          </Text>
          <Pressable
            onPress={handleRetry}
            accessibilityRole="button"
            style={[
              styles.selectBranchBtn,
              styles.retryBtn,
              { backgroundColor: primaryColor },
            ]}
          >
            <Text style={styles.selectBranchBtnText}>{t('menu.retry')}</Text>
          </Pressable>
        </View>
      )
    }
    if (!searchKeyword) {
      return (
        <View style={styles.catalogEmptyBox}>
          <Image
            source={Images.Brand.LogoIcon}
            contentFit="contain"
            style={styles.catalogEmptyLogo}
          />
          <Text
            style={[
              styles.catalogEmptyText,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {t('menu.catalogEmpty')}
          </Text>
        </View>
      )
    }
    return (
      <View
        style={[
          styles.emptyBox,
          {
            backgroundColor: isDark ? colors.card.dark : colors.gray[100],
          },
        ]}
      >
        <Text style={styles.emptyText}>
          {searchKeyword
            ? t('menu.searchNotFound', { keyword: searchText })
            : t('menu.noMenuData')}
        </Text>
      </View>
    )
  }, [
    emptyState,
    searchKeyword,
    searchText,
    isDark,
    primaryColor,
    handleRetry,
    t,
  ])

  const renderItem = useCallback(
    ({ item, target }: { item: FlatItem; target?: RenderTarget }) => {
      if (item._kind === 'header') {
        // Lướt tới đầu danh sách thì FlashList vẽ lại ô này ở lớp tiêu đề dính
        // (target 'StickyHeader') — khi đó thành thanh tiêu đề.
        return (
          <StickySectionHeader
            title={capitalizeFirst(item.name)}
            subtitle={t('menu.catalogItemCount', { count: item.count })}
            stuck={target === 'StickyHeader'}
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
          packageLabel={isPackageSource}
          onDetail={handleOpenDetail}
          onAddToCart={handleAddToCart}
        />
      )
    },
    [
      handleOpenDetail,
      handleAddToCart,
      primaryColor,
      isDark,
      t,
      isPackageSource,
    ],
  )

  const handleScrollBeginDrag = useCallback(() => {
    hasUserStartedScrollRef.current = true
  }, [])

  // Reset scroll to top whenever the effective filter changes, so switching
  // catalog / special filter / price / search shows the new list from the top
  // instead of retaining the previous scroll offset (which reads as an empty
  // or wrong list until the user scrolls back up).
  const flashListRef = useRef<FlashListRef<FlatItem>>(null)
  useEffect(() => {
    flashListRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [
    menuCatalog,
    menuIsNewProduct,
    menuIsTopSell,
    searchKeyword,
    menuMinPrice,
    menuMaxPrice,
    menuBranch,
    isPackageSource,
  ])

  return (
    <TabScreenLayout>
      {/* Header + filter — static, solid bg */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: isDark ? colors.card.dark : '#ffffff',
            borderBottomColor: isDark
              ? colors.border.dark
              : colors.border.light,
            paddingTop: STATIC_TOP_INSET + 12,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <Image
            source={Images.Brand.Logo}
            contentFit="contain"
            style={styles.logo}
          />
          <View style={styles.headerRight}>
            <NotificationBell
              color={
                isDark
                  ? colors.mutedForeground.dark
                  : colors.mutedForeground.light
              }
            />
            <SelectBranchDropdown
              autoOpen={allowFetch && !hasBranch}
              forceOpen={openBranchSheet}
              onForceOpenConsumed={handleBranchSheetConsumed}
            />
          </View>
        </View>
        {hasBranch && <MenuSourceTabs />}
        {hasBranch && !isPackageSource && (
          <MenuFilterBar
            searchText={searchText}
            onSearchChange={handleSearchChange}
            onSearchClear={handleSearchClear}
            catalogs={catalogList}
            selectedCatalog={menuCatalog}
            onCatalogSelect={handleCatalogSelect}
            isNewProduct={menuIsNewProduct}
            isTopSell={menuIsTopSell}
            onSpecialFilterSelect={handleSpecialFilterSelect}
            currentMinPrice={menuMinPrice ?? 0}
            currentMaxPrice={menuMaxPrice ?? 300_000}
            primaryColor={primaryColor}
            isDark={isDark}
            onOpenPriceSheet={handleOpenPriceSheet}
            searchPlaceholder={t('menu.searchProduct')}
            allLabel={t('menu.all')}
            specialChipLabels={{
              isTopSell: t('menu.isTopSell'),
              isNewProduct: t('menu.isNewProduct'),
            }}
          />
        )}
        {hasBranch && <BranchHint onChange={handleOpenBranchSheet} />}
      </View>

      {!hasBranch ? (
        <View
          style={[
            styles.emptyBox,
            styles.emptyBranchBox,
            { backgroundColor: isDark ? colors.card.dark : colors.gray[100] },
          ]}
        >
          <MapPin size={32} color={colors.gray[400]} strokeWidth={1.5} />
          <Text
            style={[
              styles.emptyText,
              styles.emptyBranchTitle,
              { color: isDark ? colors.gray[200] : colors.gray[700] },
            ]}
          >
            {t('menu.selectBranchPrompt')}
          </Text>
          <Text
            style={[
              styles.emptyText,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {t('menu.selectBranchSubtitle')}
          </Text>
          <PressableWithFeedback
            onPress={handleOpenBranchSheet}
            style={[styles.selectBranchBtn, { backgroundColor: primaryColor }]}
            hapticStyle="light"
          >
            <Text style={styles.selectBranchBtnText}>
              {t('menu.selectBranchAction')}
            </Text>
          </PressableWithFeedback>
        </View>
      ) : (
        <MenuImagePhaseContext.Provider value={imagePhaseCount}>
          <FlashList
            ref={flashListRef}
            data={flatItems}
            renderItem={renderItem}
            keyExtractor={menuKeyExtractor}
            getItemType={menuGetItemType}
            stickyHeaderIndices={stickyHeaderIndices}
            ItemSeparatorComponent={MenuRowSeparator}
            maintainVisibleContentPosition={MENU_MAINTAIN_POSITION}
            drawDistance={700}
            keyboardDismissMode="on-drag"
            onEndReached={() => {
              if (
                !isPackageSource &&
                !useSpecialPath &&
                catalogPages.hasMore &&
                !catalogPages.isLoadingMore
              )
                catalogPages.loadMore()
            }}
            onEndReachedThreshold={0.6}
            refreshControl={refreshControlEl}
            onScrollBeginDrag={handleScrollBeginDrag}
            onViewableItemsChanged={
              ENABLE_SCROLL_PREFETCH ? onViewableItemsChanged : undefined
            }
            viewabilityConfig={menuViewabilityConfig}
            showsVerticalScrollIndicator={false}
            style={{ backgroundColor: listBg }}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: bottomPadding },
            ]}
            ListEmptyComponent={listEmptyComponent}
          />
        </MenuImagePhaseContext.Provider>
      )}

      <PriceFilterSheet
        key={priceSheetVisible ? 'open' : 'closed'}
        visible={priceSheetVisible}
        onClose={handleClosePriceSheet}
        currentMin={menuMinPrice ?? 0}
        currentMax={menuMaxPrice ?? 300_000}
        primaryColor={primaryColor}
        isDark={isDark}
        onSelect={handlePriceSelect}
        labels={{
          title: t('menu.priceRange'),
          reset: t('menu.reset'),
          from: t('menu.from'),
          to: t('menu.to'),
          quickSelect: t('menu.quickSelect'),
          apply: t('menu.apply'),
          allPrices: t('menu.allPrices'),
        }}
      />
    </TabScreenLayout>
  )
}

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  headerRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
  logo: {
    height: 32,
    width: 112,
  },
  listContent: {
    paddingTop: 8,
  },
  emptyBox: {
    margin: 16,
    borderRadius: 12,
    padding: 16,
  },
  emptyBranchBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 32,
  },
  emptyBranchTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  selectBranchBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBranchBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white.light,
  },
  retryBtn: {
    minHeight: 44,
  },
  emptyText: {
    fontSize: 14,
    color: colors.gray[500],
  },
  catalogEmptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 16,
  },
  catalogEmptyLogo: {
    width: 120,
    height: 120,
    opacity: 0.25,
  },
  catalogEmptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
})
