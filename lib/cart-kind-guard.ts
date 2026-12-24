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
  const items = data?.orderItems ?? []
  const current = currentCartKind(data)
  // Giỏ gói của gói khác (gói cũ còn lưu lại) không dùng được nữa: coi như
  // giỏ trống và bắt đầu lại, không cần hỏi.
  const samePackage =
    current === 'package' && data?.servicePackageSlug === packageSlug

  // Kiểm số ly trước khi hỏi xoá giỏ: xoá rồi mới báo vượt thì mất giỏ oan.
  if (kind === 'package') {
    const remainingToday = p.remainingToday ?? 0
    const cupsInCart = samePackage ? countCups(items) : 0
    if (cupsInCart + quantity > remainingToday) {
      showToast(
        remainingToday > 0
          ? i18n.t('toast.servicePackage.dailyLimit', {
              ns: 'toast',
              count: remainingToday,
            })
          : i18n.t('toast.servicePackage.dailyLimitReached', { ns: 'toast' }),
        'warning',
      )
      return 'overLimit'
    }
  }

  const otherKind =
    kind === 'package' ? current === 'regular' : current === 'package'
  if (otherKind) {
    useCartKindConflictStore.getState().request({
      kind,
      // Giỏ gói đếm ly ("Xoá 2 ly gói"), giỏ thường đếm món ("Xoá 2 món").
      itemCount: current === 'package' ? countCups(items) : items.length,
      packageSlug,
      run: add,
    })
    return 'conflict'
  }

  // Món gói vào giỏ trống / giỏ gói cũ: luôn bắt đầu giỏ gói mới (về tại bàn,
  // bỏ voucher, giao hàng). Món thường vào giỏ trống: chỉ dọn khi còn dấu gói,
  // không thì giữ bàn / loại đơn khách đã chọn sẵn.
  const needsStart =
    kind === 'package'
      ? !samePackage
      : current === null && !!data?.servicePackageSlug
  if (needsStart) {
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
  const allowed = packageVariantSlugs(pkg, product.slug)
  const variant = pickPackageVariant(variants, allowed)
  if (!variant) return null
  // Chỉ giữ size trong gói: sheet đổi size ở giỏ đọc allVariants
  const packageVariants =
    allowed === null
      ? variants
      : variants.filter((v) => allowed.includes(v.slug))

  return {
    id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
    slug: product.slug,
    image: product.image || '',
    name: product.name || '',
    quantity: 1,
    size: variant.size?.name || '',
    allVariants: packageVariants,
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
