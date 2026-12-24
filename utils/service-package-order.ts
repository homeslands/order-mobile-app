import { PaymentMethod } from '@/constants/payment.constant'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import { OrderStatus, OrderTypeEnum } from '@/types/dish.type'
import { getOrderHistoryStatus } from '@/lib/order-history-status'
import type { IOrder, IOrderDetail, IOrderItem } from '@/types/dish.type'
import type { IProductVariant } from '@/types/product.type'
import type { ICustomerServicePackage } from '@/types/service-package.type'

/** Đơn trả bằng gói chỉ tại bàn hoặc mang đi. */
export const PACKAGE_ORDER_TYPES: readonly OrderTypeEnum[] = [
  OrderTypeEnum.AT_TABLE,
  OrderTypeEnum.TAKE_OUT,
]

export type PackagePayBlocker =
  | 'locked'
  | 'noPackage'
  | 'notOwner'
  | 'notPending'
  | 'orderType'
  | 'voucher'
  | 'loyalty'
  | 'empty'
  | 'itemNotInPackage'
  | 'overLimit'

export type PackageTotals = {
  listTotal: number
  packageDiscount: number
  prepaid: number
  due: 0
}

export const countCups = (items: readonly { quantity: number }[]): number =>
  items.reduce((sum, i) => sum + i.quantity, 0)

/**
 * Size được phép của món trong gói: `null` = mọi size (gói liệt kê món không
 * kèm size); `[]` = món không thuộc gói.
 */
export const packageVariantSlugs = (
  pkg: ICustomerServicePackage,
  productSlug: string,
): string[] | null => {
  const entries = pkg.items.filter((i) => i.product?.slug === productSlug)
  if (entries.length === 0) return []
  if (entries.some((i) => !i.variant?.slug)) return null
  return entries.map((i) => i.variant?.slug as string)
}

/** Size rẻ nhất trong số được phép. */
export const pickPackageVariant = (
  variants: IProductVariant[],
  allowed: string[] | null,
): IProductVariant | undefined =>
  variants
    .filter((v) => allowed === null || allowed.includes(v.slug))
    .reduce<
      IProductVariant | undefined
    >((best, v) => (!best || v.price < best.price ? v : best), undefined)

const isInPackage = (
  pkg: ICustomerServicePackage,
  variant: IProductVariant,
): boolean => {
  const productSlug = variant.product?.slug
  if (!productSlug) return false
  const allowed = packageVariantSlugs(pkg, productSlug)
  return allowed === null || allowed.includes(variant.slug)
}

export const getPackagePayBlocker = (
  order: IOrder,
  ctx: {
    pkg?: ICustomerServicePackage
    userSlug?: string
    useLocked: boolean
  },
): PackagePayBlocker | null => {
  const { pkg, userSlug, useLocked } = ctx
  if (useLocked) return 'locked'
  if (!pkg || pkg.status !== ServicePackageStatus.ACTIVE) return 'noPackage'
  if (!userSlug || order.owner?.slug !== userSlug) return 'notOwner'
  if (order.status !== OrderStatus.PENDING) return 'notPending'
  if (!PACKAGE_ORDER_TYPES.includes(order.type as OrderTypeEnum))
    return 'orderType'
  if (order.voucher) return 'voucher'
  if (order.accumulatedPointsToUse > 0) return 'loyalty'
  const items = order.orderItems ?? []
  if (items.length === 0) return 'empty'
  if (!items.every((i) => isInPackage(pkg, i.variant)))
    return 'itemNotInPackage'
  if (countCups(items) > pkg.remainingToday) return 'overLimit'
  return null
}

export const isPaidByPackage = (order: Pick<IOrder, 'payment'>): boolean =>
  order.payment?.paymentMethod === PaymentMethod.SERVICE_PACKAGE

/**
 * Hiện đơn như hoá đơn trả bằng gói (0đ): chỉ khi đơn đã thanh toán — đơn
 * chờ có phương thức gói là lần trả hỏng, giữ cách hiện thường.
 */
export const isPackageInvoice = (
  order: Pick<IOrder, 'payment' | 'status'>,
): boolean => {
  if (!isPaidByPackage(order)) return false
  const status = getOrderHistoryStatus(order)
  return status === 'paid' || status === 'completed'
}

const totals = (listTotal: number, prepaid: number): PackageTotals => ({
  listTotal,
  packageDiscount: listTotal - prepaid,
  prepaid,
  due: 0,
})

export const packageOrderTotals = (items: IOrderDetail[]): PackageTotals =>
  totals(
    items.reduce((s, i) => s + i.variant.price * i.quantity, 0),
    items.reduce((s, i) => s + i.subtotal, 0),
  )

export const packageCartTotals = (
  items: IOrderItem[],
  unitPrice: number,
): PackageTotals =>
  totals(
    items.reduce((s, i) => s + (i.originalPrice ?? 0) * i.quantity, 0),
    unitPrice * countCups(items),
  )
