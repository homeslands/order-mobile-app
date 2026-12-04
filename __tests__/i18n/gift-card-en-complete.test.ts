// App để tiếng Anh: không còn chữ Việt trong luồng thẻ quà (i18n rơi về 'vi'
// khi key thiếu bản en — "NGƯỜI GỬI", lời lưu ý…), số ít / nhiều đúng.
import * as fs from 'fs'
import * as path from 'path'

import enGc from '@/i18n/en/gift-card.json'
import enMenu from '@/i18n/en/menu.json'
import viGc from '@/i18n/vi/gift-card.json'

type Json = Record<string, unknown>
const leaves = (o: Json, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? leaves(v as Json, `${p}${k}.`) : [p + k],
  )
const get = (o: unknown, p: string): unknown =>
  p.split('.').reduce<unknown>((a, k) => (a as Json | undefined)?.[k], o)
const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')

it('mọi key vi của giftCard đều có bản en', () => {
  const missing = leaves(viGc).filter((k) => get(enGc, k) === undefined)
  expect(missing).toEqual([])
})

it('menu có bản en cho lỗi tải QR', () => {
  expect(get(enMenu, 'paymentMethod.qrLoadError')).toBeTruthy()
})

it.each([
  'list.countCards',
  'orderSuccess.info.quantityValue',
  'payment.quantityCards',
  'checkout.confirm.quantity',
])('en %s có dạng số ít "{{count}} card"', (k) => {
  expect(get(enGc, `${k}_one`)).toBe('{{count}} card')
})

it('xác nhận đơn tặng: số người nhận có dạng số ít', () => {
  expect(get(enGc, 'checkout.confirm.quantityWithRecipients_one')).toMatch(
    /\{\{count\}\} recipient$/,
  )
})

// Thẻ giỏ (gift-card-cart-item) đã bỏ cùng giỏ thẻ ở Đợt 3
it('không còn chữ Việt viết cứng trong sheet chi tiết thẻ, đồng hồ', () => {
  expect(read('components/gift-card/gift-card-detail-sheet.tsx')).not.toMatch(
    /còn \$\{/,
  )
  expect(read('app/gift-card/checkout/[slug].tsx')).not.toMatch(/'Hết hạn'/)
})
