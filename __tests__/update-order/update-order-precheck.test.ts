// Kiểm trước khi lưu thay đổi đơn — như sheet xác nhận đặt đơn: món MỚI thêm
// còn bán hôm nay, loại đơn (nếu đổi) không bị khoá. Món đã có trong đơn thì
// không đụng tới (đã đặt rồi).
import * as fs from 'fs'
import * as path from 'path'

import { SystemLockFeatureChild, SystemLockFeatureType } from '@/constants'
import type { IFeatureLock, IMenuItem, IOrderItem } from '@/types'
import {
  findUnavailableNewItems,
  isOrderTypeAvailable,
} from '@/utils/update-order-precheck'

function draftItem(slug: string, productSlug: string): IOrderItem {
  return { id: slug, slug, productSlug, name: productSlug } as IOrderItem
}
function menuItem(
  productSlug: string,
  opts: {
    isLocked?: boolean
    currentStock?: number | null
    isLimit?: boolean
  } = {},
): IMenuItem {
  return {
    slug: `m-${productSlug}`,
    isLocked: opts.isLocked ?? false,
    currentStock: opts.currentStock ?? null,
    product: { slug: productSlug, isLimit: opts.isLimit ?? false },
  } as unknown as IMenuItem
}

describe('findUnavailableNewItems', () => {
  const menu = [
    menuItem('ca-phe'),
    menuItem('tra', { isLocked: true }),
    menuItem('banh', { isLimit: true, currentStock: 0 }),
  ]

  it('PC1 món mới không còn bán / bị khoá / hết hàng thì bị chỉ ra', () => {
    const items = [
      draftItem('item_1', 'ca-phe'),
      draftItem('item_2', 'tra'),
      draftItem('item_3', 'banh'),
      draftItem('item_4', 'nuoc-ep'),
    ]
    expect(findUnavailableNewItems(items, menu).map((i) => i.id)).toEqual([
      'item_2',
      'item_3',
      'item_4',
    ])
  })

  it('PC2 món đã có trong đơn (không phải món mới) thì không đụng tới', () => {
    const items = [draftItem('order-item-abc', 'tra')]
    expect(findUnavailableNewItems(items, menu)).toEqual([])
  })
})

describe('isOrderTypeAvailable', () => {
  const flags = (
    locked: Partial<Record<string, boolean>>,
    parentLocked = false,
  ) =>
    [
      {
        name: SystemLockFeatureType.CREATE_PRIVATE,
        isLocked: parentLocked,
        children: [
          SystemLockFeatureChild.AT_TABLE,
          SystemLockFeatureChild.TAKE_OUT,
          SystemLockFeatureChild.DELIVERY,
        ].map((name) => ({ name, isLocked: locked[name] ?? false })),
      },
    ] as unknown as IFeatureLock[]

  it('PC3 loại đơn bị khoá thì không dùng được', () => {
    expect(
      isOrderTypeAvailable(
        'delivery',
        flags({ [SystemLockFeatureChild.DELIVERY]: true }),
      ),
    ).toBe(false)
    expect(isOrderTypeAvailable('take-out', flags({}))).toBe(true)
  })

  it('PC4 khoá cả nhóm tạo đơn thì mọi loại đều không dùng được', () => {
    expect(isOrderTypeAvailable('at-table', flags({}, true))).toBe(false)
  })

  it('PC5 không đọc được cờ thì coi như dùng được (server vẫn kiểm lúc lưu)', () => {
    expect(isOrderTypeAvailable('at-table', [])).toBe(true)
  })
})

describe('Sheet xác nhận cập nhật đơn', () => {
  const src = fs
    .readFileSync(
      path.resolve(
        __dirname,
        '../../app/update-order/components/confirm-update-order-dialog.tsx',
      ),
      'utf-8',
    )
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

  it('PC6 bấm Lưu mở sheet ngay, kiểm chạy song song sau đó', () => {
    const prep = src.slice(src.indexOf('const openAndCheck'))
    const open = prep.indexOf('setSheetVisible(true)')
    const wait = prep.indexOf('await Promise.all')
    expect(open).toBeGreaterThan(-1)
    expect(wait).toBeGreaterThan(open)
    expect(prep).toMatch(/findUnavailableNewItems\(/)
    expect(prep).toMatch(/isOrderTypeAvailable\(/)
  })

  it('PC7 kiểm không đạt thì đóng sheet, bỏ món mới hết hàng', () => {
    const prep = src.slice(src.indexOf('const openAndCheck'))
    expect(prep).toMatch(/setSheetVisible\(false\)/)
    expect(prep).toMatch(/removeDraftItem\(/)
  })

  it('PC8 đang kiểm thì khoá nút Xác nhận, ghi "Đang kiểm tra…"', () => {
    expect(src).toMatch(/disabled=\{isSubmitting \|\| isChecking\}/)
    expect(src).toMatch(/cart\.checkingOrder/)
  })
})

afterEach(() => {
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})
