// Giao dịch xu → dòng danh sách dùng chung (giao dịch gần đây ở tab ví, ví
// xu đầy đủ).
import { coinTxToRow } from '@/components/coin/coin-tx-row'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

const t = (k: string) =>
  k === 'profile.coin.txLabel.giftCardRedeem' ? 'Nạp thẻ quà tặng' : k

it('nhận: dấu +, nhãn theo loại, giờ · ngày', () => {
  const onPress = jest.fn()
  const item = {
    slug: 't1',
    type: 'in',
    objectType: 'gift-card',
    points: 500000,
    desc: 'mô tả BE',
    createdAt: '2026-08-02T09:12:00',
  } as never
  const row = coinTxToRow(item, { isDark: false, t, onPress })
  expect(row.title).toBe('Nạp thẻ quà tặng')
  expect(row.value).toBe('+500.000')
  expect(row.subtitle).toBe('09:12 · 02/08/2026')
  row.onPress()
  expect(onPress).toHaveBeenCalledWith(item)
})

it('dùng: dấu −, loại lạ thì dùng mô tả BE', () => {
  const row = coinTxToRow(
    {
      slug: 't2',
      type: 'out',
      objectType: 'lạ',
      points: 88000,
      desc: 'Khác',
    } as never,
    { isDark: false, t, onPress: jest.fn() },
  )
  expect(row.value).toBe('−88.000')
  expect(row.title).toBe('Khác')
})
