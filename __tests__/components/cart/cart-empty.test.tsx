// Giỏ trống: nút "Xem thực đơn" phải chuyển sang tab Thực đơn. Trước dùng
// router.replace('/(tabs)/menu') — replace giữa hai tab bị bộ điều hướng tab
// bỏ qua (bấm không có gì xảy ra). Chuyển tab trong app dùng navigate.
import * as fs from 'fs'
import * as path from 'path'

import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { CartEmpty } from '@/components/cart/cart-empty'
import { txIconTone } from '@/components/ui/recent-list-section'
import { colors } from '@/constants'

const mockNavigate = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { navigate: (...a: unknown[]) => mockNavigate(...a) },
}))

beforeEach(() => jest.clearAllMocks())

it('bấm "Xem thực đơn" chuyển sang tab Thực đơn bằng navigate', () => {
  render(
    <CartEmpty
      isDark={false}
      browseLabel="Xem thực đơn"
      emptyText="Giỏ hàng trống"
      hintText="Thêm món từ thực đơn để đặt hàng"
    />,
  )
  fireEvent.press(screen.getByText('Xem thực đơn'))
  expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/menu')
})

it('giỏ trống không còn replace sang tab', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../../components/cart/cart-content.tsx'),
    'utf-8',
  )
  expect(src).not.toMatch(/router\.replace\('\/\(tabs\)\/menu'\)/)
})

// Bản gọn đã duyệt: vòng icon trung tính 56, tiêu đề 18, một dòng mô tả, nút
// màu chính cao 48 bo tròn như chân màn khác
describe('giao diện gọn', () => {
  const setup = (isDark = false) =>
    render(
      <CartEmpty
        isDark={isDark}
        browseLabel="Xem thực đơn"
        emptyText="Giỏ hàng trống"
        hintText="Thêm món từ thực đơn để đặt hàng"
      />,
    )
  const flat = (id: string) =>
    StyleSheet.flatten(screen.getByTestId(id).props.style)

  it('vòng icon trung tính 56', () => {
    setup()
    const dot = flat('cart-empty-icon')
    expect(dot.width).toBe(56)
    expect(dot.backgroundColor).toBe(txIconTone(false).bg)
  })

  it('tiêu đề 18 + một dòng mô tả', () => {
    setup()
    expect(
      StyleSheet.flatten(screen.getByText('Giỏ hàng trống').props.style)
        .fontSize,
    ).toBe(18)
    expect(screen.getByText('Thêm món từ thực đơn để đặt hàng')).toBeTruthy()
  })

  it('nút màu chính, cao 48, bo tròn', () => {
    setup(true)
    const btn = flat('cart-empty-browse')
    expect(btn.minHeight).toBe(48)
    expect(btn.borderRadius).toBe(9999)
    expect(btn.backgroundColor).toBe(colors.primary.dark)
  })

  it('không hex / fontWeight trong file', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../../components/cart/cart-empty.tsx'),
      'utf-8',
    )
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
    expect(src).not.toMatch(/fontWeight/)
  })
})

// Nút quay lại ở header giỏ, khi không còn màn để lùi: cũng phải chuyển tab
// bằng navigate (replace giữa hai tab bị bỏ qua)
it('quay lại khi không còn màn: chuyển tab Thực đơn bằng navigate', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../../app/(tabs)/cart.tsx'),
    'utf-8',
  )
  expect(src).not.toMatch(/router\.replace\(TAB_ROUTES\.MENU\)/)
  expect(src).toMatch(/navigateNative\.navigate\(TAB_ROUTES\.MENU\)/)
})
