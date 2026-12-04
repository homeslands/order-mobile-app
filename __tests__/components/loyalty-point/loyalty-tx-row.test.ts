// Giao dịch điểm tích luỹ → dòng danh sách dùng chung (màn điểm tích luỹ),
// cùng kiểu với giao dịch xu.
import { loyaltyTxToRow } from '@/components/loyalty-point/loyalty-tx-row'
import { colors } from '@/constants'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

const LABELS: Record<string, string> = {
  'profile.points.add': 'Tích lũy',
  'profile.points.use': 'Sử dụng',
  'profile.points.reserve': 'Tạm giữ',
  'profile.points.refund': 'Hoàn lại',
  'profile.points.pendingStatus': 'Chờ xử lý',
}
const t = (k: string) => LABELS[k] ?? k
const tx = (type: string, points: number, status?: string) =>
  ({
    id: 'x',
    slug: `s-${type}`,
    type,
    status,
    points,
    lastPoints: 0,
    orderSlug: 'o1',
    date: '2026-08-14T19:40:00',
  }) as never

it('tích luỹ: + xanh, nhãn loại, giờ · ngày', () => {
  const onPress = jest.fn()
  const item = tx('add', 1240)
  const row = loyaltyTxToRow(item, { isDark: false, t, onPress })
  expect(row.title).toBe('Tích lũy')
  expect(row.value).toBe('+1.240')
  expect(row.valueColor).toBe(colors.success.solid)
  expect(row.subtitle).toBe('19:40 · 14/08/2026')
  row.onPress()
  expect(onPress).toHaveBeenCalledWith(item)
})

it('sử dụng / tạm giữ: dấu −; hoàn lại: +', () => {
  const o = { isDark: false, t, onPress: jest.fn() }
  expect(loyaltyTxToRow(tx('use', 500), o).value).toBe('−500')
  expect(loyaltyTxToRow(tx('reserve', 300), o).value).toBe('−300')
  expect(loyaltyTxToRow(tx('refund', 200), o).value).toBe('+200')
})

it('đang chờ xử lý: chú thích dưới số điểm', () => {
  const row = loyaltyTxToRow(tx('reserve', 300, 'PENDING'), {
    isDark: false,
    t,
    onPress: jest.fn(),
  })
  expect(row.caption).toBe('Chờ xử lý')
})
