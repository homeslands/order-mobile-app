/**
 * Món trong thực đơn → dữ liệu hiển thị của thẻ món (MenuItemRow). Dùng chung
 * cho màn Menu và tab "Thêm món" khi sửa đơn, để hai nơi cùng một thẻ.
 */
import type { MenuDisplayItem } from '@/app/(tabs)/menu/menu-item-row'
import type { IMenuItem } from '@/types'
import { hasMenuItemStock } from '@/utils/menu-stock'
import { getProductImageUrl, IMAGE_PRESET } from '@/utils/product-image-url'

export function toMenuDisplayItem(
  item: IMenuItem,
  index: number,
): MenuDisplayItem {
  const variants = item.product?.variants ?? []
  let minPrice = 0
  let cheapestVariantSlug = ''
  let cheapestVariantObj = variants.length > 0 ? variants[0] : null
  if (variants.length > 0) {
    minPrice = variants[0].price ?? 0
    cheapestVariantSlug = variants[0].slug ?? ''
    for (let i = 1; i < variants.length; i += 1) {
      const price = variants[i].price ?? 0
      if (price < minPrice) {
        minPrice = price
        cheapestVariantSlug = variants[i].slug ?? ''
        cheapestVariantObj = variants[i]
      }
    }
  }

  const heroImagePaths = [
    item.product?.image,
    ...(item.product?.images ?? []),
  ].filter((value): value is string => !!value)

  return {
    id: item.slug ?? item.product?.slug ?? `menu-item-${index}`,
    name: item.product?.name ?? 'Unnamed item',
    rawPrice: minPrice,
    promotionValue: item.promotion?.value ?? 0,
    imageUrl: getProductImageUrl(item.product?.image, {
      maxWidth: IMAGE_PRESET.THUMB,
    }),
    heroImagePaths,
    listIndex: index,
    defaultVariantSlug: cheapestVariantSlug,
    menuItem: item,
    cheapestVariant: cheapestVariantObj,
    hasStock: hasMenuItemStock({
      isLocked: item.isLocked,
      currentStock: item.currentStock,
      isLimit: item.product?.isLimit,
    }),
    description: item.product?.description?.trim() ?? '',
    isTopSell: item.product?.isTopSell ?? false,
    isNew: item.product?.isNew ?? false,
  }
}
