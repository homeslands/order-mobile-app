// Luồng thẻ quà: tiền là "xu" / "coins", không phải "điểm" / "points".
// "Điểm tích lũy" là thứ khác (cộng theo giá trị đơn) — gọi lẫn làm khách
// tưởng mua thẻ được cộng điểm tích lũy.
import * as fs from 'fs'
import * as path from 'path'

import enGc from '@/i18n/en/gift-card.json'
import enPayment from '@/i18n/en/payment.json'
import enProfile from '@/i18n/en/profile.json'
import viGc from '@/i18n/vi/gift-card.json'

const get = (o: unknown, p: string): unknown =>
  p
    .split('.')
    .reduce<unknown>(
      (a, k) => (a as Record<string, unknown> | undefined)?.[k],
      o,
    )

// Key đang dùng trong luồng thẻ (kiểm kê 2026-12-02, mục A)
const KEYS = [
  'list.item.points',
  'detail.redeemNow',
  'typeSelector.self.description',
  'checkout.totalPoints',
  'checkout.confirm.pointsEarned',
  'redeem.submitButton',
  'redeem.success.title',
  'redeem.success.subtitle',
  'redeem.success.pointsLabel',
  'redeem.success.pointsValue',
  'orderSuccess.info.points',
  'orderSuccess.info.pointsValue',
  'orderSuccess.buyHint',
  'selectedSheet.pointsPerCard',
  'selectedSheet.pointsEarned',
  'payment.pointsPerCard',
  'payment.pointsValue',
]

// Bỏ tên biến {{…}} trước khi kiểm — "{{points}}" là tên biến, không hiện ra
const shown = (v: unknown) => String(v).replace(/\{\{[^}]*\}\}/g, '')

it.each(KEYS)('giftCard %s không gọi xu là điểm / points', (k) => {
  expect(shown(get(viGc, k))).not.toMatch(/điểm/i)
  expect(shown(get(enGc, k))).not.toMatch(/\bpoints?\b/i)
})

it('có key chung "{{amount}} xu" / "{{amount}} coins"', () => {
  expect(get(viGc, 'common.coinsAmount')).toBe('{{amount}} xu')
  expect(get(enGc, 'common.coinsAmount')).toBe('{{amount}} coins')
})

it('tiêu đề hub / trả bằng xu tiếng Anh không dùng "Points"', () => {
  expect(enProfile.profile.giftCard.title).not.toMatch(/points/i)
  expect(enPayment.qrGenerate.title).not.toMatch(/points/i)
})

it.each([
  // Đợt 3: giỏ thẻ / checkout cũ đã bỏ — kiểm màn Nạp xu / Tặng xu thay thế
  'app/gift-card/buy.tsx',
  'components/gift-card/buy/card-order-confirm-sheet.tsx',
  'components/gift-card/buy/buy-footer.tsx',
  'components/gift-card/gift-card-detail-sheet.tsx',
  'app/payment/payment-summary-card.tsx',
])('%s không có chữ "điểm" / " xu" viết cứng', (rel) => {
  const src = fs
    .readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\{\{[^}]*\}\}/g, '')
  expect(src).not.toMatch(/\}\s*điểm|['"`]\s*điểm|\}\s*xu\b/)
})

it('tin nhắn báo người nhận không chỉ tới tab Thẻ quà (đợt 1 tab chưa có số dư)', () => {
  expect(get(viGc, 'orderDetail.notifyMessage')).not.toMatch(/Thẻ quà/)
  expect(get(enGc, 'orderDetail.notifyMessage')).not.toMatch(/Gift Cards?/)
  expect(get(viGc, 'orderDetail.notifyMessage')).toMatch(/số xu/)
  expect(get(enGc, 'orderDetail.notifyMessage')).toMatch(/your coins/)
})
