// Sheet xác nhận (spec 5.4): loại đơn, thẻ × số lượng, xu nhận / người nhận,
// tổng thanh toán, ghi chú QR 15 phút; "Đặt và lấy mã QR".
import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import i18n from '@/i18n'

import { CardOrderConfirmSheet } from '@/components/gift-card/buy/card-order-confirm-sheet'

jest.mock('@gorhom/bottom-sheet', () => ({
  // Vẽ cả chân sheet (footerComponent) — nút Huỷ / Đặt nằm ở đó
  BottomSheetModal: ({
    children,
    footerComponent,
  }: {
    children: ReactNode
    footerComponent?: (p: object) => ReactNode
  }) => [children, footerComponent?.({})],
  BottomSheetScrollView: ({ children }: { children: ReactNode }) => children,
  BottomSheetBackdrop: () => null,
  BottomSheetFooter: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

const base = {
  visible: true,
  onDismiss: jest.fn(),
  typeLabel: 'Tặng qua số điện thoại',
  cardTitle: 'Thẻ 200k',
  unitPrice: 200000,
  qty: 3,
  total: 600000,
  submitting: false,
  onSubmit: jest.fn(),
}

it('tóm tắt đơn tặng: loại, thẻ × số lượng, người nhận, tổng, ghi chú QR', () => {
  render(
    <CardOrderConfirmSheet
      {...base}
      recipients={[
        {
          name: 'Lê Văn An',
          phone: '0912345678',
          quantity: 2,
          message: 'Chúc vui',
        },
        { name: '', phone: '0384940597', quantity: 1 },
      ]}
    />,
  )
  expect(screen.getByText('Xác nhận mua thẻ')).toBeTruthy()
  expect(screen.getByText('Tặng qua số điện thoại')).toBeTruthy()
  expect(screen.getByText('Thẻ 200k × 3')).toBeTruthy()
  expect(screen.getByText('Lê Văn An')).toBeTruthy()
  expect(screen.getByText('03•• ••• 597')).toBeTruthy()
  expect(screen.getByText('“Chúc vui”')).toBeTruthy()
  expect(screen.getByText('600.000 đ')).toBeTruthy()
  expect(screen.getByText(/có 15 phút để chuyển khoản/)).toBeTruthy()
})

it('nạp cho mình: hiện xu vào ví', () => {
  render(
    <CardOrderConfirmSheet
      {...base}
      typeLabel="Mua thẻ quà cho tôi"
      coins={600000}
    />,
  )
  expect(screen.getByText('+600.000')).toBeTruthy()
})

it('đặt: gọi onSubmit; đang gửi thì không gọi lại', () => {
  const onSubmit = jest.fn()
  const { rerender } = render(
    <CardOrderConfirmSheet {...base} onSubmit={onSubmit} />,
  )
  fireEvent.press(screen.getByText('Đặt và lấy mã QR'))
  expect(onSubmit).toHaveBeenCalledTimes(1)
  rerender(<CardOrderConfirmSheet {...base} onSubmit={onSubmit} submitting />)
  fireEvent.press(screen.getByTestId('confirm-place'))
  expect(onSubmit).toHaveBeenCalledTimes(1)
})
