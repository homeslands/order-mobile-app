// Mua gói: tạo đơn → trả bằng xu hoặc QR. Hook trả kết quả, màn tự điều hướng.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { QUERYKEY } from '@/constants'
import { usePackagePurchase } from '@/hooks/use-package-purchase'

const mockCreate = jest.fn()
const mockPay = jest.fn()
const mockCancel = jest.fn()
const mockList = jest.fn()
jest.mock('@/api', () => ({
  createMyServicePackageOrder: (...a: unknown[]) => mockCreate(...a),
  payMyServicePackageOrder: (...a: unknown[]) => mockPay(...a),
  cancelMyServicePackageOrder: (...a: unknown[]) => mockCancel(...a),
  getMyServicePackageOrders: (...a: unknown[]) => mockList(...a),
}))
const mockToast = jest.fn()
const mockToastCode = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (...a: unknown[]) => mockToast(...a),
  showErrorToast: (...a: unknown[]) => mockToastCode(...a),
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))
jest.mock('@/stores/user.store', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: { slug: 'u1' } }),
}))

const apiError = (code: number) =>
  Object.assign(new Error('x'), { response: { data: { statusCode: code } } })

const setup = () => {
  const client = new QueryClient()
  const invalidate = jest.spyOn(client, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(() => usePackagePurchase(), { wrapper })
  return { result, invalidate }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockCreate.mockResolvedValue({ result: { slug: 'ord-1' } })
  mockPay.mockResolvedValue({ result: { slug: 'ord-1' } })
  mockCancel.mockResolvedValue({})
})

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
  expect(mockToast).toHaveBeenCalledWith(
    'profile.servicePackage.buy.bought',
    'success',
  )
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

it('trả xu thiếu số dư (158205): báo, huỷ đơn vừa tạo, failed', async () => {
  mockPay.mockRejectedValue(apiError(158205))
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(mockToastCode).toHaveBeenCalledWith(158205)
  expect(mockCancel).toHaveBeenCalledWith('ord-1')
  expect(r).toEqual({ kind: 'failed' })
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
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'bank-transfer')
  })
  expect(mockPay).toHaveBeenCalledWith('ord-1', 'bank-transfer')
  expect(r).toEqual({ kind: 'qr', orderSlug: 'ord-1' })
  expect(mockToast).not.toHaveBeenCalled()
})

it('QR trả lỗi: báo, giữ đơn chờ (không huỷ), failed', async () => {
  mockPay.mockRejectedValue(apiError(161105))
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'bank-transfer')
  })
  expect(mockToastCode).toHaveBeenCalledWith(161105)
  expect(mockCancel).not.toHaveBeenCalled()
  expect(r).toEqual({ kind: 'failed' })
})

it('đã có đơn chờ (161106): mở đơn chờ tìm được', async () => {
  mockCreate.mockRejectedValue(apiError(161106))
  mockList.mockResolvedValue({ result: { items: [{ slug: 'ord-9' }] } })
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(mockList).toHaveBeenCalledWith({ status: 'pending', page: 1, size: 1 })
  expect(r).toEqual({ kind: 'openPending', orderSlug: 'ord-9' })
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

it('thiếu số điện thoại (161104): needPhone, không toast', async () => {
  mockCreate.mockRejectedValue(apiError(161104))
  const { result } = setup()
  let r
  await act(async () => {
    r = await result.current.buy('tpl', 'point')
  })
  expect(r).toEqual({ kind: 'needPhone' })
  expect(mockToastCode).not.toHaveBeenCalled()
  expect(mockToast).not.toHaveBeenCalled()
})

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
