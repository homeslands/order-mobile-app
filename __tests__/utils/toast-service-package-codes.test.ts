// Mã lỗi gói (161201–161215, 1010040) phải có key toast ở cả vi và en.
import en from '@/i18n/en/toast.json'
import vi from '@/i18n/vi/toast.json'
import { errorCodes } from '@/utils/toast'

jest.mock('@/providers/toast-provider', () => ({
  showToastInternal: jest.fn(),
}))

const CODES = [...Array.from({ length: 15 }, (_, i) => 161201 + i), 1010040]

const resolve = (json: unknown, key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      json,
    )

describe('mã lỗi gói', () => {
  it.each(CODES)('%s có key trong bảng, vi và en', (code) => {
    const key = errorCodes[code]
    expect(key).toBeTruthy()
    expect(typeof resolve(vi, key)).toBe('string')
    expect(typeof resolve(en, key)).toBe('string')
  })
})
