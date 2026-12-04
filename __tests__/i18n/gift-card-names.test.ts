// Một bộ tên gọi cho luồng thẻ quà / xu (spec 2026-12-02, mục 5.1). Trước:
// cùng việc nạp thẻ có 5–6 tên ("Đổi thẻ quà tặng", "Dùng thẻ", "Nạp điểm"…).
import * as fs from 'fs'
import * as path from 'path'

const load = (lang: 'vi' | 'en', file: string): unknown =>
  JSON.parse(
    fs.readFileSync(
      path.resolve(__dirname, '../../i18n', lang, `${file}.json`),
      'utf-8',
    ),
  )
const get = (o: unknown, p: string): unknown =>
  p
    .split('.')
    .reduce<unknown>(
      (a, k) => (a as Record<string, unknown> | undefined)?.[k],
      o,
    )

const ROWS: [file: string, key: string, vi: string, en: string][] = [
  ['gift-card', 'hub.buy', 'Mua thẻ', 'Buy card'],
  // Tab Thẻ quà đã bỏ — nút chính màn thanh toán thành công về Trang chủ
  ['gift-card', 'payment.goHome', 'Về trang chủ', 'Back to home'],
  // Đợt 3 (spec mục 10): "Nạp thẻ" dễ nhầm với "Nạp xu cho tôi" → "Nhập mã"
  ['gift-card', 'hub.redeem', 'Nhập mã', 'Enter code'],
  ['gift-card', 'redeem.title', 'Nhập mã', 'Enter code'],
  ['home', 'home.actions.giftCardRedeem', 'Nhập mã', 'Enter code'],
  // Việc mua luôn gọi là mua / tặng THẺ QUÀ, không phải nạp / tặng xu — xem
  // khối App Review cuối file
  ['gift-card', 'wallet.topUp', 'Mua thẻ quà', 'Buy a card'],
  ['gift-card', 'wallet.gift', 'Tặng thẻ', 'Gift a card'],
  [
    'gift-card',
    'typeSelector.self.label',
    'Mua thẻ quà cho tôi',
    'Gift card for me',
  ],
  [
    'gift-card',
    'checkout.confirm.typeSelf',
    'Mua thẻ quà cho tôi',
    'Gift card for me',
  ],
  [
    'gift-card',
    'typeSelector.gift.label',
    'Tặng qua số điện thoại',
    'Gift by phone number',
  ],
  [
    'gift-card',
    'checkout.confirm.typeGift',
    'Tặng qua số điện thoại',
    'Gift by phone number',
  ],
  [
    'gift-card',
    'typeSelector.gift.description',
    'Thẻ được nạp vào tài khoản người nhận',
    "Added to the recipient's account",
  ],
  ['gift-card', 'typeSelector.buy.label', 'Mua mã thẻ', 'Buy card codes'],
  ['gift-card', 'checkout.confirm.typeBuy', 'Mua mã thẻ', 'Buy card codes'],
  [
    'gift-card',
    'typeSelector.buy.description',
    'Nhận serial + mã để tự gửi đi',
    'Get serial + code to send yourself',
  ],
  ['gift-card', 'type.self', 'Cho tôi', 'For me'],
  ['gift-card', 'type.gift', 'Tặng', 'Gift'],
  ['gift-card', 'type.buy', 'Mã thẻ', 'Card codes'],
  ['gift-card', 'orders.title', 'Đơn mua thẻ', 'Card orders'],
  // Ô QR ở Home rộng 81.8pt, nhãn en phải ≤ 12 ký tự (đo thật, xem
  // home-action-grid.test G10) — "Pay with coins" xuống hai dòng
  ['profile', 'profile.qr.coinPayment', 'Trả bằng xu', 'Pay coins'],
  ['payment', 'qrGenerate.title', 'Trả bằng xu', 'Pay with coins'],
  ['menu', 'paymentMethod.coin', 'Trả bằng xu', 'Pay with coins'],
  ['menu', 'paymentMethod.point', 'Trả bằng xu', 'Pay with coins'],
  ['profile', 'profile.giftCard.myCards', 'Thẻ của tôi', 'My cards'],
]

it.each(ROWS)('%s %s = "%s" / "%s"', (file, key, vi, en) => {
  expect(get(load('vi', file), key)).toBe(vi)
  expect(get(load('en', file), key)).toBe(en)
})

// Đơn tặng: xu vào ví NGƯỜI NHẬN — "Xu nhận được" làm người mua tưởng mình
// được cộng (thấy trên máy thật ở tóm tắt đơn và sheet xác nhận)
it('đơn tặng ghi "Người nhận được", không ghi "Xu nhận được"', () => {
  expect(get(load('vi', 'gift-card'), 'checkout.recipientsGet')).toBe(
    'Người nhận được',
  )
  expect(get(load('en', 'gift-card'), 'checkout.recipientsGet')).toBe(
    'Recipients get',
  )
  // Đợt 3: sheet xác nhận chỉ ghi "Xu nhận được" khi nạp cho mình — màn
  // Nạp xu / Tặng xu chỉ truyền số xu cho chế độ self
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/gift-card/buy.tsx'),
    'utf-8',
  )
  expect(src).toMatch(
    /coins=\{intent === 'self' \? summary\.coins : undefined\}/,
  )
})

// App Review (Guideline 3.1.1): bản trên store qua duyệt vì việc mua luôn là
// mua THẺ QUÀ để trả đồ uống thật. "Nạp xu", "ví", "top up coins", "1 xu =
// 1đ" làm xu trông như tiền ảo mua ngoài IAP, và "tặng xu" mâu thuẫn với
// Review Notes ("coins cannot be transferred between users").
it('luồng thẻ quà không gọi việc mua là nạp / tặng xu, không gọi số dư là ví', () => {
  const strings = (o: unknown): string[] =>
    typeof o === 'string'
      ? [o]
      : Object.values(o as Record<string, unknown>).flatMap(strings)
  for (const file of ['gift-card', 'home', 'profile']) {
    for (const v of strings(load('vi', file)))
      expect(v).not.toMatch(/nạp xu|tặng xu|vào ví|ví người|1 xu = /i)
    for (const v of strings(load('en', file)))
      expect(v).not.toMatch(
        /top.?up|gift coins|(your|their|recipient's) wallet|1 coin = /i,
      )
  }
})
