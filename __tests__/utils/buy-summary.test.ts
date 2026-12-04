// Tóm tắt chân màn / sheet xác nhận của Nạp xu / Tặng xu (spec 5.3).
import { buySummary } from '@/utils/buy-summary'

const card = { price: 200000, point: 200000 }

it('nạp xu cho mình: tổng tiền và số xu vào ví', () => {
  expect(
    buySummary({
      intent: 'self',
      method: 'wallet',
      card,
      qty: 3,
      recipients: [],
    }),
  ).toEqual({ key: 'self', total: 600000, cards: 3, coins: 600000 })
})

it('tặng vào ví: tổng số thẻ theo người nhận, số người', () => {
  expect(
    buySummary({
      intent: 'gift',
      method: 'wallet',
      card,
      qty: 9,
      recipients: [{ quantity: 2 }, { quantity: 1 }],
    }),
  ).toEqual({ key: 'wallet', total: 600000, cards: 3, people: 2 })
})

it('gửi mã thẻ: theo bộ đếm, không theo người nhận', () => {
  expect(
    buySummary({
      intent: 'gift',
      method: 'code',
      card,
      qty: 4,
      recipients: [{ quantity: 2 }],
    }),
  ).toEqual({ key: 'code', total: 800000, cards: 4 })
})

it('chưa chọn thẻ: tổng 0', () => {
  expect(
    buySummary({ intent: 'self', method: 'wallet', qty: 2, recipients: [] })
      .total,
  ).toBe(0)
})
