// Mã lỗi mua gói (161001, 161007, 161101–161106) phải có key toast ở vi và en.
import en from '@/i18n/en/toast.json'
import vi from '@/i18n/vi/toast.json'
import { errorCodes } from '@/utils/toast'

jest.mock('@/providers/toast-provider', () => ({
  showToastInternal: jest.fn(),
}))

const resolve = (json: unknown, key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      json,
    )

const COPY: Record<number, [string, string]> = {
  161001: ['unavailable', 'Gói này không còn'],
  161007: ['discontinued', 'Gói này đã ngừng bán'],
  161101: ['orderNotFound', 'Không tìm thấy đơn mua gói'],
  161102: ['orderNotPending', 'Đơn mua gói không còn chờ thanh toán'],
  161103: ['alreadyHasActive', 'Bạn đang có gói còn hiệu lực'],
  161104: ['phoneRequired', 'Cần số điện thoại để mua gói'],
  161105: ['methodNotAllowed', 'Cách thanh toán này không dùng được'],
  161106: ['hasPendingOrder', 'Bạn đang có đơn mua gói chờ thanh toán'],
}

describe('mã lỗi mua gói', () => {
  it.each(Object.entries(COPY))(
    '%s ↦ toast.servicePackageBuy.*',
    (code, [name, copy]) => {
      const key = errorCodes[Number(code)]
      expect(key).toBe(`toast.servicePackageBuy.${name}`)
      expect(resolve(vi, key)).toBe(copy)
      expect(typeof resolve(en, key)).toBe('string')
    },
  )

  it('lời riêng của luồng mua: chưa xác nhận được, khoá bán', () => {
    expect(vi.toast.servicePackageBuy.unconfirmed).toBe(
      'Chưa xác nhận được thanh toán. Vui lòng xem lại trong Gói của tôi trước khi mua lại.',
    )
    expect(vi.toast.servicePackageBuy.saleLocked).toBe(
      'Tính năng mua gói đang tạm khoá',
    )
    expect(en.toast.servicePackageBuy.unconfirmed).toBeTruthy()
    expect(en.toast.servicePackageBuy.saleLocked).toBeTruthy()
    // Mã 1010040 toàn cục vẫn là lời của luồng DÙNG gói
    expect(errorCodes[1010040]).toBe('toast.servicePackage.useLocked')
  })

  it('158205 vẫn là toast.insufficientBalance', () => {
    expect(errorCodes[158205]).toBe('toast.insufficientBalance')
  })
})
