// Ví xu: chọn đơn chờ thanh toán để nổi banner, đếm ngược thời hạn 15 phút
// tính từ orderDate (như màn thanh toán / BE).
import {
  CARD_ORDER_PAY_WINDOW_MS,
  formatRemaining,
  pickPendingOrder,
} from '@/utils/wallet-tab'

const NOW = Date.parse('2026-12-02T10:00:00Z')
const at = (minAgo: number) => new Date(NOW - minAgo * 60_000).toISOString()
const order = (
  slug: string,
  minAgo: number | null,
  status = 'pending',
  paymentStatus?: string,
) => ({
  slug,
  status,
  paymentStatus: paymentStatus as string,
  orderDate: minAgo === null ? '' : at(minAgo),
  cardTitle: `Thẻ ${slug}`,
  cardPoint: 20_000,
  cardImage: '',
})

it('thời hạn 15 phút', () => {
  expect(CARD_ORDER_PAY_WINDOW_MS).toBe(15 * 60_000)
})

it('chọn đơn chờ hết hạn sớm nhất, đếm các đơn còn hạn khác', () => {
  const pick = pickPendingOrder(
    [order('a', 2), order('b', 10), order('c', 5)],
    NOW,
  )
  expect(pick?.order.slug).toBe('b')
  expect(pick?.remainingMs).toBe(5 * 60_000)
  expect(pick?.others).toBe(2)
})

it('bỏ đơn quá hạn (BE chưa kịp đổi trạng thái), đã trả, đã huỷ, thiếu ngày', () => {
  expect(
    pickPendingOrder(
      [
        order('old', 16),
        order('edge', 15),
        order('paid', 1, 'completed'),
        order('cancel', 1, 'cancelled'),
        order('nodate', null),
      ],
      NOW,
    ),
  ).toBeNull()
})

it('trạng thái chữ hoa / chỉ có paymentStatus vẫn nhận', () => {
  expect(pickPendingOrder([order('u', 1, 'PENDING')], NOW)?.order.slug).toBe(
    'u',
  )
  expect(
    pickPendingOrder([order('p', 1, '', 'pending')], NOW)?.order.slug,
  ).toBe('p')
})

it('không có đơn nào → null', () => {
  expect(pickPendingOrder([], NOW)).toBeNull()
})

it('định dạng m:ss, hết giờ / âm → 0:00', () => {
  expect(formatRemaining(750_000)).toBe('12:30')
  expect(formatRemaining(59_000)).toBe('0:59')
  expect(formatRemaining(59_400)).toBe('1:00')
  expect(formatRemaining(0)).toBe('0:00')
  expect(formatRemaining(-1)).toBe('0:00')
})
