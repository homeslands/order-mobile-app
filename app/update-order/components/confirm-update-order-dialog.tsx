import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetFooter,
  type BottomSheetFooterProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import { useQueryClient } from '@tanstack/react-query'
import { formatCurrencyNative } from 'cart-price-calc'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  colors,
  ORDER_FEATURE_FLAGS_STALE_MS,
  QUERYKEY,
  ROUTE,
  SystemLockFeatureGroup,
} from '@/constants'
import {
  useAddNewOrderItem,
  useDeleteOrderItem,
  useUpdateNoteOrderItem,
  useUpdateOrderItem,
  useUpdateOrderType,
  useUpdateOrderPayable,
  useUpdateOrderTotals,
  useUpdateVoucherInOrder,
} from '@/hooks'
import { useMountOnFirstOpen } from '@/hooks/use-mount-on-first-open'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { navigateNative, scheduleTransitionTask } from '@/lib/navigation'
import { getOrderBySlug, getSystemFeatureFlagsByGroup } from '@/api'
import {
  buildSpecificMenuRequest,
  extractMenuItems,
  getPublicSpecificMenu,
  getSpecificMenu,
  type MenuEnvelope,
} from '@/api/menu'
import { useBranchStore, useOrderFlowStore, useUserStore } from '@/stores'
import { useUpdateOrderSubmitStore } from '@/stores/update-order-submit.store'
import { OrderTypeEnum } from '@/types'
import { IOrderItemsParam } from '@/types/voucher.type'
import { getLocalDateString } from '@/utils/date'
import {
  findUnavailableNewItems,
  isOrderTypeAvailable,
} from '@/utils/update-order-precheck'
import {
  capitalizeFirst,
  computeOrderApiDiff,
  isTempOrderItem,
  showErrorToastMessage,
  showToast,
} from '@/utils'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'

const SNAP_POINTS = ['65%']
/** Thanh nút: đệm trên 12 + nút 48 + đệm dưới 12 (chưa gồm vùng an toàn) */
const FOOTER_HEIGHT = 12 + 48 + 12

interface ConfirmUpdateOrderDialogProps {
  disabled?: boolean
  orderSlug: string
  onSuccess?: () => void
}

export default memo(function ConfirmUpdateOrderDialog({
  disabled,
  orderSlug,
  onSuccess,
}: ConfirmUpdateOrderDialogProps) {
  const { t } = useTranslation('menu')
  const { t: tToast } = useTranslation('toast')
  const { t: tCommon } = useTranslation('common')
  const [sheetVisible, setSheetVisible] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  // Khoá bằng ref: hai lần bấm trước khi state kịp render lại đều thấy
  // isSubmitting = false và cùng gửi → thêm trùng món.
  const submittingRef = useRef(false)
  const isMountedRef = useRef(true)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])
  const setSubmitting = useUpdateOrderSubmitStore((s) => s.setSubmitting)
  const initializeUpdating = useOrderFlowStore((s) => s.initializeUpdating)
  const sheetRef = useRef<BottomSheetModal>(null)
  const queryClient = useQueryClient()
  const isDark = useColorScheme() === 'dark'
  const { bottom: bottomInset } = useSafeAreaInsets()
  const primaryColor = isDark ? colors.primary.dark : colors.primary.light

  const clearUpdatingData = useOrderFlowStore((s) => s.clearUpdatingData)

  const { mutateAsync: updateOrderType } = useUpdateOrderType()
  const { mutateAsync: deleteOrderItem } = useDeleteOrderItem()
  const { mutateAsync: addNewOrderItem } = useAddNewOrderItem()
  const { mutateAsync: updateOrderItem } = useUpdateOrderItem()
  const { mutateAsync: updateNoteOrderItem } = useUpdateNoteOrderItem()
  const { mutateAsync: updateVoucherInOrder } = useUpdateVoucherInOrder()

  // Thân sheet (món, tiền, phí ship) chỉ dựng khi mở — nút "Lưu thay đổi"
  // luôn nằm ở thanh dưới, trước theo dõi cả tiền + query phí ship dù chưa mở
  const sheetMounted = useMountOnFirstOpen(sheetVisible)

  // Bấm "Lưu thay đổi": mở sheet ngay, kiểm chạy song song (như sheet xác
  // nhận đặt đơn) — món MỚI thêm còn bán hôm nay, loại đơn (nếu đổi) không bị
  // khoá. Nút Xác nhận trong sheet khoá tới khi kiểm xong. Không tải được
  // thực đơn / cờ thì bỏ qua — server vẫn kiểm lúc lưu.
  const hasUser = useUserStore((s) => !!s.userInfo)
  const storeBranch = useBranchStore((s) => s.branch?.slug)
  const removeDraftItem = useOrderFlowStore((s) => s.removeDraftItem)
  const openAndCheck = useCallback(async () => {
    setSheetVisible(true)
    const updating = useOrderFlowStore.getState().updatingData
    const draft = updating?.updateDraft
    const original = updating?.originalOrder
    if (!draft || !original) return

    const newItems = draft.orderItems.filter((i) => isTempOrderItem(i.slug))
    const typeChanged = draft.type !== original.type
    const orderBranch = original.branch as
      | string
      | { slug?: string }
      | undefined
    const branch =
      (typeof orderBranch === 'string' ? orderBranch : orderBranch?.slug) ||
      storeBranch
    const menuQuery = branch
      ? buildSpecificMenuRequest({ branch, date: getLocalDateString() })
      : null

    const [menuRes, flagsRes] = await Promise.all([
      newItems.length > 0 && menuQuery
        ? queryClient
            .fetchQuery({
              // Cùng khoá với kiểm giỏ — dùng chung cache thực đơn hôm nay
              queryKey: hasUser
                ? ['specific-menu', menuQuery]
                : ['public-specific-menu', menuQuery],
              queryFn: () =>
                (hasUser ? getSpecificMenu : getPublicSpecificMenu)(menuQuery),
              staleTime: 30_000,
              meta: { skipGlobalError: true },
            })
            .catch(() => null)
        : null,
      typeChanged
        ? queryClient
            .fetchQuery({
              queryKey: [
                QUERYKEY.systemFeatureFlagsByGroup,
                SystemLockFeatureGroup.ORDER,
              ],
              queryFn: () =>
                getSystemFeatureFlagsByGroup(SystemLockFeatureGroup.ORDER),
              staleTime: ORDER_FEATURE_FLAGS_STALE_MS,
            })
            .catch(() => null)
        : null,
    ])
    if (!isMountedRef.current) return

    // Món mới hết / ngừng bán hôm nay: bỏ khỏi bản nháp, đóng sheet để khách
    // xem lại trước khi lưu
    const envelope = menuRes?.result as MenuEnvelope | undefined
    if (envelope && (envelope.items || envelope.menuItems)) {
      const unavailable = findUnavailableNewItems(
        newItems,
        extractMenuItems(envelope),
      )
      if (unavailable.length > 0) {
        for (const item of unavailable) removeDraftItem(item.id)
        setSheetVisible(false)
        showErrorToastMessage(
          t('order.newItemsUnavailable', {
            names: unavailable.map((i) => i.name).join(', '),
          }),
        )
        return
      }
    }

    // Đổi sang loại đơn đang bị khoá
    if (
      flagsRes &&
      draft.type &&
      !isOrderTypeAvailable(draft.type, flagsRes.result ?? [])
    ) {
      setSheetVisible(false)
      showErrorToastMessage('toast.orderTypeUnavailable')
    }
  }, [queryClient, hasUser, storeBranch, removeDraftItem, t])
  const { run: runOpenAndCheck, isRunning: isChecking } =
    useSingleFlight(openAndCheck)

  // ── Submit ──────────────────────────────────────────────────────────────────

  const handleConfirm = useCallback(async () => {
    const updatingData = useOrderFlowStore.getState().updatingData
    const draft = updatingData?.updateDraft
    const originalOrder = updatingData?.originalOrder
    if (!draft || !originalOrder || !orderSlug) return
    // Bản nháp còn sót của đơn khác — không gửi nhầm sang đơn này
    if (originalOrder.slug !== orderSlug) return
    if (submittingRef.current) return
    submittingRef.current = true
    setIsSubmitting(true)
    setSubmitting(true)
    // Đã có lệnh nào vào server chưa — server không có lệnh lưu cả đơn một
    // lần, nên hỏng giữa chừng là phần đầu đã được lưu.
    let hasApplied = false
    try {
      const { toDelete, toAdd, toUpdateQty, toUpdateNote } =
        computeOrderApiDiff(originalOrder.orderItems, draft.orderItems)

      const metaChanged =
        originalOrder.type !== draft.type ||
        (originalOrder.table?.slug || null) !== (draft.table || null) ||
        (originalOrder.description ?? '') !== (draft.description ?? '') ||
        (originalOrder.timeLeftTakeOut ?? 0) !== (draft.timeLeftTakeOut ?? 0) ||
        (originalOrder.deliveryTo?.placeId || '') !==
          (draft.deliveryPlaceId || '') ||
        (originalOrder.deliveryPhone ?? '') !== (draft.deliveryPhone ?? '')

      if (metaChanged) {
        await updateOrderType({
          slug: orderSlug,
          params: {
            type: draft.type,
            table: draft.table || null,
            description: draft.description ?? '',
            timeLeftTakeOut: draft.timeLeftTakeOut ?? 0,
            deliveryTo: draft.deliveryPlaceId || undefined,
            deliveryPhone: draft.deliveryPhone ?? undefined,
          },
        })
        hasApplied = true
      }

      if (toDelete.length > 0) {
        hasApplied = true
        await Promise.all(toDelete.map((slug) => deleteOrderItem(slug)))
      }

      const newItemSlugMap = new Map<string, string>()
      if (toAdd.length > 0) {
        hasApplied = true
        const addResults = await Promise.all(
          toAdd.map((item) =>
            addNewOrderItem({
              quantity: item.quantity,
              variant: item.variant.slug,
              promotion: item.promotion?.slug ?? '',
              order: orderSlug,
            }),
          ),
        )
        toAdd.forEach((item, i) => {
          const serverSlug = addResults[i]?.result?.slug
          if (serverSlug) newItemSlugMap.set(item.slug, serverSlug)
        })
      }

      if (toUpdateQty.length > 0) {
        hasApplied = true
        const originalBySlug = new Map(
          originalOrder.orderItems.map((i) => [i.slug, i]),
        )
        await Promise.all(
          toUpdateQty.map((item) => {
            const orig = originalBySlug.get(item.slug)
            const action =
              (item.quantity ?? 1) > (orig?.quantity ?? 1)
                ? 'increment'
                : 'decrement'
            return updateOrderItem({
              slug: item.slug,
              data: {
                quantity: item.quantity,
                variant: item.variant.slug,
                promotion: item.promotion?.slug ?? '',
                action,
              },
            })
          }),
        )
      }

      const newItemsWithNote = toAdd.filter((i) => (i.note ?? '') !== '')
      const allNoteUpdates = [...toUpdateNote, ...newItemsWithNote]
      if (allNoteUpdates.length > 0) {
        hasApplied = true
        await Promise.all(
          allNoteUpdates.map((item) => {
            const realSlug = isTempOrderItem(item.slug)
              ? (newItemSlugMap.get(item.slug) ?? item.slug)
              : item.slug
            return updateNoteOrderItem({
              slug: realSlug,
              data: { note: item.note ?? '' },
            })
          }),
        )
      }

      const voucherChanged =
        (originalOrder.voucher?.slug ?? null) !== (draft.voucher?.slug ?? null)
      if (voucherChanged) {
        const orderItemsParam: IOrderItemsParam[] = draft.orderItems.map(
          (item) => ({
            quantity: item.quantity,
            variant: item.variant.slug,
            note: item.note ?? '',
            promotion: item.promotion?.slug ?? null,
            order: orderSlug,
          }),
        )
        hasApplied = true
        await updateVoucherInOrder({
          slug: orderSlug,
          voucher: draft.voucher?.slug ?? null,
          orderItems: orderItemsParam,
        })
      }

      // Khách đã rời màn trong lúc gửi thì không kéo họ sang thanh toán
      if (isMountedRef.current) {
        navigateNative.replace(
          `${ROUTE.CLIENT_PAYMENT.replace('[order]', orderSlug)}` as Parameters<
            typeof navigateNative.replace
          >[0],
        )
      }
      scheduleTransitionTask(() => {
        clearUpdatingData()
        queryClient.invalidateQueries({ queryKey: ['order', orderSlug] })
        queryClient.invalidateQueries({ queryKey: ['orders'] })
        showToast(tToast('toast.updateOrderSuccess'))
        sheetRef.current?.dismiss()
        onSuccess?.()
      })
    } catch {
      if (!hasApplied) {
        showErrorToastMessage(t('order.updateOrderFailed'))
      } else {
        // Hỏng giữa chừng: dựng lại bản nháp theo đơn trên server, để lần thử
        // sau không xoá lại món đã xoá (404) hay thêm trùng món đã thêm.
        const fresh = await queryClient
          .fetchQuery({
            queryKey: ['order', orderSlug],
            queryFn: () => getOrderBySlug(orderSlug),
            staleTime: 0,
          })
          .catch(() => null)
        queryClient.invalidateQueries({ queryKey: ['orders'] })
        if (fresh?.result) {
          if (isMountedRef.current) initializeUpdating(fresh.result)
          showErrorToastMessage(t('order.updateOrderPartialFailed'))
        } else {
          // Tải lại cũng hỏng: bản nháp vẫn theo đơn cũ — lưu lại sẽ thêm
          // trùng món đã thêm. Đưa khách ra để lần mở sau lấy đơn mới. Vẫn
          // đang gửi (isSubmitting) nên không bị hỏi "Bỏ thay đổi?".
          queryClient.invalidateQueries({ queryKey: ['order', orderSlug] })
          showErrorToastMessage(t('order.updateOrderReloadFailed'))
          if (isMountedRef.current) {
            sheetRef.current?.dismiss()
            navigateNative.back()
          }
        }
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
      if (isMountedRef.current) setIsSubmitting(false)
    }
  }, [
    orderSlug,
    initializeUpdating,
    setSubmitting,
    queryClient,
    clearUpdatingData,
    updateOrderType,
    deleteOrderItem,
    addNewOrderItem,
    updateOrderItem,
    updateNoteOrderItem,
    updateVoucherInOrder,
    onSuccess,
    t,
    tToast,
  ])

  // ── Sheet UI ─────────────────────────────────────────────────────────────────

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.4}
        pressBehavior="close"
      />
    ),
    [],
  )
  useEffect(() => {
    if (sheetVisible) {
      sheetRef.current?.present()
    } else {
      sheetRef.current?.dismiss()
    }
  }, [sheetVisible])

  // Thanh nút sát đáy sheet, nền phủ luôn vùng an toàn (như sheet xác nhận ở
  // giỏ) — trước dưới thanh nút có khe hở, cuộn là lộ nội dung bên dưới
  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={0}>
        <View
          style={[
            cd.footer,
            {
              paddingBottom: bottomInset + 12,
              backgroundColor: isDark ? colors.card.dark : colors.white.light,
              borderTopColor: isDark ? colors.border.dark : colors.border.light,
            },
          ]}
        >
          <Pressable
            onPress={() => sheetRef.current?.dismiss()}
            disabled={isSubmitting}
            accessibilityRole="button"
            style={[
              cd.cancelBtn,
              {
                backgroundColor: isDark ? colors.gray[800] : colors.gray[100],
                opacity: isSubmitting ? 0.5 : 1,
              },
            ]}
          >
            <Text
              style={[
                cd.cancelText,
                { color: isDark ? colors.gray[50] : colors.gray[700] },
              ]}
            >
              {tCommon('common.cancel', 'Huỷ')}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleConfirm}
            disabled={isSubmitting || isChecking}
            accessibilityRole="button"
            accessibilityState={{
              disabled: isSubmitting || isChecking,
              busy: isSubmitting || isChecking,
            }}
            style={[
              cd.submitBtn,
              {
                backgroundColor: primaryColor,
                opacity: isSubmitting || isChecking ? 0.7 : 1,
              },
            ]}
          >
            {isSubmitting || isChecking ? (
              <View style={cd.submitBusy}>
                <ActivityIndicator size="small" color={colors.white.light} />
                {isChecking && !isSubmitting ? (
                  <Text style={cd.submitText}>{t('cart.checkingOrder')}</Text>
                ) : null}
              </View>
            ) : (
              <Text style={cd.submitText}>
                {t('order.confirm', 'Xác nhận')}
              </Text>
            )}
          </Pressable>
        </View>
      </BottomSheetFooter>
    ),
    [
      isDark,
      primaryColor,
      isSubmitting,
      isChecking,
      bottomInset,
      handleConfirm,
      tCommon,
      t,
    ],
  )

  return (
    <>
      {/* Trigger button */}
      <Pressable
        disabled={disabled || isSubmitting}
        onPress={runOpenAndCheck}
        accessibilityRole="button"
        style={[
          cd.btn,
          {
            backgroundColor:
              disabled || isSubmitting
                ? isDark
                  ? colors.gray[700]
                  : colors.gray[300]
                : primaryColor,
          },
          (disabled || isSubmitting) && cd.btnDisabled,
        ]}
      >
        <Text
          style={[
            cd.btnText,
            {
              color:
                disabled || isSubmitting
                  ? isDark
                    ? colors.gray[400]
                    : colors.gray[500]
                  : colors.white.light,
            },
          ]}
        >
          {t('order.saveChanges')}
        </Text>
      </Pressable>

      {sheetMounted && (
        <BottomSheetModal
          ref={sheetRef}
          snapPoints={SNAP_POINTS}
          enablePanDownToClose
          enableContentPanningGesture={false}
          enableHandlePanningGesture
          enableDynamicSizing={false}
          backdropComponent={renderBackdrop}
          backgroundComponent={GlassSheetBackground}
          footerComponent={renderFooter}
          onDismiss={() => setSheetVisible(false)}
        >
          <ConfirmUpdateBody
            isDark={isDark}
            primaryColor={primaryColor}
            bottomInset={bottomInset}
          />
        </BottomSheetModal>
      )}
    </>
  )
})

/**
 * Thân sheet — chỉ dựng khi sheet mở, nên chỉ ở đây mới theo dõi bản nháp,
 * tính tiền và hỏi phí giao hàng.
 */
const ConfirmUpdateBody = memo(function ConfirmUpdateBody({
  isDark,
  primaryColor,
  bottomInset,
}: {
  isDark: boolean
  primaryColor: string
  bottomInset: number
}) {
  const { t } = useTranslation('menu')
  const draft = useOrderFlowStore((s) => s.updatingData?.updateDraft)
  const accumulatedPoints = useOrderFlowStore(
    (s) => s.updatingData?.originalOrder?.accumulatedPointsToUse ?? 0,
  )
  const { displayItems, cartTotals } = useUpdateOrderTotals()
  // Cùng chỗ tính với thanh dưới (phí ship theo loại đơn / địa chỉ mới)
  const { deliveryFee, finalTotal } = useUpdateOrderPayable()

  const c = useMemo(
    () => ({
      strong: isDark ? colors.gray[50] : colors.gray[900],
      muted: isDark ? colors.gray[400] : colors.gray[500],
      groupBg: isDark ? colors.background.dark : colors.gray[100],
      divider: isDark ? colors.border.dark : colors.border.light,
      discount: isDark ? colors.success.dark : colors.success.solid,
    }),
    [isDark],
  )

  const contentStyle = useMemo(
    () => [
      cd.scrollContent,
      { paddingBottom: FOOTER_HEIGHT + bottomInset + 16 },
    ],
    [bottomInset],
  )

  if (!draft) return null

  const orderType = draft.type as OrderTypeEnum | undefined
  // Các dòng thông tin đơn — một nhóm, ngăn bằng đường kẻ (như giỏ)
  const infoRows: Array<{ label: string; value: string }> = [
    {
      label: t('menu.orderType', 'Loại đơn'),
      value:
        orderType === OrderTypeEnum.TAKE_OUT
          ? t('menu.takeAway')
          : orderType === OrderTypeEnum.DELIVERY
            ? t('menu.delivery')
            : t('menu.dineIn'),
    },
  ]
  if (orderType === OrderTypeEnum.AT_TABLE && draft.tableName) {
    infoRows.push({ label: t('menu.tableName'), value: draft.tableName })
  }
  if (orderType === OrderTypeEnum.TAKE_OUT) {
    infoRows.push({
      label: t('menu.pickupTime'),
      value: !draft.timeLeftTakeOut
        ? t('menu.immediately')
        : `${draft.timeLeftTakeOut} ${t('menu.minutes')}`,
    })
  }
  if (orderType === OrderTypeEnum.DELIVERY) {
    if (draft.deliveryAddress) {
      infoRows.push({
        label: t('order.deliveryAddress'),
        value: draft.deliveryAddress,
      })
    }
    if (draft.deliveryPhone) {
      infoRows.push({
        label: t('order.deliveryPhone'),
        value: draft.deliveryPhone,
      })
    }
  }
  if (draft.description?.trim()) {
    infoRows.push({
      label: t('order.orderNote'),
      value: draft.description.trim(),
    })
  }

  return (
    <>
      <View style={[cd.header, { borderBottomColor: c.divider }]}>
        <Text style={[cd.title, { color: c.strong }]}>
          {t('order.confirmUpdateOrder', 'Xác nhận cập nhật đơn hàng')}
        </Text>
      </View>

      <BottomSheetScrollView
        contentContainerStyle={contentStyle}
        showsVerticalScrollIndicator={false}
      >
        {/* Thông tin đơn */}
        <View style={[cd.group, { backgroundColor: c.groupBg }]}>
          {infoRows.map((row, i) => (
            <View
              key={row.label}
              style={[
                cd.infoRow,
                i > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.divider,
                },
              ]}
            >
              <Text style={[cd.infoLabel, { color: c.muted }]}>
                {row.label}
              </Text>
              <Text
                style={[cd.infoValue, { color: c.strong }]}
                numberOfLines={3}
              >
                {row.value}
              </Text>
            </View>
          ))}
        </View>

        {/* Món — tên / size / ghi chú lấy từ món trong bản nháp cùng vị trí */}
        <View style={cd.itemsSection}>
          {displayItems.map((item, idx) => {
            const source = draft.orderItems[idx]
            const size = source?.size ? capitalizeFirst(source.size) : ''
            return (
              <View key={source?.id ?? idx} style={cd.itemRow}>
                <View style={cd.itemInfo}>
                  <Text
                    style={[cd.itemName, { color: c.strong }]}
                    numberOfLines={1}
                  >
                    {capitalizeFirst(source?.name ?? '')} × {item.quantity}
                  </Text>
                  {size ? (
                    <Text style={[cd.itemMeta, { color: c.muted }]}>
                      {size}
                    </Text>
                  ) : null}
                  {source?.note ? (
                    <Text
                      style={[cd.itemNote, { color: c.muted }]}
                      numberOfLines={2}
                    >
                      {source.note}
                    </Text>
                  ) : null}
                </View>
                <Text style={[cd.itemPrice, { color: c.strong }]}>
                  {formatCurrencyNative((item.finalPrice ?? 0) * item.quantity)}
                </Text>
              </View>
            )
          })}
        </View>

        {/* Tiền */}
        <View style={[cd.totalsSection, { borderTopColor: c.divider }]}>
          <View style={cd.totalRow}>
            <Text style={[cd.totalText, { color: c.muted }]}>
              {t('order.subtotal')}
            </Text>
            <Text style={[cd.totalText, { color: c.muted }]}>
              {formatCurrencyNative(cartTotals?.subTotalBeforeDiscount ?? 0)}
            </Text>
          </View>
          {(cartTotals?.promotionDiscount ?? 0) > 0 && (
            <View style={cd.totalRow}>
              <Text style={[cd.totalText, { color: c.discount }]}>
                {t('order.promotionDiscount')}
              </Text>
              <Text style={[cd.totalText, { color: c.discount }]}>
                -{formatCurrencyNative(cartTotals?.promotionDiscount ?? 0)}
              </Text>
            </View>
          )}
          {(cartTotals?.voucherDiscount ?? 0) > 0 && (
            <View style={cd.totalRow}>
              <Text style={[cd.totalText, { color: c.discount }]}>
                {t('order.voucher')}
              </Text>
              <Text style={[cd.totalText, { color: c.discount }]}>
                -{formatCurrencyNative(cartTotals?.voucherDiscount ?? 0)}
              </Text>
            </View>
          )}
          {orderType === OrderTypeEnum.DELIVERY && (
            <View style={cd.totalRow}>
              <Text style={[cd.totalText, { color: c.muted }]}>
                {t('order.deliveryFee')}
              </Text>
              <Text style={[cd.totalText, { color: c.muted }]}>
                {formatCurrencyNative(deliveryFee)}
              </Text>
            </View>
          )}
          {accumulatedPoints > 0 && (
            <View style={cd.totalRow}>
              <Text style={[cd.totalText, { color: c.discount }]}>
                {t('order.accumulatedPointsToUse', 'Điểm tích lũy')}
              </Text>
              <Text style={[cd.totalText, { color: c.discount }]}>
                -{formatCurrencyNative(accumulatedPoints)}
              </Text>
            </View>
          )}
          <View
            style={[cd.totalRow, cd.finalRow, { borderTopColor: c.divider }]}
          >
            <Text style={[cd.finalLabel, { color: c.strong }]}>
              {t('order.totalPayment')}
            </Text>
            <Text style={[cd.finalValue, { color: primaryColor }]}>
              {formatCurrencyNative(finalTotal)}
            </Text>
          </View>
        </View>
      </BottomSheetScrollView>
    </>
  )
})

const cd = StyleSheet.create({
  // ── Trigger button ──────────────────────────────────────────────────────────
  btn: {
    height: 48,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    minWidth: 160,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { fontSize: 15, fontWeight: '700' },
  // ── Sheet (như sheet xác nhận ở giỏ) ────────────────────────────────────────
  header: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 17, fontWeight: '700' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12 },
  group: { borderRadius: 12, paddingHorizontal: 12 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 10,
  },
  infoLabel: { fontSize: 14 },
  infoValue: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
  itemsSection: { gap: 12, paddingVertical: 16 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemInfo: { flex: 1, gap: 2 },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemMeta: { fontSize: 13 },
  itemNote: { fontSize: 13, fontStyle: 'italic' },
  itemPrice: { fontSize: 15, fontWeight: '600' },
  totalsSection: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalText: { fontSize: 14 },
  finalRow: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'baseline',
  },
  finalLabel: { fontSize: 16, fontWeight: '700' },
  finalValue: { fontSize: 22, fontWeight: '800' },
  // ── Footer buttons ──────────────────────────────────────────────────────────
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 15, fontWeight: '600' },
  // Nút chính rộng hơn nút Huỷ
  submitBtn: {
    flex: 1.6,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBusy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  submitText: { fontSize: 15, fontWeight: '700', color: colors.white.light },
})
