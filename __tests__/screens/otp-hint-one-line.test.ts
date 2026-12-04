// Câu gợi ý mã ở màn xác minh email / số điện thoại phải vừa một dòng
// (chữ 12, iPhone 12 rộng 358 sau lề) — câu dài bị rơi "thường)" xuống dòng
// hai, lệch cân đối. Hai màn dùng cùng một câu.
import en from '@/i18n/en/profile.json'
import vi from '@/i18n/vi/profile.json'

const MAX = 44

it.each([
  ['vi', vi],
  ['en', en],
])('%s: gợi ý mã ngắn, hai màn giống nhau', (_l, j) => {
  const email = j.profile.verifyEmailScreen.otpHint
  const phone = j.profile.verifyPhone.otpHint
  expect(email).toBe(phone)
  expect(email.length).toBeLessThanOrEqual(MAX)
})
