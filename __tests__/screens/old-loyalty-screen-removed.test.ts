// Màn Điểm tích luỹ cũ (/profile/loyalty-point) và sheet chi tiết cũ không còn
// lối vào — trùng màn lịch sử điểm đang dùng (loyalty-point-hub). Xoá.
import * as fs from 'fs'
import * as path from 'path'

const abs = (rel: string) => path.resolve(__dirname, '../..', rel)

it('màn và sheet điểm cũ đã xoá, không còn hằng route trỏ tới', () => {
  expect(fs.existsSync(abs('app/profile/loyalty-point.tsx'))).toBe(false)
  expect(fs.existsSync(abs('app/profile/loyalty-point-detail-sheet.tsx'))).toBe(
    false,
  )
  expect(
    fs.readFileSync(abs('constants/route.contstant.ts'), 'utf-8'),
  ).not.toMatch(/CLIENT_PROFILE_LOYALTY_POINT\b/)
})
