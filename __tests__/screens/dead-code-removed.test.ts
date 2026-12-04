// Dọn màn / component không còn ai dùng: màn thử nghiệm và màn giữ chỗ còn mở
// được bằng đường dẫn trong bản phát hành; component đặt nhầm trong app/ tự
// thành route; hộp thoại cũ đã có màn mới thay.
import * as fs from 'fs'
import * as path from 'path'

const gone = [
  'app/menu-hero-test',
  'app/(tabs)/screens',
  'app/menu/product-rating.tsx',
  'components/loyalty-point/loyalty-point-transaction-card.tsx',
  'components/dialog/send-verify-email-dialog.tsx',
  'components/dialog/send-verify-phone-number-dialog.tsx',
  'components/dialog/update-customer-profile-dialog.tsx',
  'components/dialog/update-password-dialog.tsx',
  'components/app/picker.tsx',
  'components/ui/dropdown-menu.tsx',
  'components/select/client-payment-method-select.tsx',
  'components/notification/order-ready-pending-bar.tsx',
  'components/menu/related-products.tsx',
]

it.each(gone)('%s đã xoá', (rel) => {
  expect(fs.existsSync(path.resolve(__dirname, '../..', rel))).toBe(false)
})
