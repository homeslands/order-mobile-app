// Danh sách người nhận khi tặng thẻ qua số điện thoại — hàm thuần cho dòng
// người nhận và sheet thêm / sửa.
import {
  findDuplicateRecipient,
  lookupState,
  maskPhone,
  nameInitials,
  normalizePhone,
} from '@/utils/recipient-display'

describe('maskPhone', () => {
  it('che giữa, giữ 2 số đầu và 3 số cuối', () => {
    expect(maskPhone('0912345123')).toBe('09•• ••• 123')
    expect(maskPhone('03384940597')).toBe('03•• ••• 597')
  })
  it('số quá ngắn thì để nguyên', () => {
    expect(maskPhone('0912')).toBe('0912')
    expect(maskPhone('')).toBe('')
  })
})

describe('nameInitials', () => {
  it('lấy chữ cái đầu của hai từ cuối (tên Việt)', () => {
    expect(nameInitials('Nguyễn Minh Anh')).toBe('MA')
    expect(nameInitials('Trần Tuấn Hưng')).toBe('TH')
  })
  it('một từ: hai chữ đầu; rỗng / "null": "#"', () => {
    expect(nameInitials('Tét')).toBe('TÉ')
    expect(nameInitials('null Tét')).toBe('TÉ')
    expect(nameInitials('')).toBe('#')
  })
})

describe('normalizePhone', () => {
  it('bỏ khoảng trắng, chấm, gạch; +84 → 0', () => {
    expect(normalizePhone(' 0912 345.123 ')).toBe('0912345123')
    expect(normalizePhone('+84912345123')).toBe('0912345123')
    expect(normalizePhone('84-912-345-123')).toBe('0912345123')
  })
})

describe('findDuplicateRecipient', () => {
  const list = [{ phone: '0912345123' }, { phone: '0384940597' }]
  it('tìm theo số đã chuẩn hoá', () => {
    expect(findDuplicateRecipient(list, '+84384940597')).toBe(1)
    expect(findDuplicateRecipient(list, '0900000000')).toBe(-1)
  })
  it('bỏ qua chính dòng đang sửa', () => {
    expect(findDuplicateRecipient(list, '0912345123', 0)).toBe(-1)
  })
})

describe('lookupState', () => {
  it('chưa đủ số → idle; đang tra → searching; có / không có tài khoản', () => {
    expect(
      lookupState({ phoneValid: false, isFetching: false, found: false }),
    ).toBe('idle')
    expect(
      lookupState({ phoneValid: true, isFetching: true, found: false }),
    ).toBe('searching')
    expect(
      lookupState({ phoneValid: true, isFetching: false, found: true }),
    ).toBe('found')
    expect(
      lookupState({ phoneValid: true, isFetching: false, found: false }),
    ).toBe('notFound')
  })
})
