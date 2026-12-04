import { useQueryClient } from '@tanstack/react-query'
import { formatCurrencyNative } from 'cart-price-calc'
import { memo, useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'

import { colors, PHONE_NUMBER_REGEX } from '@/constants'
import { FOOTER_BOTTOM_EXTRA } from '@/constants/status-bar'
import { useUpdateOrderPayable } from '@/hooks'
import { useMountOnFirstOpen } from '@/hooks/use-mount-on-first-open'
import { tablesQueryOptions } from '@/hooks/use-table'
import { DeliveryAddressSheet } from '@/components/delivery'
import { useOrderFlowStore } from '@/stores'
import { useUpdatingOrderBranchSlug } from '@/stores/selectors'
import { useUpdateOrderSheetStore } from '@/stores/update-order-sheet.store'
import { OrderStatus, OrderTypeEnum } from '@/types'
import { showErrorToastMessage } from '@/utils'

import ConfirmUpdateOrderDialog from './confirm-update-order-dialog'
import { SimpleOrderTypeSheetInUpdateOrder } from './simple-order-type-sheet-in-update-order'
import { SimpleTableSheetInUpdateOrder } from './simple-table-sheet-in-update-order'
import { VoucherSheetInUpdateOrder } from './voucher-sheet-in-update-order'
import { GlassSurface } from '@/components/ui/glass-surface'
import { Text } from '@/components/ui/text'

interface UpdateOrderFooterProps {
  orderSlug: string
  isDark: boolean
  primaryColor: string
  insetBottom: number
}

/**
 * Thanh dưới màn sửa đơn — như giỏ: chỉ tổng tiền + Lưu thay đổi. Loại đơn,
 * bàn, giờ lấy, voucher nằm trong danh sách (UpdateOrderOptions); thanh này
 * giữ và hiển thị các sheet (mở qua useUpdateOrderSheetStore).
 */
export default memo(function UpdateOrderFooter({
  orderSlug,
  isDark,
  primaryColor,
  insetBottom,
}: UpdateOrderFooterProps) {
  const { t } = useTranslation('menu')
  // Một trạng thái "sheet đang mở" như giỏ — mỗi lúc một sheet; mở sheet mới
  // là sheet cũ đóng trong cùng một lần cập nhật
  const sheet = useUpdateOrderSheetStore((s) => s.sheet)
  const openSheet = useUpdateOrderSheetStore((s) => s.open)
  const closeSheet = useUpdateOrderSheetStore((s) => s.close)
  const orderTypeSheetVisible = sheet === 'orderType'
  const tableSheetVisible = sheet === 'table'
  const voucherSheetOpen = sheet === 'voucher'
  const deliverySheetVisible = sheet === 'delivery'
  const orderTypeMounted = useMountOnFirstOpen(orderTypeSheetVisible)
  const tableMounted = useMountOnFirstOpen(tableSheetVisible)
  const voucherMounted = useMountOnFirstOpen(voucherSheetOpen)
  const deliveryMounted = useMountOnFirstOpen(deliverySheetVisible)

  // Rời màn: không để sheet "đang mở" sót lại cho lần mở đơn sau
  useEffect(() => {
    return () => useUpdateOrderSheetStore.setState({ sheet: null })
  }, [])

  // Theo dõi từng trường — trước theo dõi cả bản nháp, gõ ghi chú đơn cũng
  // vẽ lại thanh dưới
  const orderType =
    (useOrderFlowStore((s) => s.updatingData?.updateDraft?.type) as
      | OrderTypeEnum
      | undefined) ?? OrderTypeEnum.AT_TABLE
  const selectedTableSlug =
    useOrderFlowStore((s) => s.updatingData?.updateDraft?.table) || null
  const voucher = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.voucher ?? null,
  )
  const draftItems = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.orderItems,
  )
  const orderItems = useMemo(() => draftItems ?? [], [draftItems])
  const draftDeliveryAddress = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.deliveryAddress ?? '',
  )
  const draftDeliveryPhone = useOrderFlowStore(
    (s) => s.updatingData?.updateDraft?.deliveryPhone ?? '',
  )
  const isPending = useOrderFlowStore(
    (s) => s.updatingData?.originalOrder?.status === OrderStatus.PENDING,
  )
  const removeDraftVoucher = useOrderFlowStore((s) => s.removeDraftVoucher)
  // Chưa đổi gì thì không cho lưu — trước bấm vẫn sang thanh toán kèm báo
  // "cập nhật thành công" dù không gửi lệnh nào
  const hasChanges = useOrderFlowStore(
    (s) => s.updatingData?.hasChanges ?? false,
  )

  // Theo chi nhánh của đơn — khách có thể đã đổi chi nhánh trong app sau khi đặt
  const branchSlug = useUpdatingOrderBranchSlug()

  // Đơn tại bàn: tải sẵn danh sách bàn như giỏ — sheet chọn bàn mở ra có ngay
  // thay vì vòng quay (sheet chỉ tự tải khi đã mở)
  const queryClient = useQueryClient()
  useEffect(() => {
    if (orderType !== OrderTypeEnum.AT_TABLE || !branchSlug) return
    void queryClient.prefetchQuery(tablesQueryOptions(branchSlug))
  }, [orderType, branchSlug, queryClient])

  // Totals
  const cartItemQuantity = useMemo(
    () => orderItems.reduce((acc, i) => acc + (i.quantity ?? 0), 0),
    [orderItems],
  )
  // Cùng chỗ tính với sheet xác nhận
  const {
    deliveryFee: effectiveDeliveryFee,
    voucherDiscount,
    totalBeforeVoucher,
    finalTotal,
  } = useUpdateOrderPayable()

  // Auto-remove voucher if maxItems exceeded
  const voucherSlug = voucher?.slug
  const voucherMaxItems = voucher?.maxItems ?? 0
  useEffect(() => {
    if (!voucherSlug || !voucherMaxItems) return
    if (cartItemQuantity > voucherMaxItems) {
      removeDraftVoucher()
      showErrorToastMessage('toast.voucherMaxItemsExceeded')
    }
  }, [voucherSlug, voucherMaxItems, cartItemQuantity, removeDraftVoucher])

  const confirmDisabled =
    !hasChanges ||
    orderItems.length === 0 ||
    (orderType === OrderTypeEnum.AT_TABLE && !selectedTableSlug) ||
    (orderType === OrderTypeEnum.DELIVERY &&
      (!draftDeliveryAddress ||
        !draftDeliveryPhone ||
        !/^[0-9]{10}$/.test(draftDeliveryPhone)))

  // Handlers — đóng có kiểm tra: sheet cũ báo đóng xong (onDismiss) sau khi
  // sheet mới đã mở không đóng nhầm sheet mới
  const closeOrderTypeSheet = useCallback(
    () => closeSheet('orderType'),
    [closeSheet],
  )
  const closeTableSheet = useCallback(() => closeSheet('table'), [closeSheet])
  const closeVoucherSheet = useCallback(
    () => closeSheet('voucher'),
    [closeSheet],
  )
  const openDeliverySheet = useCallback(
    () => openSheet('delivery'),
    [openSheet],
  )
  const closeDeliverySheet = useCallback(() => {
    closeSheet('delivery')
    const s = useOrderFlowStore.getState()
    const addr = s.updatingData?.updateDraft?.deliveryAddress ?? ''
    const phone = s.updatingData?.updateDraft?.deliveryPhone ?? ''
    if (addr && !PHONE_NUMBER_REGEX.test(phone)) {
      s.clearDraftDeliveryInfo()
    }
  }, [closeSheet])

  const ft = useMemo(
    () => ({
      containerBg: isDark ? colors.card.dark : colors.white.light,
      mutedColor: { color: isDark ? colors.gray[400] : colors.gray[500] },
      mutedColorAlt: { color: isDark ? colors.gray[500] : colors.gray[400] },
      primaryColorStyle: { color: primaryColor },
    }),
    [isDark, primaryColor],
  )

  return (
    <>
      <View
        style={[
          f.container,
          { paddingBottom: insetBottom + FOOTER_BOTTOM_EXTRA },
        ]}
      >
        <GlassSurface color={ft.containerBg} style={StyleSheet.absoluteFill} />
        {/* Tổng tiền + Lưu thay đổi */}
        <View style={f.bottomRow}>
          <View style={f.totalCol}>
            <Text style={[f.totalLabel, ft.mutedColor]}>
              {t('order.total')} ({cartItemQuantity})
            </Text>
            <View style={f.totalRow}>
              {voucherDiscount > 0 && (
                <Text style={[f.totalOriginal, ft.mutedColorAlt]}>
                  {formatCurrencyNative(totalBeforeVoucher)}
                </Text>
              )}
              <Text style={[f.totalValue, ft.primaryColorStyle]}>
                {formatCurrencyNative(finalTotal)}
              </Text>
              {orderType === OrderTypeEnum.DELIVERY &&
                effectiveDeliveryFee > 0 && (
                  <Text style={[f.deliveryFeeNote, ft.mutedColor]}>
                    (+{formatCurrencyNative(effectiveDeliveryFee)} ship)
                  </Text>
                )}
            </View>
          </View>
          {isPending && (
            <ConfirmUpdateOrderDialog
              orderSlug={orderSlug}
              disabled={confirmDisabled}
            />
          )}
        </View>
      </View>
      {/* Mỗi sheet chỉ dựng khi mở lần đầu — dựng sẵn cả 4 (kèm query cấu
          hình giao hàng, danh sách voucher) là việc thừa lúc vào màn */}
      {orderTypeMounted && (
        <SimpleOrderTypeSheetInUpdateOrder
          visible={orderTypeSheetVisible}
          onClose={closeOrderTypeSheet}
          onDeliverySelected={openDeliverySheet}
          isDark={isDark}
          primaryColor={primaryColor}
        />
      )}
      {tableMounted && (
        <SimpleTableSheetInUpdateOrder
          visible={tableSheetVisible}
          onClose={closeTableSheet}
          isDark={isDark}
          primaryColor={primaryColor}
        />
      )}
      {voucherMounted && (
        <VoucherSheetInUpdateOrder
          visible={voucherSheetOpen}
          onClose={closeVoucherSheet}
          isDark={isDark}
          primaryColor={primaryColor}
        />
      )}
      {deliveryMounted && (
        <DeliveryAddressSheet
          visible={deliverySheetVisible}
          onClose={closeDeliverySheet}
          mode="update-order"
          branchSlug={branchSlug ?? ''}
          isDark={isDark}
          primaryColor={primaryColor}
        />
      )}
    </>
  )
})

const f = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  totalCol: { flex: 1 },
  totalLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 1,
  },
  totalOriginal: {
    fontSize: 14,
    textDecorationLine: 'line-through',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  deliveryFeeNote: {
    fontSize: 10,
    marginTop: 1,
  },
})
