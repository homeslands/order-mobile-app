// Thẻ số dư gradient dùng chung — tab ví, ví xu đầy đủ, điểm tích luỹ.
import { fireEvent, render, screen } from '@testing-library/react-native'

import i18n from '@/i18n'

import { BalanceHeroCard } from '@/components/ui/balance-hero-card'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

const base = {
  label: 'Điểm tích luỹ',
  unit: 'điểm',
  hint: '1 điểm = 1đ khi thanh toán đơn',
  toggleLabel: 'Ẩn / hiện số dư',
  loading: false,
  error: false,
  onRetry: jest.fn(),
}

it('nhãn, số, đơn vị, dòng gợi ý', () => {
  render(<BalanceHeroCard {...base} value={1240} />)
  expect(screen.getByText('Điểm tích luỹ')).toBeTruthy()
  expect(screen.getByText('1.240')).toBeTruthy()
  expect(screen.getByText('điểm')).toBeTruthy()
  expect(screen.getByText('1 điểm = 1đ khi thanh toán đơn')).toBeTruthy()
})

it('ẩn / hiện số', () => {
  render(<BalanceHeroCard {...base} value={1240} />)
  fireEvent.press(screen.getByLabelText('Ẩn / hiện số dư'))
  expect(screen.queryByText('1.240')).toBeNull()
  expect(screen.getByText('••••••')).toBeTruthy()
})

it('lỗi chưa có số: "—" + Thử lại', () => {
  const onRetry = jest.fn()
  render(<BalanceHeroCard {...base} error onRetry={onRetry} />)
  expect(screen.getByText('—')).toBeTruthy()
  fireEvent.press(screen.getByText('Thử lại'))
  expect(onRetry).toHaveBeenCalled()
})
