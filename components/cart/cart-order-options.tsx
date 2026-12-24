/**
 * Tuỳ chọn đơn ở giỏ hàng — loại đơn, bàn, thông tin giao hàng, giờ lấy,
 * voucher. Nằm trong nội dung cuộn (dưới danh sách món), để thanh dưới cố định
 * chỉ còn tổng tiền + Đặt hàng và danh sách món có nhiều chỗ hơn.
 *
 * Sheet mở qua useCartSheetStore; CartFooter giữ và hiển thị các sheet.
 * Giao diện ở OrderOptionsCard — dùng chung với màn sửa đơn.
 */
import { useQueryClient } from '@tanstack/react-query'
import { memo, useCallback, useEffect, useMemo } from 'react'
import { usePackageCartOrderType } from '@/hooks/use-order-type-options'
import { tablesQueryOptions } from '@/hooks/use-table'
import { useBranchStore } from '@/stores'
import { useCartVoucher, useCartVoucherDiscount } from '@/stores/cart.store'
import { useCartSheetStore } from '@/stores/cart-sheet.store'
import { useOrderFlowCartFooterData } from '@/stores/selectors/order-flow.selectors'

import { OrderOptionsCard } from './order-options-card'
import { PickupTimeChips } from './pickup-time-chips'

export const CartOrderOptions = memo(function CartOrderOptions({
  isDark,
  primaryColor,
}: {
  isDark: boolean
  primaryColor: string
}) {
  const open = useCartSheetStore((s) => s.open)
  const voucher = useCartVoucher()
  const voucherDiscount = useCartVoucherDiscount()
  // Giỏ gói: chỉ tại bàn / mang đi (tự bỏ giao hàng), không voucher
  const isPackageCart = usePackageCartOrderType()
  const {
    type: orderType,
    tableName,
    deliveryAddress,
    deliveryPhone,
  } = useOrderFlowCartFooterData()

  // Chọn "Tại bàn" là tải trước danh sách bàn — sheet chọn bàn mở ra có ngay
  // thay vì vòng quay "Đang tải" (sheet chỉ tự tải khi đã mở).
  const queryClient = useQueryClient()
  const branchSlug = useBranchStore((s) => s.branch?.slug)
  useEffect(() => {
    if (orderType !== 'at-table' || !branchSlug) return
    void queryClient.prefetchQuery(tablesQueryOptions(branchSlug))
  }, [orderType, branchSlug, queryClient])

  const openOrderType = useCallback(() => open('orderType'), [open])
  const openTable = useCallback(() => open('table'), [open])
  const openDelivery = useCallback(() => open('delivery'), [open])
  const openVoucher = useCallback(() => open('voucher'), [open])

  // pickupTime truyền dạng element — giữ nguyên giữa các lần vẽ
  const pickupTime = useMemo(
    () => <PickupTimeChips isDark={isDark} primaryColor={primaryColor} />,
    [isDark, primaryColor],
  )

  return (
    <OrderOptionsCard
      isDark={isDark}
      primaryColor={primaryColor}
      orderType={orderType}
      tableName={tableName}
      deliveryAddress={deliveryAddress}
      deliveryPhone={deliveryPhone}
      voucherTitle={voucher?.title}
      voucherDiscount={voucherDiscount}
      pickupTime={pickupTime}
      onOpenOrderType={openOrderType}
      onOpenTable={openTable}
      onOpenDelivery={openDelivery}
      onOpenVoucher={openVoucher}
      showVoucher={!isPackageCart}
    />
  )
})
