// Lối vào màn Thông tin cá nhân gộp (spec profile-info-merge 4.5–4.6): link
// cũ /profile/edit chuyển hướng, nút bút + lời nhắc ngày sinh trỏ về màn mới,
// hai màn hồ sơ cũ (trùng đường dẫn /profile) và sheet xác nhận đã xoá.
import * as fs from 'fs'
import * as path from 'path'

const abs = (rel: string) => path.resolve(__dirname, '../..', rel)
const read = (rel: string) => fs.readFileSync(abs(rel), 'utf-8')
const exists = (rel: string) => fs.existsSync(abs(rel))

it('màn hồ sơ cũ đã xoá', () => {
  expect(exists('app/profile/index.tsx')).toBe(false)
  expect(exists('app/profile/info.tsx')).toBe(false)
})

it('/profile/edit chuyển hướng sang Thông tin cá nhân', () => {
  expect(read('app/profile/edit.tsx')).toMatch(
    /<Redirect href="\/profile\/general-info" \/>/,
  )
})

it('nút bút tab Tài khoản mở Thông tin cá nhân', () => {
  const src = read('app/(tabs)/profile/index.tsx')
  expect(src).not.toMatch(/'\/profile\/edit'/)
  expect(src).toMatch(
    /openGeneralInfo = useCallback\(\(\) => \{\s*router\.push\('\/profile\/general-info'\)/,
  )
  expect(src).toMatch(/<ProfileHeader onEdit=\{openGeneralInfo\}/)
})

it('nhắc ngày sinh mở Thông tin cá nhân với edit=dob', () => {
  const src = read('components/profile/dob-nudge-banner.tsx')
  expect(src).toMatch(/\/profile\/general-info\?edit=dob/)
  expect(src).not.toMatch(/CLIENT_PROFILE_EDIT/)
})

it('sheet "Xác nhận cập nhật" không còn', () => {
  expect(
    exists('components/profile/confirm-update-profile-bottom-sheet.tsx'),
  ).toBe(false)
  expect(read('components/profile/index.ts')).not.toMatch(
    /ConfirmUpdateProfileBottomSheet/,
  )
})
