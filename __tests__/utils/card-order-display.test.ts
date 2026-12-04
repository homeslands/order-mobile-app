// Hiển thị đơn mua thẻ: trạng thái hoa / thường lẫn lộn ("pending", "fail"),
// đơn huỷ không được hiện như đã trừ tiền, tên đã lưu "null …" ở BE.
import type { TFunction } from 'i18next'

import { GiftCardType } from '@/constants'
import {
  buildGiftNotifyMessage,
  canNotifyRecipients,
  cardOrderAmountSign,
  cleanPersonName,
  personLabel,
  isCardOrderPending,
  isCardOrderUncharged,
  normalizeCardOrderStatus,
} from '@/utils/card-order-display'

it.each([
  ['pending', 'PENDING'],
  ['PENDING', 'PENDING'],
  ['fail', 'FAILED'],
  ['FAILED', 'FAILED'],
  ['cancelled', 'CANCELLED'],
  ['completed', 'COMPLETED'],
  ['paid', 'COMPLETED'],
  [undefined, 'UNKNOWN'],
])('normalize %s → %s', (input, out) => {
  expect(normalizeCardOrderStatus(input)).toBe(out)
})

it('chỉ đơn đã trả mới có dấu trừ', () => {
  expect(cardOrderAmountSign('completed')).toBe('-')
  for (const s of ['pending', 'cancelled', 'fail']) {
    expect(cardOrderAmountSign(s)).toBe('')
  }
})

it('chưa trừ tiền: huỷ / thất bại (không phải chờ hay đã trả)', () => {
  expect(isCardOrderUncharged('cancelled')).toBe(true)
  expect(isCardOrderUncharged('fail')).toBe(true)
  expect(isCardOrderUncharged('completed')).toBe(false)
  expect(isCardOrderUncharged('pending')).toBe(false)
})

it('đơn chờ nhận ra cả chữ hoa', () => {
  expect(isCardOrderPending('PENDING')).toBe(true)
  expect(isCardOrderPending('pending')).toBe(true)
  expect(isCardOrderPending('completed')).toBe(false)
})

it('báo người nhận: chỉ đơn tặng đã trả', () => {
  expect(
    canNotifyRecipients({
      type: GiftCardType.GIFT,
      paymentStatus: 'completed',
    }),
  ).toBe(true)
  expect(
    canNotifyRecipients({ type: GiftCardType.GIFT, paymentStatus: 'pending' }),
  ).toBe(false)
  expect(
    canNotifyRecipients({
      type: GiftCardType.SELF,
      paymentStatus: 'completed',
    }),
  ).toBe(false)
})

it('tên không còn "null" / "undefined"', () => {
  expect(cleanPersonName('null Tét')).toBe('Tét')
  expect(cleanPersonName('  Minh  undefined Anh ')).toBe('Minh Anh')
  expect(cleanPersonName(null)).toBe('')
  expect(cleanPersonName(undefined)).toBe('')
})

it('tin nhắn báo người nhận có người gửi, số xu, lời nhắn', () => {
  const t = ((k: string, o: Record<string, unknown>) =>
    `${k}|${JSON.stringify(o)}`) as unknown as TFunction
  const m = buildGiftNotifyMessage(
    { senderName: 'An', coins: 200000, message: 'Chúc mừng' },
    t,
  )
  expect(m).toContain('orderDetail.notifyMessage')
  expect(m).toContain('200.000')
  expect(m).toContain('An')
  expect(m).toContain('Chúc mừng')
})

it('không có lời nhắn thì không thêm phần lời nhắn', () => {
  const t = ((k: string) => k) as unknown as TFunction
  expect(
    buildGiftNotifyMessage({ senderName: 'An', coins: 1000 }, t),
  ).not.toContain('notifyMessageNote')
})

it('tên người gửi trống thì dùng số điện thoại', () => {
  expect(personLabel('null null', '0912345678')).toBe('0912345678')
  expect(personLabel('Minh Anh', '0912345678')).toBe('Minh Anh')
  expect(personLabel(undefined, undefined)).toBe('')
})
