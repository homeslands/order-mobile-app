import { PaymentMethod } from '@/constants/payment.constant'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import { OrderStatus, OrderTypeEnum } from '@/types/dish.type'
import type { IOrder, IOrderDetail, IOrderItem } from '@/types/dish.type'
import type { IProductVariant } from '@/types/product.type'
import type { ICustomerServicePackage } from '@/types/service-package.type'
import {
  PACKAGE_ORDER_TYPES,
  countCups,
  getPackagePayBlocker,
  isPaidByPackage,
  packageCartTotals,
  packageOrderTotals,
  packageVariantSlugs,
  pickPackageVariant,
} from '@/utils/service-package-order'

const pkg = (over: Partial<ICustomerServicePackage> = {}) =>
  ({
    slug: 'pkg',
    status: ServicePackageStatus.ACTIVE,
    unitPrice: 7900,
    remainingToday: 2,
    items: [{ slug: 'i1', product: { slug: 'cfsd' } }],
    ...over,
  }) as ICustomerServicePackage

const variant = (slug: string, price: number, product = 'cfsd') =>
  ({ slug, price, product: { slug: product } }) as unknown as IProductVariant

const detail = (quantity: number, v = variant('cfsd-m', 29000)) =>
  ({ quantity, variant: v, subtotal: quantity * 7900 }) as IOrderDetail

const order = (over: Partial<IOrder> = {}) =>
  ({
    owner: { slug: 'u1' },
    status: OrderStatus.PENDING,
    type: OrderTypeEnum.AT_TABLE,
    voucher: null,
    accumulatedPointsToUse: 0,
    orderItems: [detail(1)],
    ...over,
  }) as unknown as IOrder

const ctx = { pkg: pkg(), userSlug: 'u1', useLocked: false }

describe('PACKAGE_ORDER_TYPES / countCups', () => {
  it('chỉ tại bàn và mang đi', () => {
    expect(PACKAGE_ORDER_TYPES).toEqual([
      OrderTypeEnum.AT_TABLE,
      OrderTypeEnum.TAKE_OUT,
    ])
  })
  it('cộng số ly', () => {
    expect(countCups([{ quantity: 2 }, { quantity: 3 }])).toBe(5)
    expect(countCups([])).toBe(0)
  })
})

describe('packageVariantSlugs', () => {
  it('món không size cụ thể ⇒ null', () => {
    expect(packageVariantSlugs(pkg(), 'cfsd')).toBeNull()
  })
  it('món có size ⇒ danh sách size', () => {
    const p = pkg({
      items: [
        { slug: 'i', product: { slug: 'am' }, variant: { slug: 'am-m' } },
      ],
    })
    expect(packageVariantSlugs(p, 'am')).toEqual(['am-m'])
  })
  it('món khác ⇒ []', () => {
    expect(packageVariantSlugs(pkg(), 'other')).toEqual([])
  })
})

describe('pickPackageVariant', () => {
  const vs = [variant('S', 25000), variant('M', 29000), variant('L', 35000)]
  it('chọn size được phép', () => {
    expect(pickPackageVariant(vs, ['M'])?.slug).toBe('M')
  })
  it('null ⇒ rẻ nhất', () => {
    expect(pickPackageVariant(vs, null)?.slug).toBe('S')
  })
  it('[] ⇒ undefined', () => {
    expect(pickPackageVariant(vs, [])).toBeUndefined()
  })
})

describe('getPackagePayBlocker', () => {
  it('đơn hợp lệ ⇒ null', () => {
    expect(getPackagePayBlocker(order(), ctx)).toBeNull()
  })
  it('đi lần lượt các điều kiện', () => {
    expect(getPackagePayBlocker(order(), { ...ctx, useLocked: true })).toBe(
      'locked',
    )
    expect(getPackagePayBlocker(order(), { ...ctx, pkg: undefined })).toBe(
      'noPackage',
    )
    expect(
      getPackagePayBlocker(order(), {
        ...ctx,
        pkg: pkg({ status: ServicePackageStatus.EXPIRED }),
      }),
    ).toBe('noPackage')
    expect(getPackagePayBlocker(order(), { ...ctx, userSlug: 'x' })).toBe(
      'notOwner',
    )
    expect(getPackagePayBlocker(order({ status: OrderStatus.PAID }), ctx)).toBe(
      'notPending',
    )
    expect(
      getPackagePayBlocker(order({ type: OrderTypeEnum.DELIVERY }), ctx),
    ).toBe('orderType')
    expect(
      getPackagePayBlocker(
        order({ voucher: { slug: 'v' } as IOrder['voucher'] }),
        ctx,
      ),
    ).toBe('voucher')
    expect(
      getPackagePayBlocker(order({ accumulatedPointsToUse: 10 }), ctx),
    ).toBe('loyalty')
    expect(getPackagePayBlocker(order({ orderItems: [] }), ctx)).toBe('empty')
    expect(
      getPackagePayBlocker(
        order({ orderItems: [detail(1, variant('x-m', 1, 'x'))] }),
        ctx,
      ),
    ).toBe('itemNotInPackage')
    expect(getPackagePayBlocker(order({ orderItems: [detail(3)] }), ctx)).toBe(
      'overLimit',
    )
  })
  it('size ngoài gói ⇒ itemNotInPackage', () => {
    const p = pkg({
      items: [
        { slug: 'i', product: { slug: 'cfsd' }, variant: { slug: 'cfsd-s' } },
      ],
    })
    expect(getPackagePayBlocker(order(), { ...ctx, pkg: p })).toBe(
      'itemNotInPackage',
    )
  })
})

describe('totals', () => {
  const expected = {
    listTotal: 58000,
    packageDiscount: 42200,
    prepaid: 15800,
    due: 0,
  }
  it('packageOrderTotals', () => {
    expect(packageOrderTotals([detail(2)])).toEqual(expected)
  })
  it('packageCartTotals', () => {
    const items = [
      { quantity: 2, originalPrice: 29000 },
    ] as unknown as IOrderItem[]
    expect(packageCartTotals(items, 7900)).toEqual(expected)
  })
})

describe('isPaidByPackage', () => {
  it('đúng phương thức', () => {
    expect(
      isPaidByPackage({
        payment: { paymentMethod: PaymentMethod.SERVICE_PACKAGE },
      } as Pick<IOrder, 'payment'>),
    ).toBe(true)
  })
  it('payment null ⇒ false', () => {
    expect(
      isPaidByPackage({ payment: null } as unknown as Pick<IOrder, 'payment'>),
    ).toBe(false)
  })
})
