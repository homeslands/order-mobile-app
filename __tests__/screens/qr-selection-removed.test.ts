// Sheet chọn QR (Mã định danh / Trả bằng xu / Quét trả) chỉ nút góc trái tab
// Tài khoản mở — nút đã bỏ vì Trang chủ có sẵn ba lối (spec remove-gift-card-
// tab 4.1). Sheet, store và chỗ mount thành mồ côi → xoá.
import * as fs from 'fs'
import * as path from 'path'

const abs = (rel: string) => path.resolve(__dirname, '../..', rel)

it('sheet chọn QR và store đã xoá, không còn mount', () => {
  expect(fs.existsSync(abs('components/profile/qr-selection-sheet.tsx'))).toBe(
    false,
  )
  expect(fs.existsSync(abs('stores/qr-selection-sheet.store.ts'))).toBe(false)
  expect(fs.readFileSync(abs('app/_layout.tsx'), 'utf-8')).not.toMatch(
    /QRSelectionSheet/,
  )
})

it('use-qr-actions không còn phụ thuộc store sheet chọn', () => {
  expect(fs.readFileSync(abs('hooks/use-qr-actions.ts'), 'utf-8')).not.toMatch(
    /qr-selection-sheet|closeSelection/,
  )
})
