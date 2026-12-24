// Một giỏ chỉ một loại: toàn món thường, hoặc toàn món trong gói. Mọi đường
// thêm món đi qua addWithCartKind.
import {
  addWithCartKind,
  buildPackageOrderItem,
  currentCartKind,
} from '@/lib/cart-kind-guard'
import { useCartKindConflictStore } from '@/stores/cart-kind-conflict.store'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import {
  OrderTypeEnum,
  type IMenuItem,
  type IOrderItem,
  type IProductVariant,
  type IVoucher,
} from '@/types'
import type { ICustomerServicePackage } from '@/types/service-package.type'

const mockToast = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (m: string, type?: string) => {
    mockToast(m, type)
  },
}))
jest.mock('@/i18n', () => ({
  __esModule: true,
  default: {
    t: (key: string, o?: { count?: number }) => `${key}:${o?.count}`,
  },
}))

const item = (slug: string, quantity = 1): IOrderItem =>
  ({
    id: slug,
    slug,
    name: slug,
    quantity,
    size: 'S',
    variant: { slug: `${slug}-s`, price: 30000 } as IProductVariant,
    originalPrice: 30000,
  }) as IOrderItem

const store = () => useOrderFlowStore.getState()
const addItem = (i: IOrderItem) => () => store().addOrderingItem(i)

beforeEach(() => {
  mockToast.mockClear()
  store().clearOrderingData()
  useCartKindConflictStore.getState().cancel()
})

describe('currentCartKind', () => {
  it('giỏ trống ⇒ null', () => {
    expect(currentCartKind(null)).toBeNull()
    store().startCartKind('package', 'pkg-1')
    expect(currentCartKind(store().orderingData)).toBeNull()
  })

  it('có món ⇒ theo slug gói', () => {
    store().addOrderingItem(item('a'))
    expect(currentCartKind(store().orderingData)).toBe('regular')
    store().startCartKind('package', 'pkg-1')
    store().addOrderingItem(item('b'))
    expect(currentCartKind(store().orderingData)).toBe('package')
  })
})

describe('addWithCartKind', () => {
  it('CK1 giỏ trống + gói ⇒ added, slug được đặt', () => {
    const add = jest.fn(addItem(item('a')))
    const r = addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 3,
      quantity: 1,
      add,
    })
    expect(r).toBe('added')
    expect(add).toHaveBeenCalledTimes(1)
    expect(store().orderingData?.servicePackageSlug).toBe('pkg-1')
    expect(store().orderingData?.orderItems).toHaveLength(1)
  })

  it('CK2 giỏ gói 2 ly, còn 2 ly hôm nay ⇒ overLimit, không thêm', () => {
    store().startCartKind('package', 'pkg-1')
    store().addOrderingItem(item('a', 2))
    const add = jest.fn()
    const r = addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 2,
      quantity: 1,
      add,
    })
    expect(r).toBe('overLimit')
    expect(add).not.toHaveBeenCalled()
    expect(mockToast).toHaveBeenCalledWith(
      'toast.servicePackage.dailyLimit:2',
      'warning',
    )
  })

  it('CK3 giỏ gói cùng loại, còn đủ ly ⇒ added', () => {
    store().startCartKind('package', 'pkg-1')
    store().addOrderingItem(item('a', 1))
    const add = jest.fn()
    expect(
      addWithCartKind({
        kind: 'package',
        packageSlug: 'pkg-1',
        remainingToday: 2,
        quantity: 1,
        add,
      }),
    ).toBe('added')
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('CK4 giỏ thường + món gói ⇒ conflict, chưa thêm; đếm số món (dòng)', () => {
    store().addOrderingItem(item('a', 3))
    store().addOrderingItem(item('b', 1))
    const add = jest.fn()
    const r = addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 5,
      quantity: 1,
      add,
    })
    expect(r).toBe('conflict')
    expect(add).not.toHaveBeenCalled()
    const pending = useCartKindConflictStore.getState().pending
    expect(pending?.kind).toBe('package')
    // Giỏ thường: "Xoá 2 món thường" — đếm dòng món, không đếm ly.
    expect(pending?.itemCount).toBe(2)
  })

  it('CK5 confirm() ⇒ giỏ chỉ còn món mới, slug đặt', () => {
    store().addOrderingItem(item('a', 3))
    addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 5,
      quantity: 1,
      add: addItem(item('b')),
    })
    useCartKindConflictStore.getState().confirm()
    const d = store().orderingData
    expect(d?.orderItems.map((i) => i.slug)).toEqual(['b'])
    expect(d?.servicePackageSlug).toBe('pkg-1')
    expect(useCartKindConflictStore.getState().pending).toBeNull()
  })

  it('CK6 giỏ thường giao hàng + voucher, confirm sang gói ⇒ tại bàn, không voucher', () => {
    store().addOrderingItem(item('a'))
    store().setOrderingType(OrderTypeEnum.DELIVERY)
    store().setOrderingVoucher({ slug: 'v1' } as IVoucher)
    addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 5,
      quantity: 1,
      add: addItem(item('b')),
    })
    useCartKindConflictStore.getState().confirm()
    const d = store().orderingData
    expect(d?.type).toBe(OrderTypeEnum.AT_TABLE)
    expect(d?.voucher).toBeNull()
  })

  it('CK7 giỏ gói + món thường ⇒ conflict; cancel() giữ giỏ', () => {
    store().startCartKind('package', 'pkg-1')
    store().addOrderingItem(item('a', 2))
    const add = jest.fn()
    expect(addWithCartKind({ kind: 'regular', quantity: 1, add })).toBe(
      'conflict',
    )
    expect(useCartKindConflictStore.getState().pending?.kind).toBe('regular')
    // Giỏ gói: "Xoá 2 ly gói" — đếm ly.
    expect(useCartKindConflictStore.getState().pending?.itemCount).toBe(2)
    useCartKindConflictStore.getState().cancel()
    expect(add).not.toHaveBeenCalled()
    expect(store().orderingData?.servicePackageSlug).toBe('pkg-1')
    expect(store().orderingData?.orderItems).toHaveLength(1)
  })

  it('CK8 confirm sang giỏ thường ⇒ gỡ slug', () => {
    store().startCartKind('package', 'pkg-1')
    store().addOrderingItem(item('a'))
    addWithCartKind({ kind: 'regular', quantity: 1, add: addItem(item('b')) })
    useCartKindConflictStore.getState().confirm()
    expect(store().orderingData?.servicePackageSlug).toBeUndefined()
    expect(store().orderingData?.orderItems.map((i) => i.slug)).toEqual(['b'])
  })

  it('CK9 giỏ trống thường đã chọn bàn: thêm món thường giữ bàn', () => {
    store().initializeOrdering()
    store().setOrderingTable({ slug: 't1', name: 'Bàn 1' } as never)
    expect(
      addWithCartKind({
        kind: 'regular',
        quantity: 1,
        add: addItem(item('a')),
      }),
    ).toBe('added')
    expect(store().orderingData?.table).toBe('t1')
  })

  it('CK10 giỏ trống còn slug gói: thêm món thường gỡ slug', () => {
    store().startCartKind('package', 'pkg-1')
    addWithCartKind({ kind: 'regular', quantity: 1, add: addItem(item('a')) })
    expect(store().orderingData?.servicePackageSlug).toBeUndefined()
    expect(store().orderingData?.orderItems).toHaveLength(1)
  })

  it('CK11 giỏ trống + gói mà số lượng vượt số ly còn lại ⇒ overLimit', () => {
    const add = jest.fn()
    expect(
      addWithCartKind({
        kind: 'package',
        packageSlug: 'pkg-1',
        remainingToday: 1,
        quantity: 2,
        add,
      }),
    ).toBe('overLimit')
    expect(add).not.toHaveBeenCalled()
  })
})

describe('addWithCartKind — giỏ gói cũ / giỏ trống', () => {
  it('CK12 giỏ gói của gói khác (cũ) ⇒ bắt đầu lại với gói mới, không hỏi', () => {
    store().startCartKind('package', 'pkg-old')
    store().addOrderingItem(item('a', 2))
    const r = addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 1,
      quantity: 1,
      add: addItem(item('b')),
    })
    expect(r).toBe('added')
    expect(useCartKindConflictStore.getState().pending).toBeNull()
    expect(store().orderingData?.servicePackageSlug).toBe('pkg-1')
    expect(store().orderingData?.orderItems.map((i) => i.slug)).toEqual(['b'])
  })

  it('CK13 giỏ trống đã mang slug gói, đang giao hàng + voucher ⇒ tại bàn, bỏ voucher', () => {
    store().startCartKind('package', 'pkg-1')
    store().setOrderingType(OrderTypeEnum.DELIVERY)
    store().setOrderingVoucher({ slug: 'v1' } as IVoucher)
    addWithCartKind({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 3,
      quantity: 1,
      add: addItem(item('a')),
    })
    const d = store().orderingData
    expect(d?.type).toBe(OrderTypeEnum.AT_TABLE)
    expect(d?.voucher).toBeNull()
    expect(d?.servicePackageSlug).toBe('pkg-1')
    expect(d?.orderItems).toHaveLength(1)
  })

  it('CK14 hôm nay còn 0 ly ⇒ toast "đã dùng đủ", không "còn 0 ly"', () => {
    expect(
      addWithCartKind({
        kind: 'package',
        packageSlug: 'pkg-1',
        remainingToday: 0,
        quantity: 1,
        add: jest.fn(),
      }),
    ).toBe('overLimit')
    expect(mockToast).toHaveBeenCalledWith(
      'toast.servicePackage.dailyLimitReached:undefined',
      'warning',
    )
  })
})

describe('buildPackageOrderItem', () => {
  const variant = (slug: string, price: number, size: string) =>
    ({ slug, price, size: { name: size } }) as IProductVariant
  const menuItem = {
    slug: 'mi-1',
    promotion: null,
    product: {
      slug: 'p-1',
      name: 'Trà đào',
      image: 'img',
      description: '',
      isLimit: false,
      isGift: false,
      variants: [variant('v-s', 30000, 'S'), variant('v-m', 35000, 'M')],
    },
  } as unknown as IMenuItem
  const pkgWith = (items: ICustomerServicePackage['items']) =>
    ({ slug: 'pkg-1', items }) as ICustomerServicePackage

  it('BP1 gói chỉ size M ⇒ variant M', () => {
    const pkg = pkgWith([
      { slug: 'i1', product: { slug: 'p-1' }, variant: { slug: 'v-m' } },
    ])
    const r = buildPackageOrderItem(menuItem, pkg)
    expect(r?.variant.slug).toBe('v-m')
    expect(r?.size).toBe('M')
    expect(r?.originalPrice).toBe(35000)
    expect(r?.quantity).toBe(1)
    expect(r?.productSlug).toBe('p-1')
  })

  it('BP2 gói không ghi size ⇒ size rẻ nhất', () => {
    const pkg = pkgWith([{ slug: 'i1', product: { slug: 'p-1' } }])
    expect(buildPackageOrderItem(menuItem, pkg)?.variant.slug).toBe('v-s')
  })

  it('BP4 gói chỉ size M ⇒ allVariants chỉ còn size M', () => {
    const pkg = pkgWith([
      { slug: 'i1', product: { slug: 'p-1' }, variant: { slug: 'v-m' } },
    ])
    const r = buildPackageOrderItem(menuItem, pkg)
    expect(r?.allVariants?.map((v) => v.slug)).toEqual(['v-m'])
  })

  it('BP5 gói không ghi size ⇒ allVariants giữ mọi size', () => {
    const pkg = pkgWith([{ slug: 'i1', product: { slug: 'p-1' } }])
    const r = buildPackageOrderItem(menuItem, pkg)
    expect(r?.allVariants?.map((v) => v.slug)).toEqual(['v-s', 'v-m'])
  })

  it('BP3 món không thuộc gói ⇒ null', () => {
    const pkg = pkgWith([{ slug: 'i1', product: { slug: 'p-2' } }])
    expect(buildPackageOrderItem(menuItem, pkg)).toBeNull()
  })
})
