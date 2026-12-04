// Số dư ở màn lịch sử xu / điểm: một dòng gọn (Trang chủ đã có thẻ ví to) —
// nhãn trái, số + đơn vị phải; chưa có số: khung chờ / "—" + Thử lại, không 0.
import { fireEvent, render, screen } from '@testing-library/react-native'

import { BalanceSummaryRow } from '@/components/ui/balance-summary-row'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

const base = {
  label: 'Số dư xu',
  unit: 'xu',
  retryLabel: 'Thử lại',
  isDark: false,
  onRetry: jest.fn(),
}

it('có số: nhãn + số + đơn vị trên một dòng', () => {
  render(
    <BalanceSummaryRow
      {...base}
      value={255200}
      loading={false}
      error={false}
    />,
  )
  expect(screen.getByText('Số dư xu')).toBeTruthy()
  expect(screen.getByText('255.200')).toBeTruthy()
  expect(screen.getByText('xu')).toBeTruthy()
})

it('đang tải: khung chờ, không hiện 0', () => {
  render(
    <BalanceSummaryRow {...base} value={undefined} loading error={false} />,
  )
  expect(screen.getByTestId('balance-summary-skeleton')).toBeTruthy()
  expect(screen.queryByText('0')).toBeNull()
})

it('lỗi: "—" + Thử lại', () => {
  const onRetry = jest.fn()
  render(
    <BalanceSummaryRow
      {...base}
      onRetry={onRetry}
      value={undefined}
      loading={false}
      error
    />,
  )
  expect(screen.getByText('—')).toBeTruthy()
  fireEvent.press(screen.getByText('Thử lại'))
  expect(onRetry).toHaveBeenCalled()
})
