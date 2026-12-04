// Tab Tài khoản gọn (spec remove-gift-card-tab 4.1): Trang chủ đã có ba lối
// QR và ví xu + điểm — bỏ nút QR góc trái, bỏ "Thẻ quà tặng & Xu" và "Điểm
// tích lũy"; hai việc chỉ tab Thẻ quà có ("Mã thẻ đã mua", "Đơn mua thẻ") vào
// danh sách tab Tài khoản.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
const src = read('app/(tabs)/profile/index.tsx')

it('header không còn nút QR (Trang chủ đã có)', () => {
  expect(src).not.toMatch(/ScanLine/)
  expect(src).not.toMatch(/onScan/)
  expect(src).not.toMatch(/useQRSelectionSheetStore/)
})

it('không còn lối sang tab Thẻ quà và mục Điểm tích lũy', () => {
  expect(src).not.toMatch(/\/\(tabs\)\/gift-card/)
  expect(src).not.toMatch(/profile\.loyaltyPoint\.title/)
  expect(src).not.toMatch(/profile\.giftCard\.title/)
})

it('có "Mã thẻ đã mua" và "Đơn mua thẻ" đúng đích', () => {
  expect(src).toMatch(/t\('profile\.giftCardCodes'\)/)
  expect(src).toMatch(/push\('\/profile\/gift-cards'\)/)
  expect(src).toMatch(/t\('profile\.giftCardOrders'\)/)
  expect(src).toMatch(/push\('\/profile\/gift-card-orders'\)/)
})

it('chuỗi mới có vi + en', () => {
  for (const lang of ['vi', 'en']) {
    const p = JSON.parse(read(`i18n/${lang}/profile.json`)).profile
    expect(p.giftCardCodes).toBeTruthy()
    expect(p.giftCardOrders).toBeTruthy()
  }
})

// Đổi ảnh đại diện đã có ở Thông tin cá nhân (ngay dòng dưới / bấm header)
it('không còn dòng "Đổi ảnh đại diện" trùng với Thông tin cá nhân', () => {
  expect(src).not.toMatch(/profile\.changeAvatar/)
  expect(src).not.toMatch(/useAvatarPicker/)
  expect(src).not.toMatch(/AvatarPickerSheet/)
})

it('một hàm mở Thông tin cá nhân (header và dòng menu dùng chung)', () => {
  expect(src.match(/push\('\/profile\/general-info'\)/g)).toHaveLength(1)
})
