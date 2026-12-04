/**
 * Tuỳ chọn đơn khi sửa đơn — cùng giao diện với giỏ (OrderOptionsCard), dữ
 * liệu từ bản nháp. Sheet mở qua useUpdateOrderSheetStore; thanh dưới giữ và
 * hiển thị các sheet.
 */
import { memo, useCallback, useMemo } from 'react'

import { OrderOptionsCard } from '@/components/cart/order-options-card'
import { useUpdateOrderPayable } from '@/hooks'
import { useOrderFlowStore } from '@/stores'
import { useUpdateOrderSheetStore } from '@/stores/update-order-sheet.store'

import { PickupTimeChipsInUpdateOrder } from './pickup-time-chips-in-update-order'

export const UpdateOrderOptions = memo(function UpdateOrderOptions({
  isDark,
  primaryColor,
}: {
  isDark: boolean
  primaryColor: string
}) {
  const open = useUpdateOrderSheetStore((s) => s.open)
  const orderType = useOrderFlowStore((s) => s.updatingData?.updateDraft?.type)
  const tableName = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.tableName,
  )
  const deliveryAddress = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.deliveryAddress,
  )
  const deliveryPhone = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.deliveryPhone,
  )
  const voucherTitle = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.voucher?.title,
  )
  const { voucherDiscount } = useUpdateOrderPayable()

  const openOrderType = useCallback(() => open('orderType'), [open])
  const openTable = useCallback(() => open('table'), [open])
  const openDelivery = useCallback(() => open('delivery'), [open])
  const openVoucher = useCallback(() => open('voucher'), [open])

  const pickupTime = useMemo(
    () => (
      <PickupTimeChipsInUpdateOrder
        isDark={isDark}
        primaryColor={primaryColor}
      />
    ),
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
      voucherTitle={voucherTitle}
      voucherDiscount={voucherDiscount}
      pickupTime={pickupTime}
      onOpenOrderType={openOrderType}
      onOpenTable={openTable}
      onOpenDelivery={openDelivery}
      onOpenVoucher={openVoucher}
    />
  )
})
