// expo-contacts tự thêm cả READ_CONTACTS lẫn WRITE_CONTACTS. App chỉ đọc danh
// bạ để chọn người nhận thẻ quà — bỏ quyền ghi (thừa, Google Play hỏi, khách
// thấy app xin quyền rộng hơn cần); giữ quyền đọc.
import * as fs from 'fs'
import * as path from 'path'

const src = fs.readFileSync(
  path.resolve(__dirname, '../../plugins/remove-permissions.js'),
  'utf-8',
)
const list = src.slice(
  src.indexOf('PERMISSIONS_TO_REMOVE = ['),
  src.indexOf(']', src.indexOf('PERMISSIONS_TO_REMOVE = [')),
)

it('bỏ WRITE_CONTACTS, giữ READ_CONTACTS', () => {
  expect(list).toMatch(/'android\.permission\.WRITE_CONTACTS'/)
  expect(list).not.toMatch(/'android\.permission\.READ_CONTACTS'/)
})
