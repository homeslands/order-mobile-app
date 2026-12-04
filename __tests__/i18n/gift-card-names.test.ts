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
  ['gift-card', 'payment.buyMore', 'Mua thẻ', 'Buy card'],
  // Đợt 3 (spec mục 10): "Nạp thẻ" dễ nhầm với "Nạp xu cho tôi" → "Nhập mã"
  ['gift-card', 'hub.redeem', 'Nhập mã', 'Enter code'],
  ['gift-card', 'redeem.title', 'Nhập mã', 'Enter code'],
  ['home', 'home.actions.giftCardRedeem', 'Nhập mã', 'Enter code'],
  ['gift-card', 'wallet.topUp', 'Nạp xu', 'Top up coins'],
  ['gift-card', 'wallet.gift', 'Tặng xu', 'Gift coins'],
  ['gift-card', 'wallet.enterCode', 'Nhập mã', 'Enter code'],
  ['gift-card', 'typeSelector.self.label', 'Nạp xu cho tôi', 'Top up my coins'],
  [
    'gift-card',
    'checkout.confirm.typeSelf',
    'Nạp xu cho tôi',
    'Top up my coins',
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
    'Xu vào ví người nhận',
    "Coins go to the recipient's wallet",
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
  // Hub gộp vào tab ví xu (Đợt 2) — thẻ xu ở Home dẫn tới ví
  ['home', 'home.balance.coinWallet', 'Xem ví xu', 'View wallet'],
  ['gift-card', 'wallet.title', 'Thẻ quà & Xu', 'Gift Cards & Coins'],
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

it('màn Tài khoản cũ không còn hiện key thô "myCoins" hay chữ viết cứng', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/profile/index.tsx'),
    'utf-8',
  )
  expect(src).not.toMatch(/t\('myCoins'\)/)
  expect(src).not.toMatch(/label: 'Thẻ quà tặng'/)
  expect(src).toMatch(/t\('profile\.myCoins'\)/)
  expect(src).toMatch(/t\('profile\.giftCard\.myCards'\)/)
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
