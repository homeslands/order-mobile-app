// Android: sheet đang mở thì nút Back đóng sheet (và chặn Back đi tiếp — ở
// Trang chủ là "bấm lần nữa để thoát"). iOS không có nút Back cứng: không đăng
// ký gì.
import * as fs from 'fs'
import * as path from 'path'

import { renderHook } from '@testing-library/react-native'
import { BackHandler, Platform } from 'react-native'

import { useAndroidBackDismiss } from '@/hooks/use-android-back-dismiss'

let handler: (() => boolean) | null = null
const remove = jest.fn()

beforeEach(() => {
  handler = null
  remove.mockClear()
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
    handler = h as () => boolean
    return { remove }
  })
})
afterEach(() => jest.restoreAllMocks())

const setOS = (os: 'ios' | 'android') =>
  Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true })

it('Android + đang mở: Back đóng sheet và chặn Back đi tiếp', () => {
  setOS('android')
  const dismiss = jest.fn()
  const { unmount } = renderHook(() => useAndroidBackDismiss(true, dismiss))
  expect(handler?.()).toBe(true)
  expect(dismiss).toHaveBeenCalledTimes(1)
  unmount()
  expect(remove).toHaveBeenCalled()
})

it('Android + đang đóng: không đăng ký', () => {
  setOS('android')
  renderHook(() => useAndroidBackDismiss(false, jest.fn()))
  expect(handler).toBeNull()
})

it('iOS: không đăng ký', () => {
  setOS('ios')
  renderHook(() => useAndroidBackDismiss(true, jest.fn()))
  expect(handler).toBeNull()
})

it.each([
  'components/home/wallet-info-sheet.tsx',
  'app/profile/coin-transaction-detail-sheet.tsx',
  'app/profile/loyalty-point-detail-dialog.tsx',
])('%s dùng useAndroidBackDismiss', (f) => {
  const src = fs.readFileSync(path.resolve(__dirname, '../..', f), 'utf-8')
  expect(src).toMatch(/useAndroidBackDismiss\(/)
})
