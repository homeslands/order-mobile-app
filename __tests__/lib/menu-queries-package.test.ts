// Nguồn "Gói của tôi" ở Menu: request chỉ gồm chi nhánh, ngày và hai tham số
// gói (bỏ danh mục / tên / giá / mới / bán chạy), khoá cache tách khỏi menu
// thường. Lỗi gói hết hạn / hết ly / không còn ⇒ quay về "Tất cả".
import type { IMenuFilter } from '@/types'
import {
  catalogMenuQueryOptions,
  menuRequestForFilter,
  packageMenuGoneCode,
} from '@/lib/menu-queries'

afterEach(() => {
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

const filter = {
  date: '2026-12-22',
  catalog: 'ca-phe',
  productName: 'sua',
  minPrice: 10_000,
  maxPrice: 50_000,
  isNewProduct: true,
  isTopSell: true,
} as unknown as IMenuFilter

it('MP1 có slug gói ⇒ request đúng bốn trường', () => {
  const req = menuRequestForFilter(filter, 'b1', 'pk1')
  const defined = Object.fromEntries(
    Object.entries(req).filter(([, v]) => v !== undefined),
  )
  expect(defined).toEqual({
    branch: 'b1',
    date: '2026-12-22',
    isServicePackageMenu: true,
    customerServicePackageSlug: 'pk1',
  })
})

it('MP2 khoá menu gói khác khoá menu thường', () => {
  const plain = menuRequestForFilter(
    { date: '2026-12-22' } as IMenuFilter,
    'b1',
  )
  const pkg = menuRequestForFilter(filter, 'b1', 'pk1')
  expect(JSON.stringify(['specific-menu', pkg])).not.toBe(
    JSON.stringify(['specific-menu', plain]),
  )
  expect(
    JSON.stringify(catalogMenuQueryOptions(true, plain, 'c1').queryKey),
  ).not.toContain('isServicePackageMenu')
})

it('MP3 không slug ⇒ giữ nguyên như cũ', () => {
  const req = menuRequestForFilter(filter, 'b1')
  expect(req).toEqual({
    date: '2026-12-22',
    branch: 'b1',
    catalog: 'ca-phe',
    productName: 'sua',
    minPrice: 10_000,
    maxPrice: 50_000,
    slug: undefined,
    isNewProduct: true,
    isTopSell: true,
  })
  expect(req).not.toHaveProperty('isServicePackageMenu')
})

it('MP4 lỗi gói hết hạn / hết ly / không tìm thấy ⇒ trả mã; lỗi khác ⇒ null', () => {
  const err = (code: number) => ({ response: { data: { statusCode: code } } })
  expect(packageMenuGoneCode(err(161202))).toBe(161202)
  expect(packageMenuGoneCode(err(161203))).toBe(161203)
  expect(packageMenuGoneCode(err(161210))).toBe(161210)
  expect(packageMenuGoneCode(err(500))).toBeNull()
  expect(packageMenuGoneCode(null)).toBeNull()
})
