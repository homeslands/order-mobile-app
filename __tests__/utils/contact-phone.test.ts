// Số lấy từ danh bạ: chuẩn hoá (+84 → 0, bỏ khoảng / gạch), bỏ số không
// hợp lệ, bỏ trùng.
import { phonesFromContact } from '@/utils/contact-phone'

it('chuẩn hoá, bỏ số sai, bỏ trùng', () => {
  expect(
    phonesFromContact({
      phoneNumbers: [
        { number: '+84 912 345 678' },
        { number: '0912-345-678' },
        { number: '12345' },
        {},
        { number: '038 494 0597' },
      ],
    }),
  ).toEqual(['0912345678', '0384940597'])
})

it('không có liên hệ / không có số → rỗng', () => {
  expect(phonesFromContact(null)).toEqual([])
  expect(phonesFromContact({})).toEqual([])
})
