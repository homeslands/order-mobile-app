import { getSystemFeatureFlagsByGroup } from '@/api'
import {
  ORDER_FEATURE_FLAGS_STALE_MS,
  QUERYKEY,
  SystemLockFeatureGroup,
} from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { shouldAutoRemoveVoucher } from '@/components/sheet/voucher-validation'
import { useCartValidation } from '@/hooks/use-cart-validation'
import { useLayoutHeight } from '@/hooks/use-layout-height'
import { useMountOnFirstOpen } from '@/hooks/use-mount-on-first-open'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { useStalePackageCart } from '@/hooks/use-stale-package-cart'
import { scheduleTransitionTask } from '@/lib/navigation/transition-task-queue'
import {
  cartActions,
  useCartItems,
  useCartPackageSlug,
  useCartProductSlugs,
  useCartVoucher,
} from '@/stores/cart.store'
import { showToast } from '@/utils'
import { countCups } from '@/utils/service-package-order'
import { useQueryClient } from '@tanstack/react-query'
import { FlashList } from '@shopify/flash-list'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StyleSheet, useColorScheme, View } from 'react-native'

import { type CartDisplayItem, toDisplayItem } from './cart-display-item'
import { CartItemRow } from './cart-item-row'

import { CartEmpty } from './cart-empty'

import { CartFooter } from './cart-footer'
import { CartOrderNote } from './cart-order-note'
import { CartOrderOptions } from './cart-order-options'
import { CartSizeSheet } from './cart-size-sheet'

// ─── List helpers (module-level — 0 allocation per render) ───────────────────

const ItemSeparator = () => <View style={listStyles.separator} />
const getCartItemType = () => 'cartItem'

const listStyles = StyleSheet.create({
  root: { flex: 1 },
  separator: { height: 10 },
})

// ─── Main Content ────────────────────────────────────────────────────────────

export default function CartContent() {
  const { t } = useTranslation('menu')
  const { t: tToast } = useTranslation('toast')
  const isDark = useColorScheme() === 'dark'
  const primaryColor = usePrimaryColor()
  const rawItems = useCartItems()
  const items = useMemo(() => rawItems.map(toDisplayItem), [rawItems])
  const removeItem = cartActions.removeItem
  // Giỏ gói lưu từ trước mà gói không còn dùng được: dọn giỏ + báo lý do
  useStalePackageCart()
  // Giỏ gói: số ly còn thêm được hôm nay. Giỏ thường ⇒ undefined, các dòng
  // món vẽ như cũ.
  const isPackageCart = !!useCartPackageSlug()
  const { pkg } = useServicePackageUse()
  const packageCupsLeft = isPackageCart
    ? (pkg?.remainingToday ?? 0) - countCups(rawItems)
    : undefined
  // 3.3 — Auto-remove voucher when cart changes make it invalid
  const perfVoucher = useCartVoucher()
  const voucherProducts = perfVoucher?.voucherProducts
  const voucherProductSet = useMemo(
    () =>
      new Set<string>(
        voucherProducts
          ?.map((vp) => vp.product?.slug)
          .filter((s): s is string => !!s) ?? [],
      ),
    [voucherProducts],
  )
  // Stable ref via useShallow — only changes when products added/removed,
  // not on qty/note mutations (vs. inline rawItems.map which allocates per store update).
  const cartProductSlugs = useCartProductSlugs()
  // Stable primitive key — only changes when products are added/removed, not on qty/note changes
  const cartSlugKey = useMemo(
    () => cartProductSlugs.join(','),
    [cartProductSlugs],
  )
  const hasMountedRef = useRef(false)
  useEffect(() => {
    // Skip first render — avoid state update before mount completes
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    if (!perfVoucher) return
    const shouldRemove = shouldAutoRemoveVoucher(
      perfVoucher,
      voucherProductSet,
      cartProductSlugs,
      rawItems,
    )
    if (shouldRemove) {
      cartActions.setVoucher(null)
      showToast(tToast('toast.voucherAutoRemoved'))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfVoucher, voucherProductSet, cartSlugKey, tToast])

  // ── Cart validation against today's menu (auto, once per day) ──
  const { validate } = useCartValidation()
  const queryClient = useQueryClient()
  const didAutoValidateRef = useRef(false)
  useEffect(() => {
    if (didAutoValidateRef.current || rawItems.length === 0) return
    didAutoValidateRef.current = true
    // Kiểm giá tải cả menu và có thể ghi store: không chạy chen vào animation
    // chuyển màn. (Cổng validate(true) trước khi đặt hàng ở cart-footer vẫn
    // chạy và chờ kết quả như cũ.)
    scheduleTransitionTask(() => {
      void validate()
    })
    // Pre-warm feature flags cache so "Đặt hàng" opens sheet without delay
    queryClient.prefetchQuery({
      queryKey: [
        QUERYKEY.systemFeatureFlagsByGroup,
        SystemLockFeatureGroup.ORDER,
      ],
      queryFn: () => getSystemFeatureFlagsByGroup(SystemLockFeatureGroup.ORDER),
      staleTime: ORDER_FEATURE_FLAGS_STALE_MS,
    })
  }, [validate, queryClient, rawItems.length])

  const [sizeSheetItemId, setSizeSheetItemId] = useState<string | null>(null)
  const handleSizePress = useCallback(
    (cartKey: string) => setSizeSheetItemId(cartKey),
    [],
  )
  const handleSizeClose = useCallback(() => setSizeSheetItemId(null), [])
  // Sheet đổi size chỉ dựng khi mở lần đầu.
  const sizeSheetMounted = useMountOnFirstOpen(sizeSheetItemId != null)

  const handleDelete = useCallback(
    (cartKey?: string) => {
      if (cartKey) removeItem(cartKey)
    },
    [removeItem],
  )

  const renderItem = useCallback(
    ({ item }: { item: CartDisplayItem }) => (
      <CartItemRow
        item={item}
        primaryColor={primaryColor}
        isDark={isDark}
        onDelete={handleDelete}
        onSizePress={handleSizePress}
        packageCupsLeft={packageCupsLeft}
      />
    ),
    [primaryColor, isDark, handleDelete, handleSizePress, packageCupsLeft],
  )

  const keyExtractor = useCallback((item: CartDisplayItem) => item.cartKey, [])

  // Thanh dưới (absolute) cao khác nhau theo loại đơn/voucher/inset — chừa
  // đúng chiều cao đo được để không che ô ghi chú và món cuối.
  const [footerHeight, onFooterLayout] = useLayoutHeight()
  const listContentStyle = useMemo(
    () => ({
      paddingTop: STATIC_TOP_INSET + 60,
      paddingBottom: footerHeight + 16,
    }),
    [footerHeight],
  )

  // Dưới danh sách món: tuỳ chọn đơn (loại đơn / bàn / giờ lấy / voucher) rồi
  // ghi chú — thanh dưới cố định chỉ còn tổng tiền + Đặt hàng.
  // Truyền element, không phải hàm: FlashList v2 gọi createElement(hàm) —
  // hàm mới là component mới, cả phần này dựng lại (mất giờ lấy đã chọn, ô
  // ghi chú mất focus).
  const listFooter = useMemo(
    () => (
      <>
        <CartOrderOptions isDark={isDark} primaryColor={primaryColor} />
        <CartOrderNote isDark={isDark} primaryColor={primaryColor} />
      </>
    ),
    [isDark, primaryColor],
  )

  if (items.length === 0) {
    return (
      <CartEmpty
        isDark={isDark}
        browseLabel={t('menu.viewMenu')}
        emptyText={t('menu.emptyCart')}
        hintText={t('menu.emptyCartHint')}
      />
    )
  }

  return (
    <View style={listStyles.root}>
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        getItemType={getCartItemType}
        contentContainerStyle={listContentStyle}
        showsVerticalScrollIndicator={false}
        // Ô ghi chú đơn / ghi chú món cuối danh sách: chừa chỗ bàn phím và
        // cuộn tới ô đang nhập (iOS tự xử lý theo ô đang focus).
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        ItemSeparatorComponent={ItemSeparator}
        ListFooterComponent={listFooter}
      />
      <CartFooter
        primaryColor={primaryColor}
        isDark={isDark}
        onLayout={onFooterLayout}
      />
      {sizeSheetMounted && (
        <CartSizeSheet
          visible={!!sizeSheetItemId}
          itemId={sizeSheetItemId}
          onClose={handleSizeClose}
          isDark={isDark}
          primaryColor={primaryColor}
        />
      )}
    </View>
  )
}
