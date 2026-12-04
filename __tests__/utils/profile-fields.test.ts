// Logic thuần cho các trường hồ sơ (spec profile-info-merge 4.2): ngày sinh
// 1900 → hôm nay (BE chỉ nhận năm 19xx / 20xx), tên bắt buộc, payload chỉ
// trường đang sửa, phân biệt lỗi mạng với lỗi server.
import dayjs from 'dayjs'

import {
  DOB_MIN,
  addressPayload,
  clampDob,
  dobMax,
  fromUserDob,
  isNetworkError,
  namePayload,
  toDobPayload,
  validateName,
} from '@/utils/profile-fields'

it('khoảng ngày sinh 1900 → hôm nay, kẹp ngày tương lai', () => {
  expect(DOB_MIN).toBe('1900-01-01')
  expect(dobMax()).toBe(dayjs().format('YYYY-MM-DD'))
  expect(clampDob('1899-12-31')).toBe('1900-01-01')
  expect(clampDob('2999-01-01')).toBe(dobMax())
  expect(clampDob('1996-08-14')).toBe('1996-08-14')
})

it('payload ngày sinh DD/MM/YYYY; đọc cả hai định dạng BE', () => {
  expect(toDobPayload('1996-08-14')).toBe('14/08/1996')
  expect(fromUserDob('14/08/1996')).toBe('1996-08-14')
  expect(fromUserDob('1996-08-14')).toBe('1996-08-14')
  expect(fromUserDob(null)).toBe('')
  expect(fromUserDob('rác')).toBe('')
})

it('tên bắt buộc sau trim; họ trống → null', () => {
  expect(validateName('  ')).toBe('required')
  expect(validateName(' An ')).toBeNull()
  expect(namePayload('  ', ' An ')).toEqual({ lastName: null, firstName: 'An' })
  expect(namePayload(' Nguyễn ', 'An')).toEqual({
    lastName: 'Nguyễn',
    firstName: 'An',
  })
})

it('địa chỉ trống → null', () => {
  expect(addressPayload('  ')).toEqual({ address: null })
  expect(addressPayload(' 12 Lê Lợi ')).toEqual({ address: '12 Lê Lợi' })
})

it('lỗi mạng = axios error không response', () => {
  expect(isNetworkError({ isAxiosError: true })).toBe(true)
  expect(
    isNetworkError({ isAxiosError: true, response: { status: 400 } }),
  ).toBe(false)
  expect(isNetworkError(new Error('x'))).toBe(false)
  expect(isNetworkError(null)).toBe(false)
})
