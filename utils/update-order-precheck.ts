/**
 * Kiểm trước khi lưu thay đổi đơn — như bước kiểm ở sheet xác nhận đặt đơn.
 * Chỉ món MỚI thêm trong lần sửa này mới phải còn bán hôm nay; món đã có
 * trong đơn đã đặt rồi, không đụng tới.
 */
import { SystemLockFeatureChild, SystemLockFeatureType } from '@/constants'
import type { IFeatureLock, IMenuItem, IOrderItem } from '@/types'

import { hasMenuItemStock } from './menu-stock'
import { isTempOrderItem } from './order-api-diff'

/** Món mới không còn trong thực đơn hôm nay, bị khoá, hoặc hết hàng. */
export function findUnavailableNewItems(
  draftItems: IOrderItem[],
  menuItems: IMenuItem[],
): IOrderItem[] {
  const byProduct = new Map<string, IMenuItem>()
  for (const mi of menuItems) {
    if (mi.product?.slug) byProduct.set(mi.product.slug, mi)
  }
  return draftItems.filter((item) => {
    if (!isTempOrderItem(item.slug)) return false
    const mi = byProduct.get(item.productSlug || item.slug)
    if (!mi) return true
    return !hasMenuItemStock({
      isLocked: mi.isLocked,
      currentStock: mi.currentStock,
      isLimit: mi.product?.isLimit,
    })
  })
}

const ORDER_TYPE_FEATURE: Record<string, string> = {
  'at-table': SystemLockFeatureChild.AT_TABLE,
  'take-out': SystemLockFeatureChild.TAKE_OUT,
  delivery: SystemLockFeatureChild.DELIVERY,
}

/**
 * Loại đơn còn dùng được theo cờ khoá hệ thống (nhóm tạo đơn của khách đã
 * đăng nhập). Không đọc được cờ thì coi như dùng được — server vẫn kiểm lúc
 * lưu, đừng chặn nhầm.
 */
export function isOrderTypeAvailable(
  type: string,
  flags: IFeatureLock[],
): boolean {
  const parent = flags.find(
    (f) => f.name === SystemLockFeatureType.CREATE_PRIVATE,
  )
  if (!parent) return true
  if (parent.isLocked) return false
  const child = parent.children?.find(
    (c) => c.name === ORDER_TYPE_FEATURE[type],
  )
  return child?.isLocked !== true
}
