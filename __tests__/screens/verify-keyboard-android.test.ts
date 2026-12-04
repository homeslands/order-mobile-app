// Android bật edge-to-edge nên màn không tự co khi bàn phím mở — nút ở chân
// màn xác minh (Gửi mã / Xác minh) bị bàn phím che. Né bàn phím CHỈ trên
// Android; iOS giữ nguyên bố cục đã thử trên máy.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')

it.each([
  'app/profile/verify-email.tsx',
  'app/profile/verify-phone-number.tsx',
])('%s: khung ngoài né bàn phím, chỉ bật trên Android', (f) => {
  const src = read(f)
  expect(src).toMatch(
    /<KeyboardAvoidingView[^>]*enabled=\{Platform\.OS === 'android'\}/,
  )
  expect(src).toMatch(/<\/KeyboardAvoidingView>/)
})
