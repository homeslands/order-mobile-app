// Giao dịch xu → dòng danh sách dùng chung (giao dịch gần đây ở tab ví, ví
// xu đầy đủ).
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coffee,
  Gift,
  Sparkles,
  Wallet,
} from 'lucide-react-native'

import { coinTxLook, coinTxToRow } from '@/components/coin/coin-tx-row'
import { colors } from '@/constants'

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

// Kiểu ví / ngân hàng: icon theo NGUỒN giao dịch, vòng icon trung tính (do
// khối dòng vẽ); chỉ tiền vào có màu xanh, tiền ra màu chữ thường (không đỏ)
describe('coinTxLook — icon theo nguồn, chỉ tiền vào màu xanh', () => {
  it.each([
    ['out', 'order', Coffee],
    ['in', 'gift-card', Gift],
    ['in', 'card-order', Wallet],
    ['in', 'campaign', Sparkles],
    ['in', 'lạ', ArrowDownLeft],
    ['out', 'lạ', ArrowUpRight],
  ])('%s · %s', (type, objectType, Icon) => {
    expect(coinTxLook({ type, objectType }, false).Icon).toBe(Icon)
  })

  it('vào: xanh; ra: màu chữ thường', () => {
    const inL = coinTxLook({ type: 'in', objectType: 'gift-card' }, false)
    const outL = coinTxLook({ type: 'out', objectType: 'order' }, false)
    const outD = coinTxLook({ type: 'out', objectType: 'order' }, true)
    expect(inL.color).toBe(colors.success.solid)
    expect(coinTxLook({ type: 'in', objectType: 'x' }, true).color).toBe(
      colors.success.dark,
    )
    expect(outL.color).toBe(colors.foreground.light)
    expect(outD.color).toBe(colors.foreground.dark)
  })
})
