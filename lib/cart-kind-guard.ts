/**
 * Một cửa cho mọi đường thêm món: giỏ chỉ toàn món thường hoặc toàn món trong
 * gói, giỏ gói không quá số ly còn dùng được hôm nay. Thêm món khác loại thì
 * hỏi trước khi xoá giỏ (CartKindConflictSheet).
 */
import i18n from '@/i18n'
import { useCartKindConflictStore } from '@/stores/cart-kind-conflict.store'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import type { CartKind, IOrderingData } from '@/stores/order-flow.types'
import type { IMenuItem, IOrderItem } from '@/types'
import type { ICustomerServicePackage } from '@/types/service-package.type'
import { showToast } from '@/utils/toast'
import {
  countCups,
  packageVariantSlugs,
  pickPackageVariant,
} from '@/utils/service-package-order'

export type { CartKind }

export type AddWithCartKindResult = 'added' | 'conflict' | 'overLimit'

/** Loại giỏ hiện tại; `null` khi giỏ trống. */
export const currentCartKind = (
  data: IOrderingData | null,
): CartKind | null => {
  if (!data?.orderItems?.length) return null
  return data.servicePackageSlug ? 'package' : 'regular'
}

export function addWithCartKind(p: {
  kind: CartKind
  packageSlug?: string
  remainingToday?: number
  quantity: number
  add: () => void
}): AddWithCartKindResult {
  const { kind, packageSlug, quantity, add } = p
  const data = useOrderFlowStore.getState().orderingData
  const current = currentCartKind(data)
  const cupsInCart = current === kind ? countCups(data?.orderItems ?? []) : 0

  // Kiểm số ly trước khi hỏi xoá giỏ: xoá rồi mới báo vượt thì mất giỏ oan.
  if (kind === 'package') {
    const remainingToday = p.remainingToday ?? 0
    if (cupsInCart + quantity > remainingToday) {
      showToast(
        i18n.t('toast.servicePackage.dailyLimit', {
          ns: 'toast',
          count: remainingToday,
        }),
        'warning',
      )
      return 'overLimit'
    }
  }

  if (current !== null && current !== kind) {
    useCartKindConflictStore.getState().request({
      kind,
      itemCount: countCups(data?.orderItems ?? []),
      packageSlug,
      run: add,
    })
    return 'conflict'
  }

  // Giỏ trống: món đầu tiên quyết định loại giỏ. Giỏ thường không còn dấu gói
  // thì thêm thẳng, giữ bàn / loại đơn khách đã chọn sẵn.
  if (
    current === null &&
    (kind === 'package'
      ? data?.servicePackageSlug !== packageSlug
      : !!data?.servicePackageSlug)
  ) {
    useOrderFlowStore.getState().startCartKind(kind, packageSlug)
  }
  add()
  return 'added'
}

/** Món của gói, size theo gói (rẻ nhất trong các size được phép). */
export function buildPackageOrderItem(
  menuItem: IMenuItem,
  pkg: ICustomerServicePackage,
): IOrderItem | null {
  const product = menuItem.product
  if (!product?.slug) return null
  const variants = product.variants ?? []
  const variant = pickPackageVariant(
    variants,
    packageVariantSlugs(pkg, product.slug),
  )
  if (!variant) return null

  return {
    id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
    slug: product.slug,
    image: product.image || '',
    name: product.name || '',
    quantity: 1,
    size: variant.size?.name || '',
    allVariants: variants,
    variant,
    originalPrice: variant.price,
    productSlug: product.slug,
    description: product.description || '',
    isLimit: product.isLimit || false,
    isGift: product.isGift || false,
    promotion: menuItem.promotion ? menuItem.promotion : null,
    promotionValue: menuItem.promotion ? menuItem.promotion.value : 0,
    note: '',
  }
}
