// BE không gửi SMS cho người được tặng và không có API gửi lại SMS — app đang
// gọi POST /card-order/{slug}/resend-sms/{id}, route không tồn tại. Gỡ hết.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')

it('API thẻ không còn gọi gửi lại SMS', () => {
  expect(read('api/card-order.ts')).not.toMatch(/resend-sms|resendGiftCardSms/)
})

it('không còn hook gửi lại SMS', () => {
  expect(read('hooks/use-card-order.ts')).not.toMatch(/useResendGiftCardSms/)
  expect(read('hooks/index.ts')).not.toMatch(/useResendGiftCardSms/)
})

it('màn kết quả đơn không còn nút gửi lại SMS', () => {
  const src = read('app/gift-card/order-success/[slug].tsx')
  expect(src).not.toMatch(/resendSms|onResend|resendingId/)
})

it.each(['vi', 'en'])('chuỗi dịch thẻ quà (%s) không nhắc SMS', (lang) => {
  expect(read(`i18n/${lang}/gift-card.json`)).not.toMatch(/\bsms\b/i)
})
