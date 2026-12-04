// Mọi chỗ đăng xuất đi qua lõi chung `endSession` (spec profile-info-merge
// 4.4) — không tự dọn cache / gỡ FCM theo kiểu chép tay (bốn bản cũ lệch
// nhau, chỉ dọn cache điểm).
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')

it.each([
  'app/(tabs)/profile/index.tsx',
  'app/profile/settings.tsx',
  'hooks/use-logout.ts',
])('%s không tự dọn cache / gỡ FCM — dùng lõi chung', (f) => {
  const src = read(f)
  expect(src).not.toMatch(/cleanupTokenOnLogout/)
  expect(src).not.toMatch(/removeQueries\(/)
  expect(src).toMatch(/endSession\(|useLogout\(/)
})

it('xoá tài khoản không chờ gỡ FCM', () => {
  expect(read('app/profile/settings.tsx')).toMatch(
    /endSession\(\{ awaitFcm: false \}\)/,
  )
})

// Hết phiên (develop #88) đi đường expireSession: tự gỡ FCM có giới hạn 3s,
// phần dọn dữ liệu tài khoản dùng chung clearAccountData của lõi.
it('hết phiên dùng phần dọn dữ liệu chung, không chép tay', () => {
  const src = read('lib/auth/session-expiry.ts')
  expect(src).toMatch(/clearAccountData\(\{ keepUserInfo: !silent \}\)/)
  expect(src).not.toMatch(/removeQueries\(/)
})

it('useLogout chờ gỡ FCM', () => {
  expect(read('hooks/use-logout.ts')).toMatch(
    /endSession\(\{ awaitFcm: true \}\)/,
  )
})
