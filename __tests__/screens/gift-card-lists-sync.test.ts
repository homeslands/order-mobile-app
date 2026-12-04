// "Mã thẻ đã mua" và "Đơn mua thẻ" — nay là lối chính từ tab Tài khoản — đồng
// bộ giao diện mới: màu từ bảng màu chung (không mã hex), chữ đậm qua họ font
// (không fontWeight), nhãn trạng thái dùng StatusPill chung, vòng icon trung
// tính; tiêu đề khớp mục ở tab Tài khoản.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')

describe.each([
  ['Mã thẻ đã mua', 'app/profile/gift-cards.tsx'],
  ['Đơn mua thẻ', 'app/profile/gift-card-orders.tsx'],
])('%s', (_name, file) => {
  const src = read(file)

  it('không mã màu hex viết tay', () => {
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
  })

  it('không fontWeight — chữ đậm qua họ font', () => {
    expect(src).not.toMatch(/fontWeight/)
  })

  it('nhãn trạng thái dùng StatusPill chung', () => {
    expect(src).toMatch(/from '@\/components\/ui\/detail-sheet-parts'/)
    expect(src).toMatch(/<StatusPill/)
  })
})

it('Mã thẻ đã mua: vòng icon trung tính', () => {
  expect(read('app/profile/gift-cards.tsx')).toMatch(/txIconTone\(/)
})

it('tiêu đề màn khớp mục "Mã thẻ đã mua" ở tab Tài khoản', () => {
  const vi = JSON.parse(read('i18n/vi/gift-card.json'))
  const en = JSON.parse(read('i18n/en/gift-card.json'))
  expect(vi.list.title).toBe('Mã thẻ đã mua')
  expect(en.list.title).toBe('Purchased codes')
})

it('họ font khớp tailwind.config.js', () => {
  const fonts = read('constants/fonts.ts')
  for (const f of [
    'BeVietnamPro_500Medium',
    'BeVietnamPro_600SemiBold',
    'BeVietnamPro_700Bold',
  ]) {
    expect(fonts).toContain(f)
    expect(read('tailwind.config.js')).toContain(f)
  }
})
