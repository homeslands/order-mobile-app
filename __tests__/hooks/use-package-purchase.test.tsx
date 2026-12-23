// Mua gói: tạo đơn → trả bằng xu hoặc QR. Hook trả kết quả, màn tự điều hướng.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { QUERYKEY, SystemLockFeatureGroup } from '@/constants'
import { usePackagePurchase } from '@/hooks/use-package-purchase'
import i18n from '@/i18n'

const mockCreate = jest.fn()
const mockPay = jest.fn()
const mockCancel = jest.fn()
const mockList = jest.fn()
const mockGet = jest.fn()
jest.mock('@/api', () => ({
  createMyServicePackageOrder: (...a: unknown[]) => mockCreate(...a),
  payMyServicePackageOrder: (...a: unknown[]) => mockPay(...a),
  cancelMyServicePackageOrder: (...a: unknown[]) => mockCancel(...a),
  getMyServicePackageOrders: (...a: unknown[]) => mockList(...a),
  getMyServicePackageOrder: (...a: unknown[]) => mockGet(...a),
}))
const mockToast = jest.fn()
const mockToastCode = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (...a: unknown[]) => mockToast(...a),
  showErrorToast: (...a: unknown[]) => mockToastCode(...a),
  errorCodes: { 103009: 'toast.initiateQrCodeFail' },
}))
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (k: string) => k }),
}))
jest.mock('@/stores/user.store', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: { slug: 'u1' } }),
}))

const apiError = (code: number) =>
  Object.assign(new Error('x'), { response: { data: { statusCode: code } } })

/** Lỗi không mang mã nghiệp vụ: hết giờ chờ, hoặc 5xx trần (statusCode 500). */
const timeoutError = () =>
  Object.assign(new Error('timeout of 10000ms exceeded'), {
    code: 'ECONNABORTED',
  })
const orderIs = (status: string, payment: unknown = null) => ({
  result: { slug: 'ord-1', status, payment },
})
const UNCONFIRMED = 'toast.servicePackageBuy.unconfirmed'

/** Chạy một lượt mua với giờ giả, tua hết các lần hỏi lại. */
async function buyWithTimers(
  result: { current: ReturnType<typeof usePackagePurchase> },
  method: 'point' | 'bank-transfer' = 'point',
) {
  jest.useFakeTimers()
  let r: unknown
  await act(async () => {
    void result.current.buy('tpl', method).then((v) => (r = v))
    await jest.advanceTimersByTimeAsync(10_000)
  })
  return r
}

const BALANCE = { queryKey: [QUERYKEY.profile, 'balance', 'u1'] }
const PACKAGES = { queryKey: [QUERYKEY.servicePackages] }
const POINT_TX = { queryKey: [QUERYKEY.pointTransactions] }

const setup = () => {
  const client = new QueryClient({
    // Hẹn giờ dọn mutation (5 phút) giữ tiến trình jest không thoát
    defaultOptions: { mutations: { gcTime: Infinity } },
  })
  const invalidate = jest.spyOn(client, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => usePackagePurchase(), { wrapper })
  return { result, invalidate }
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  mockCreate.mockResolvedValue({ result: { slug: 'ord-1' } })
  mockPay.mockResolvedValue({ result: { slug: 'ord-1' } })
  mockCancel.mockResolvedValue({})
  mockGet.mockReset()
  mockGet.mockResolvedValue(orderIs('pending'))
})
afterEach(() => jest.useRealTimers())

it('xu thành công: tạo một đơn, trả point, làm mới gói + số dư, báo đã mua', async () => {
  const { result, invalidate } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(r).toEqual({ kind: 'paid' })
  expect(mockCreate).toHaveBeenCalledTimes(1)
  expect(mockCreate).toHaveBeenCalledWith('tpl')
  expect(mockPay).toHaveBeenCalledWith('ord-1', 'point')
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [QUERYKEY.servicePackages],
  })
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [QUERYKEY.profile, 'balance', 'u1'],
  })
  expect(invalidate).toHaveBeenCalledWith(POINT_TX)
  expect(mockToast).toHaveBeenCalledWith(
    'profile.servicePackage.buy.bought',
    'success',
  )
})

describe('trả xu báo lỗi: hỏi lại đơn trước khi kết luận', () => {
  const expectRefreshed = (invalidate: jest.SpyInstance) => {
    expect(invalidate).toHaveBeenCalledWith(PACKAGES)
    expect(invalidate).toHaveBeenCalledWith(BALANCE)
    expect(invalidate).toHaveBeenCalledWith(POINT_TX)
  }
  const expectPaidQuietly = (r: unknown) => {
    expect(r).toEqual({ kind: 'paid' })
    expect(mockToastCode).not.toHaveBeenCalled()
    expect(mockToast.mock.calls).toEqual([
      ['profile.servicePackage.buy.bought', 'success'],
    ])
  }
  const expectUnconfirmed = (r: unknown) => {
    expect(r).toEqual({ kind: 'failed' })
    expect(mockCancel).not.toHaveBeenCalled()
    expect(mockToastCode).not.toHaveBeenCalled()
    expect(mockToast.mock.calls).toEqual([[UNCONFIRMED, 'warning']])
  }

  it.each([
    ['hết giờ chờ', timeoutError()],
    ['mã nghiệp vụ', apiError(158205)],
  ])('%s nhưng đơn đã completed ⇒ paid, không huỷ', async (_n, error) => {
    mockPay.mockRejectedValue(error)
    mockGet.mockResolvedValue(orderIs('completed'))
    const { result, invalidate } = setup()
    const r = await buyWithTimers(result)
    expect(mockGet).toHaveBeenCalledTimes(1)
    expect(mockGet).toHaveBeenCalledWith('ord-1')
    expectPaidQuietly(r)
    expect(mockCancel).not.toHaveBeenCalled()
    expectRefreshed(invalidate)
  })

  it('158205 + còn chờ ⇒ báo mã, huỷ, failed; vẫn làm mới', async () => {
    mockPay.mockRejectedValue(apiError(158205))
    const { result, invalidate } = setup()
    const r = await buyWithTimers(result)
    expect(mockGet).toHaveBeenCalledTimes(1)
    expect(mockToastCode.mock.calls).toEqual([[158205]])
    expect(mockCancel).toHaveBeenCalledWith('ord-1')
    expect(r).toEqual({ kind: 'failed' })
    expectRefreshed(invalidate)
  })

  it('huỷ lỗi mà đơn đã completed ⇒ paid, không toast lỗi', async () => {
    mockPay.mockRejectedValue(apiError(158205))
    mockCancel.mockRejectedValue(apiError(161102))
    mockGet
      .mockResolvedValueOnce(orderIs('pending'))
      .mockResolvedValueOnce(orderIs('completed'))
    const { result } = setup()
    expectPaidQuietly(await buyWithTimers(result))
  })

  it('hết giờ chờ, hỏi lại lần hai thấy completed ⇒ paid, không huỷ', async () => {
    mockPay.mockRejectedValue(timeoutError())
    mockGet
      .mockResolvedValueOnce(orderIs('pending'))
      .mockResolvedValueOnce(orderIs('pending'))
      .mockResolvedValueOnce(orderIs('completed'))
    const { result } = setup()
    expectPaidQuietly(await buyWithTimers(result))
    expect(mockGet).toHaveBeenCalledTimes(3)
    expect(mockCancel).not.toHaveBeenCalled()
  })

  it.each([
    ['hết giờ chờ', timeoutError()],
    ['500 trần', apiError(500)],
  ])('%s và luôn còn chờ ⇒ không huỷ, chưa xác nhận', async (_n, error) => {
    mockPay.mockRejectedValue(error)
    const { result, invalidate } = setup()
    expectUnconfirmed(await buyWithTimers(result))
    // Một lần ngay, rồi tối đa ba lần cách nhau 2 giây
    expect(mockGet).toHaveBeenCalledTimes(4)
    expectRefreshed(invalidate)
  })

  it.each([
    ['hết giờ chờ', timeoutError()],
    ['mã nghiệp vụ', apiError(158205)],
  ])('%s, hỏi lại đơn cũng lỗi ⇒ không huỷ, chưa xác nhận', async (_n, e) => {
    mockPay.mockRejectedValue(e)
    mockGet.mockRejectedValue(new Error('net'))
    const { result, invalidate } = setup()
    expectUnconfirmed(await buyWithTimers(result))
    expectRefreshed(invalidate)
  })
})

it('bấm hai lần liên tiếp chỉ tạo một đơn', async () => {
  const { result } = setup()
  let a, b
  await act(async () => {
    const p1 = result.current.buy('tpl', 'point')
    const p2 = result.current.buy('tpl', 'point')
    ;[a, b] = await Promise.all([p1, p2])
  })
  expect(mockCreate).toHaveBeenCalledTimes(1)
  expect(a).toEqual(b)
})

it('huỷ đơn lỗi vẫn trả failed', async () => {
  mockPay.mockRejectedValue(apiError(158205))
  mockCancel.mockRejectedValue(new Error('x'))
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(r).toEqual({ kind: 'failed' })
})

it('QR thành công: trả qr kèm slug đơn, không toast', async () => {
  const { result, invalidate } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'bank-transfer')
  })
  expect(mockPay).toHaveBeenCalledWith('ord-1', 'bank-transfer')
  expect(r).toEqual({ kind: 'qr', orderSlug: 'ord-1' })
  expect(mockToast).not.toHaveBeenCalled()
  expect(invalidate).toHaveBeenCalledWith(PACKAGES)
})

it('tạo QR hết giờ nhưng đơn đã có QR: mở đơn, không toast lỗi', async () => {
  mockPay.mockRejectedValue(timeoutError())
  mockGet.mockResolvedValue(orderIs('pending', { qrCode: 'QR' }))
  const { result, invalidate } = setup()
  const r = await buyWithTimers(result, 'bank-transfer')
  expect(r).toEqual({ kind: 'qr', orderSlug: 'ord-1' })
  expect(mockToast).not.toHaveBeenCalled()
  expect(mockToastCode).not.toHaveBeenCalled()
  expect(invalidate).toHaveBeenCalledWith(PACKAGES)
})

it('tạo QR lỗi nhưng đơn đã completed: paid', async () => {
  mockPay.mockRejectedValue(apiError(161102))
  mockGet.mockResolvedValue(orderIs('completed'))
  const { result } = setup()
  expect(await buyWithTimers(result, 'bank-transfer')).toEqual({ kind: 'paid' })
  expect(mockToastCode).not.toHaveBeenCalled()
})

it('tạo QR lỗi, hỏi lại cũng lỗi: báo lỗi, không huỷ, failed', async () => {
  mockPay.mockRejectedValue(timeoutError())
  mockGet.mockRejectedValue(new Error('net'))
  const { result, invalidate } = setup()
  expect(await buyWithTimers(result, 'bank-transfer')).toEqual({
    kind: 'failed',
  })
  // Nói rõ là mã QR, không phải "Yêu cầu thất bại"
  expect(mockToast.mock.calls).toEqual([
    ['Khởi tạo mã QR thất bại (hết giờ chờ). Vui lòng thử lại', 'error'],
  ])
  expect(mockCancel).not.toHaveBeenCalled()
  expect(invalidate).toHaveBeenCalledWith(PACKAGES)
})

describe('cờ SALE khoá (1010040): lời riêng cho mua gói, tải lại cờ', () => {
  const expectSaleLocked = (invalidate: jest.SpyInstance) => {
    expect(mockToast.mock.calls).toEqual([
      ['toast.servicePackageBuy.saleLocked', 'error'],
    ])
    expect(mockToastCode).not.toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: [
        QUERYKEY.systemFeatureFlagsByGroup,
        SystemLockFeatureGroup.SERVICE_PACKAGE,
      ],
    })
  }

  it('khi tạo đơn', async () => {
    mockCreate.mockRejectedValue(apiError(1010040))
    const { result, invalidate } = setup()
    expect(await buyWithTimers(result)).toEqual({ kind: 'failed' })
    expectSaleLocked(invalidate)
  })

  it('khi trả tiền', async () => {
    mockPay.mockRejectedValue(apiError(1010040))
    const { result, invalidate } = setup()
    expect(await buyWithTimers(result)).toEqual({ kind: 'failed' })
    expectSaleLocked(invalidate)
    expect(mockCancel).toHaveBeenCalledWith('ord-1')
  })
})

it('tạo QR lỗi mã lạ (500): kèm số mã', async () => {
  mockPay.mockRejectedValue(apiError(500))
  mockGet.mockResolvedValue(orderIs('pending'))
  const { result } = setup()
  expect(await buyWithTimers(result, 'bank-transfer')).toEqual({
    kind: 'failed',
  })
  expect(mockToast.mock.calls).toEqual([
    ['Khởi tạo mã QR thất bại (mã 500)', 'error'],
  ])
  expect(mockToastCode).not.toHaveBeenCalled()
})

it('ngân hàng từ chối tạo QR (103009): báo theo mã', async () => {
  mockPay.mockRejectedValue(apiError(103009))
  mockGet.mockResolvedValue(orderIs('pending'))
  const { result } = setup()
  await buyWithTimers(result, 'bank-transfer')
  expect(mockToast.mock.calls).toEqual([
    ['Khởi tạo mã QR thất bại (mã 103009)', 'error'],
  ])
})

it('QR trả lỗi: báo, giữ đơn chờ (không huỷ), failed', async () => {
  mockPay.mockRejectedValue(apiError(161105))
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'bank-transfer')
  })
  expect(mockToast).toHaveBeenCalledWith(
    expect.stringContaining('(mã 161105)'),
    'error',
  )
  expect(mockCancel).not.toHaveBeenCalled()
  expect(r).toEqual({ kind: 'failed' })
})

it('đã có đơn chờ (161106): báo rồi mở đơn chờ tìm được', async () => {
  mockCreate.mockRejectedValue(apiError(161106))
  mockList.mockResolvedValue({ result: { items: [{ slug: 'ord-9' }] } })
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(mockList).toHaveBeenCalledWith({ status: 'pending', page: 1, size: 1 })
  expect(r).toEqual({ kind: 'openPending', orderSlug: 'ord-9' })
  expect(mockToastCode.mock.calls).toEqual([[161106]])
})

it('161106 nhưng không thấy đơn chờ: báo theo mã, failed', async () => {
  mockCreate.mockRejectedValue(apiError(161106))
  mockList.mockResolvedValue({ result: { items: [] } })
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(mockToastCode).toHaveBeenCalledWith(161106)
  expect(r).toEqual({ kind: 'failed' })
})

it.each([161104, 119040])(
  'thiếu số điện thoại (%s): needPhone, không toast',
  async (code) => {
    mockCreate.mockRejectedValue(apiError(code))
    const { result } = setup()
    let r
    await act(async () => {
      r = await result.current.buy('tpl', 'point')
    })
    expect(r).toEqual({ kind: 'needPhone' })
    expect(mockToastCode).not.toHaveBeenCalled()
    expect(mockToast).not.toHaveBeenCalled()
  },
)

it('đã có gói đang dùng (161103): làm mới, báo, failed', async () => {
  mockCreate.mockRejectedValue(apiError(161103))
  const { result, invalidate } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [QUERYKEY.servicePackages],
  })
  expect(mockToastCode).toHaveBeenCalledWith(161103)
  expect(r).toEqual({ kind: 'failed' })
})

it('lỗi không có mã: toast chung', async () => {
  mockCreate.mockRejectedValue(new Error('net'))
  const { result } = setup()
  await act(async () => {
    await result.current.buy('tpl', 'point')
  })
  expect(mockToast).toHaveBeenCalledWith('toast.requestFailed', 'error')
})

describe('payPendingWithXu — đơn đang chờ đổi sang trả xu', () => {
  /** Trả một lượt với giờ giả, tua hết các lần hỏi lại. */
  async function payPending(result: {
    current: ReturnType<typeof usePackagePurchase>
  }) {
    jest.useFakeTimers()
    let r: unknown
    await act(async () => {
      void result.current.payPendingWithXu('ord-1').then((v) => (r = v))
      await jest.advanceTimersByTimeAsync(10_000)
    })
    return r
  }

  it('lỗi phản hồi nhưng đơn đã hoàn tất ⇒ paid, báo đã mua', async () => {
    const { result } = setup()
    mockGet
      .mockResolvedValueOnce(orderIs('pending'))
      .mockResolvedValue(orderIs('completed'))
    mockPay.mockRejectedValue(timeoutError())
    expect(await payPending(result)).toEqual({ kind: 'paid' })
    expect(mockCreate).not.toHaveBeenCalled()
    expect(mockCancel).not.toHaveBeenCalled()
  })

  it('hết giờ, đơn vẫn chờ ⇒ chưa xác nhận được, không huỷ', async () => {
    const { result } = setup()
    mockPay.mockRejectedValue(timeoutError())
    expect(await payPending(result)).toEqual({ kind: 'failed' })
    expect(mockCancel).not.toHaveBeenCalled()
    expect(mockToast).toHaveBeenCalledWith(UNCONFIRMED, 'warning')
  })

  it('không hỏi được đơn trước khi trả ⇒ không trừ xu', async () => {
    const { result } = setup()
    mockGet.mockRejectedValue(new Error('net'))
    expect(await payPending(result)).toEqual({ kind: 'failed' })
    expect(mockPay).not.toHaveBeenCalled()
  })

  it('bấm hai lần ⇒ một lần trừ xu', async () => {
    const { result } = setup()
    await act(async () => {
      await Promise.all([
        result.current.payPendingWithXu('ord-1'),
        result.current.payPendingWithXu('ord-1'),
      ])
    })
    expect(mockPay).toHaveBeenCalledTimes(1)
    expect(mockPay).toHaveBeenCalledWith('ord-1', 'point')
  })
})
