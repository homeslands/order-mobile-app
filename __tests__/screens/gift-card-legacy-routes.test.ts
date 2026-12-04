// Lối cũ trỏ tab Thẻ quà (sắp bỏ) về Trang chủ (spec remove-gift-card-tab
// 4.3). Màn ở root stack về tab bằng dismissTo — không replace (replace sang
// tab bị bỏ qua / dựng thêm bộ tab).
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')

it('hub cũ về Trang chủ', () => {
  const src = read('app/profile/gift-card-hub.tsx')
  expect(src).toMatch(/dismissTo\(\s*'\/\(tabs\)\/home'/)
  expect(src).not.toMatch(/\(tabs\)\/gift-card/)
})

it('thanh toán thành công: "Về trang chủ", không replace tab', () => {
  const src = read('app/gift-card/checkout/[slug].tsx')
  expect(src).toMatch(/t\('payment\.goHome'\)/)
  expect(src).toMatch(/dismissTo\(\s*'\/\(tabs\)\/home'/)
  expect(src).not.toMatch(/TAB_ROUTES\.GIFT_CARD/)
  expect(src).not.toMatch(/payment\.buyMore/)
})

it('chuỗi "Về trang chủ" có vi + en', () => {
  for (const lang of ['vi', 'en']) {
    const gc = JSON.parse(read(`i18n/${lang}/gift-card.json`))
    expect(gc.payment.goHome).toBeTruthy()
  }
})
