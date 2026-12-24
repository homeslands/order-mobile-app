/**
 * Product Detail — parallax hero + size/quantity controls.
 * UI & logic ported from perf/product/[id].tsx, store bridged to order-flow.
 */
import { useFocusEffect, useIsFocused } from '@react-navigation/native'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AppState,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
  useColorScheme,
} from 'react-native'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'

import SliderRelatedProducts from '@/components/menu/slider-related-products'
import {
  ProductDetailHeaderAnimated,
  ProductDetailHeaderSimple,
} from '@/components/product/product-detail-header'
import {
  DeferredOptionsSection,
  ProductDetailOptionsSection,
} from '@/components/product/product-detail-options-section'
import { ProductHeroImage } from '@/components/product/product-hero-image'
import { ProductInfoCard } from '@/components/product/product-info-card'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  PRODUCT_FOOTER_BASE_HEIGHT,
  ProductPriceFooter,
} from '@/components/product/product-price-footer'
import { OrderFlowStep, colors } from '@/constants'
import { TAB_ROUTES } from '@/constants/navigation.config'
import { useSpecificMenuItem } from '@/hooks'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { addWithCartKind } from '@/lib/cart-kind-guard'
import {
  packageVariantSlugs,
  pickPackageVariant,
} from '@/utils/service-package-order'
import { useOrderFlowStore, useUserStore } from '@/stores'
import { useProductDetailSelectionStore } from '@/stores/product-detail-selection.store'
import { useTransientNavStore } from '@/stores/transient-nav.store'
import {
  useDetailResetForProduct,
  useDetailSetProductPromotion,
  useDetailSetSelection,
  useOrderFlowCartItemCount,
} from '@/stores/selectors'
import { IOrderItem } from '@/types'
import { showErrorToastMessage, showToast } from '@/utils'
import { hasMenuItemStock } from '@/utils/menu-stock'

/**
 * Isolates useIsFocused() so only this tiny component re-renders on
 * focus/blur — the heavy ProductDetailPage tree stays untouched.
 */
const FocusAwareHeader = React.memo(function FocusAwareHeader({
  isDark,
  fade,
  onBack,
  onCart,
}: {
  isDark: boolean
  fade: SharedValue<number>
  onBack: () => void
  onCart: () => void
}) {
  const isFocused = useIsFocused()
  const cartCount = useOrderFlowCartItemCount()

  if (isFocused) {
    return (
      <ProductDetailHeaderAnimated
        isDark={isDark}
        fade={fade}
        onBack={onBack}
        onCart={onCart}
        cartCount={cartCount}
      />
    )
  }

  return (
    <ProductDetailHeaderSimple
      isDark={isDark}
      onBack={onBack}
      onCart={onCart}
      cartCount={cartCount}
    />
  )
})

function ProductDetailContent() {
  const router = useRouter()
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const { bottom: bottomInset } = useSafeAreaInsets()
  const { t } = useTranslation('menu')
  const {
    id,
    name,
    basePrice,
    promotionValue,
    imageUrl,
    pkg: pkgParam,
  } = useLocalSearchParams<{
    id: string
    name?: string
    basePrice?: string
    promotionValue?: string
    imageUrl?: string
    /** '1' = mở từ nguồn "Gói" của Menu: món thêm vào giỏ gói. */
    pkg?: string
  }>()
  const isPackage = pkgParam === '1'
  const { pkg } = useServicePackageUse()

  const shouldClearMemoryCacheOnBlurRef = useRef(false)
  const scrollY = useSharedValue(0)
  const headerFade = useSharedValue(0)
  const headerFadeDistance = 150

  // Product detail store — actions only (no data subscriptions at root)
  const resetForProduct = useDetailResetForProduct()
  const setProductPromotion = useDetailSetProductPromotion()
  const setSelection = useDetailSetSelection()

  // Params-only product — used for API fetch key and initial display
  const productId = id ?? 'unknown'

  // Read once on mount from the transient nav store — set by the menu screen
  // immediately before router.push. Avoids stringifying a string[] into a
  // route param and re-parsing on the destination.
  const heroImageUrls = useMemo(
    () => useTransientNavStore.getState().heroImageUrls,
    [],
  )

  // Fetch full product data for variants
  const {
    data: menuItemRes,
    isError: isMenuItemError,
    refetch: refetchMenuItem,
  } = useSpecificMenuItem(productId)
  const menuItem = useMemo(() => menuItemRes?.result, [menuItemRes?.result])

  // Enriched product — prefers API data over route params
  const product = useMemo(() => {
    const basePriceRaw = Number.parseInt(basePrice ?? '', 10)
    const promotionRaw = Number.parseInt(promotionValue ?? '', 10)

    const apiName = menuItem?.product?.name
    const apiVariants = menuItem?.product?.variants ?? []
    const apiMinPrice =
      apiVariants.length > 0
        ? Math.min(...apiVariants.map((v) => v.price))
        : undefined
    const apiPromotion = menuItem?.promotion?.value

    return {
      id: productId,
      name: apiName || name || '',
      basePrice:
        apiMinPrice ??
        (Number.isFinite(basePriceRaw) ? Math.max(0, basePriceRaw) : 0),
      promotionValue:
        apiPromotion ??
        (Number.isFinite(promotionRaw) ? Math.max(0, promotionRaw) : 0),
    }
  }, [productId, name, basePrice, promotionValue, menuItem])
  const allVariants = useMemo(
    () => menuItem?.product?.variants ?? [],
    [menuItem],
  )
  // Mở từ nguồn Gói: chỉ các size gói bao phủ. Gói chưa tải xong ⇒ chưa có
  // size nào, để size ngoài gói không bao giờ được chọn dù chỉ một lần render.
  const variants = useMemo(() => {
    if (!isPackage) return allVariants
    if (!pkg || !menuItem) return []
    const allowed = packageVariantSlugs(pkg, menuItem.product.slug)
    return allowed === null
      ? allVariants
      : allVariants.filter((v) => allowed.includes(v.slug))
  }, [isPackage, pkg, menuItem, allVariants])
  // Giỏ thường giữ cách chọn cũ (giá bằng nhau ⇒ size sau); nguồn Gói chọn
  // như lúc thêm từ Menu (cart-kind-guard).
  const smallestVariant = useMemo(() => {
    if (variants.length === 0) return null
    if (isPackage) return pickPackageVariant(variants, null) ?? null
    return variants.reduce((p, c) => (p.price < c.price ? p : c))
  }, [isPackage, variants])
  const noPackageVariant = isPackage && !!menuItem && variants.length === 0
  const description = menuItem?.product?.description ?? ''
  // catalogSlug là derived value thuần túy — không cần state, dùng biến để tránh double render
  const catalogSlug = menuItem?.product?.catalog?.slug ?? ''
  const isLocked = menuItem?.isLocked ?? false
  const isLimit = menuItem?.product?.isLimit ?? false
  const currentStock = menuItem?.currentStock ?? 0
  const defaultStock = menuItem?.defaultStock ?? 0
  const hasStock = hasMenuItemStock({ isLocked, currentStock, isLimit })

  // Init store on product change
  useEffect(() => {
    resetForProduct(productId)
  }, [productId, resetForProduct])

  // Always sync promotion — including 0 to clear previous product's discount
  useEffect(() => {
    setProductPromotion(product.promotionValue)
  }, [product.promotionValue, setProductPromotion])

  // Initialize ordering flow — read via getState() to avoid re-render deps
  const initRequestedRef = useRef(false)
  useEffect(() => {
    if (initRequestedRef.current) return
    const id = setTimeout(() => {
      const store = useOrderFlowStore.getState()
      if (!store.isHydrated) return
      initRequestedRef.current = true
      if (store.currentStep !== OrderFlowStep.ORDERING) {
        store.setCurrentStep(OrderFlowStep.ORDERING)
      }
      if (!store.orderingData) {
        store.initializeOrdering()
        return
      }
      const userSlug = useUserStore.getState().userInfo?.slug
      if (userSlug && !store.orderingData?.owner?.trim()) {
        store.initializeOrdering()
      }
    }, 500)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    const subscription = AppState.addEventListener('memoryWarning', () => {
      shouldClearMemoryCacheOnBlurRef.current = true
    })
    return () => subscription.remove()
  }, [])

  const onScroll = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y
    scrollY.value = y
    headerFade.value = Math.max(0, Math.min(1, y / headerFadeDistance))
  })

  const headerStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      scrollY.value,
      [-120, 0],
      [1.1, 1],
      Extrapolation.CLAMP,
    )
    return { transform: [{ scale }] }
  })

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (!shouldClearMemoryCacheOnBlurRef.current) return
        shouldClearMemoryCacheOnBlurRef.current = false
        queueMicrotask(() => Image.clearMemoryCache())
      }
    }, []),
  )

  const [isRefreshing, setIsRefreshing] = useState(false)
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true)
    refetchMenuItem().finally(() => setIsRefreshing(false))
  }, [refetchMenuItem])

  const handleBack = useCallback(() => router.back(), [router])
  const handleCart = useCallback(() => {
    // dismissTo thay vì push: product/[id].tsx nằm ở root stack,
    // push('/(tabs)/…') ở root stack sẽ push thêm một bộ tab mới thay vì
    // đổi tab hiện có.
    router.dismissTo(TAB_ROUTES.CART)
  }, [router])

  const handleAddToCart = useCallback(() => {
    if (!useUserStore.getState().userInfo) {
      if (Platform.OS === 'android') showErrorToastMessage('toast.unloggedIn')
      router.push('/auth/login')
      return
    }

    // Read detail store at call time — zero subscriptions at root
    const detailState = useProductDetailSelectionStore.getState()
    const { selectedVariant: sv, quantity: qty, note: n } = detailState
    if (!sv) return
    if (!hasStock) return
    if (noPackageVariant) return
    if (isPackage && !pkg) return

    // Read order-flow store at call time
    const store = useOrderFlowStore.getState()
    if (!store.isHydrated) return
    if (store.currentStep !== OrderFlowStep.ORDERING) {
      store.setCurrentStep(OrderFlowStep.ORDERING)
    }
    // Không return sau khi khởi tạo: addOrderingItem tự lo giỏ chưa khởi tạo,
    // nên lần bấm đầu vẫn thêm được món (giống màn Menu).
    if (!store.orderingData) {
      store.initializeOrdering()
    }
    const userSlug = useUserStore.getState().userInfo?.slug
    if (userSlug && !store.orderingData?.owner?.trim()) {
      store.initializeOrdering()
    }

    const orderItem: IOrderItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
      slug: menuItem?.product?.slug || product.id,
      image: menuItem?.product?.image || '',
      name: menuItem?.product?.name || product.name,
      quantity: qty,
      size: sv.size?.name || '',
      allVariants: variants,
      variant: sv,
      originalPrice: sv.price,
      productSlug: menuItem?.product?.slug || product.id,
      description: menuItem?.product?.description || '',
      isLimit: menuItem?.product?.isLimit || false,
      isGift: menuItem?.product?.isGift || false,
      promotion: menuItem?.promotion ? menuItem.promotion : null,
      promotionValue: menuItem?.promotion ? menuItem.promotion.value : 0,
      note: n.trim(),
    }

    addWithCartKind({
      kind: isPackage ? 'package' : 'regular',
      packageSlug: pkg?.slug,
      remainingToday: pkg?.remainingToday,
      quantity: qty,
      add: () => {
        try {
          useOrderFlowStore.getState().addOrderingItem(orderItem)
          showToast(t('menu.addedToCart', { name: product.name }))
          detailState.setNote('')
          if (smallestVariant) {
            setSelection({
              variant: smallestVariant,
              size: smallestVariant.size?.name || '',
              price: smallestVariant.price,
              quantity: 1,
            })
          }
        } catch {
          // Silent fail
        }
      },
    })
  }, [
    menuItem,
    product,
    variants,
    smallestVariant,
    hasStock,
    noPackageVariant,
    setSelection,
    t,
    router,
    isPackage,
    pkg,
  ])

  const handleRetryLoad = useCallback(() => {
    refetchMenuItem()
  }, [refetchMenuItem])

  const rootStyle = useMemo(
    () => [
      detailStyles.root,
      { backgroundColor: isDark ? '#000000' : '#ffffff' },
    ],
    [isDark],
  )

  // Footer là absolute + cao động theo safe-area, nên chừa chỗ theo insets thay
  // vì số cố định — máy có safe-area lớn thì footer cao hơn và related bị dính.
  const scrollContentStyle = useMemo(
    () => [
      detailStyles.scrollContent,
      { paddingBottom: bottomInset + PRODUCT_FOOTER_BASE_HEIGHT + 24 },
    ],
    [bottomInset],
  )

  const fallbackStyle = useMemo(
    () => ({
      height: 120,
      borderRadius: 12,
      backgroundColor: isDark ? colors.card.dark : '#f3f4f6',
    }),
    [isDark],
  )

  return (
    <View style={rootStyle}>
      <Stack.Screen
        options={{
          statusBarStyle: 'light',
          contentStyle: {
            backgroundColor: isDark ? colors.background.dark : colors.gray[200],
          },
        }}
      />

      {/* Layer 1: Scrollable content — hero starts at y=0 (behind status bar) */}
      <Animated.ScrollView
        style={detailStyles.scrollView}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        // Ô ghi chú cho quán: cuộn lên trên bàn phím, chạm chip không tắt phím.
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={scrollContentStyle}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={primaryColor}
            colors={[primaryColor]}
          />
        }
      >
        <ProductHeroImage
          imageUrl={imageUrl ?? null}
          imageUrls={heroImageUrls}
          style={headerStyle}
        />

        <View style={detailStyles.bodySection}>
          <ProductInfoCard
            name={product.name}
            basePrice={product.basePrice}
            promotionValue={product.promotionValue}
            priceLabel={isPackage ? t('menu.inPackage') : undefined}
            description={description}
            isTopSell={menuItem?.product?.isTopSell ?? false}
            isNew={menuItem?.product?.isNew ?? false}
            topSellLabel={t('menu.isTopSell')}
            newLabel={t('menu.isNewProduct')}
          />

          <DeferredOptionsSection fallback={<View style={fallbackStyle} />}>
            <ProductDetailOptionsSection
              productSlug={product.id}
              variants={variants}
              isLimit={isLimit}
              currentStock={currentStock}
              defaultStock={defaultStock}
              sizeLabel={t('menu.selectSize')}
              stockLabel={t('menu.stock')}
              noteTitle={t('menu.noteForStore')}
              notePlaceholder={t('menu.notePlaceholder')}
            />
          </DeferredOptionsSection>
        </View>

        {/* Related products — outside bodySection for edge-to-edge scroll */}
        {catalogSlug ? (
          <View style={detailStyles.relatedSection}>
            <SliderRelatedProducts
              currentProduct={product.id}
              catalog={catalogSlug}
            />
          </View>
        ) : null}
      </Animated.ScrollView>

      {/* Layer 2: Header overlay */}
      <FocusAwareHeader
        isDark={isDark}
        fade={headerFade}
        onBack={handleBack}
        onCart={handleCart}
      />

      {/* Layer 3: Price footer — absolute bottom */}
      <ProductPriceFooter
        addToCartLabel={t('menu.addToCart')}
        outOfStockLabel={t('menu.outOfStock')}
        retryLabel={t('menu.retry')}
        isLoaded={!!menuItem}
        isError={isMenuItemError}
        hasStock={hasStock && !noPackageVariant}
        priceLabel={isPackage ? t('menu.inPackage') : undefined}
        isLimit={isLimit}
        isLocked={isLocked}
        currentStock={currentStock}
        onAddToCart={handleAddToCart}
        onRetry={handleRetryLoad}
      />
    </View>
  )
}

export default function ProductDetailPage() {
  return (
    <>
      {/*
       * fullScreenGestureEnabled: false đặt ở đây thay vì useEffect để option
       * được apply TRƯỚC khi native gesture recognizer attach — tránh race condition
       * khi user vuốt back ngay trong ~16ms đầu trước khi useEffect chạy.
       * Menu stack kế thừa profileNativeStackScreenOptions (fullScreenGestureEnabled: true)
       * nên cần explicit override tại màn này.
       */}
      <Stack.Screen
        options={{
          fullScreenGestureEnabled: false,
          fullScreenGestureShadowEnabled: false,
        }}
      />
      <ProductDetailContent />
    </>
  )
}

const detailStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  // paddingBottom set động theo safe-area + chiều cao footer (xem scrollContentStyle)
  scrollContent: {},
  bodySection: {
    padding: 16,
    gap: 16,
  },
  relatedSection: {
    paddingLeft: 16,
  },
})
