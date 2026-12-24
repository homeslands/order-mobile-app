import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import {
  SystemLockFeatureChild,
  SystemLockFeatureGroup,
  SystemLockFeatureType,
} from '@/constants'
import { useGetSystemFeatureFlagsByGroup } from '@/hooks'
import { useOrderFlowStore, useUserStore } from '@/stores'
import { OrderTypeEnum } from '@/types'
import { PACKAGE_ORDER_TYPES } from '@/utils/service-package-order'

export interface OrderTypeOption {
  label: string
  value: string
}

export interface UseOrderTypeOptionsOptions {
  /** Khi false, không fetch feature flags — defer đến khi cần (B2). Trả về fallback AT_TABLE + TAKE_OUT. */
  enabled?: boolean
}

/**
 * Giỏ gói chỉ tại bàn / mang đi: loại đơn khác (vd. giao hàng lưu từ trước)
 * tự về tại bàn. Gắn ở nơi luôn hiện khi mở giỏ (CartOrderOptions) — sheet
 * loại đơn chỉ dựng khi khách mở. Trả về giỏ có phải giỏ gói.
 */
export function usePackageCartOrderType(): boolean {
  const isPackageCart = useOrderFlowStore(
    (s) => !!s.orderingData?.servicePackageSlug,
  )
  const type = useOrderFlowStore((s) => s.orderingData?.type)
  const setOrderingType = useOrderFlowStore((s) => s.setOrderingType)

  useEffect(() => {
    if (isPackageCart && type && !PACKAGE_ORDER_TYPES.includes(type)) {
      setOrderingType(OrderTypeEnum.AT_TABLE)
    }
  }, [isPackageCart, type, setOrderingType])

  return isPackageCart
}

export function useOrderTypeOptions(options?: UseOrderTypeOptionsOptions) {
  const { t } = useTranslation('menu')
  const setOrderingType = useOrderFlowStore((s) => s.setOrderingType)
  const getCartItems = useOrderFlowStore((s) => s.getCartItems)
  const shouldFetch = options?.enabled !== false
  const { data: featuresSystemFlagsResponse } = useGetSystemFeatureFlagsByGroup(
    SystemLockFeatureGroup.ORDER,
    { enabled: shouldFetch },
  )

  const cartItems = getCartItems()
  const isPackageCart = usePackageCartOrderType()
  // Check if user is logged in
  const isUserLoggedIn = useUserStore((s) => !!s.userInfo)

  // Wrap featureFlags in useMemo to avoid changing dependencies
  const featureFlags = useMemo(
    () => featuresSystemFlagsResponse?.result || [],
    [featuresSystemFlagsResponse?.result],
  )

  // Lấy parent feature phù hợp với trạng thái logged in
  const relevantParentFeature = useMemo(() => {
    if (isUserLoggedIn) {
      // User đã đăng nhập → lấy CREATE_PRIVATE
      return featureFlags.find(
        (parent) => parent.name === SystemLockFeatureType.CREATE_PRIVATE,
      )
    } else {
      // User chưa đăng nhập → lấy CREATE_PUBLIC
      return featureFlags.find(
        (parent) => parent.name === SystemLockFeatureType.CREATE_PUBLIC,
      )
    }
  }, [featureFlags, isUserLoggedIn])

  // Map children với order types để check trạng thái locked (chỉ từ parent phù hợp)
  const orderTypeLockStatus = useMemo(() => {
    const status: Record<string, boolean> = {}
    const children = relevantParentFeature?.children || []

    children.forEach((child) => {
      status[child.name] = child.isLocked
    })

    return status
  }, [relevantParentFeature])

  const orderTypes = useMemo<OrderTypeOption[]>(() => {
    // Map OrderTypeEnum values to SystemLockFeatureChild keys
    const orderTypeToFeatureMap: Record<string, string> = {
      [OrderTypeEnum.AT_TABLE]: SystemLockFeatureChild.AT_TABLE,
      [OrderTypeEnum.TAKE_OUT]: SystemLockFeatureChild.TAKE_OUT,
      [OrderTypeEnum.DELIVERY]: SystemLockFeatureChild.DELIVERY,
    }

    const allTypes: OrderTypeOption[] = [
      {
        value: OrderTypeEnum.AT_TABLE,
        label: t('menu.dineIn'),
      },
      {
        value: OrderTypeEnum.TAKE_OUT,
        label: t('menu.takeAway'),
      },
    ]

    // Add DELIVERY for logged-in users
    if (isUserLoggedIn) {
      const hasDelivery = relevantParentFeature?.children?.some(
        (child) => child.name === SystemLockFeatureChild.DELIVERY,
      )
      if (hasDelivery) {
        allTypes.push({
          value: OrderTypeEnum.DELIVERY,
          label: t('menu.delivery'),
        })
      }
    }

    // Lọc bỏ các order type bị locked (isLocked = true); giỏ gói chỉ tại bàn
    // hoặc mang đi
    const availableTypes = allTypes.filter((type) => {
      const featureKey = orderTypeToFeatureMap[type.value]
      const isLocked = orderTypeLockStatus[featureKey] === true
      if (
        isPackageCart &&
        !PACKAGE_ORDER_TYPES.includes(type.value as OrderTypeEnum)
      )
        return false
      return !isLocked
    })

    return availableTypes
  }, [
    t,
    orderTypeLockStatus,
    isUserLoggedIn,
    relevantParentFeature?.children,
    isPackageCart,
  ])

  const selectedType = useMemo(() => {
    if (cartItems?.type) {
      const currentType = orderTypes.find(
        (type) => type.value === cartItems.type,
      )
      // Nếu type hiện tại không còn available (đã bị filter), chọn type đầu tiên
      if (!currentType) {
        return orderTypes[0]
      }
      return currentType
    }
    // Chọn type đầu tiên có sẵn
    return orderTypes[0]
  }, [cartItems, orderTypes])

  // Auto switch to available order type if current type is locked or not available
  useEffect(() => {
    const currentType = orderTypes.find(
      (type) => type.value === cartItems?.type,
    )

    // Nếu type hiện tại không tồn tại trong danh sách available types
    if (!currentType && orderTypes.length > 0) {
      setOrderingType(orderTypes[0].value as OrderTypeEnum)
    }
  }, [orderTypes, cartItems?.type, setOrderingType])

  const handleChange = (value: string) => {
    setOrderingType(value as OrderTypeEnum)
  }

  return {
    orderTypes,
    selectedType,
    handleChange,
  }
}
