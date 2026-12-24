// Trả đơn bằng gói (không QR): initiate 'service-package'. Thành công ⇒ làm
// mới gói + đơn + danh sách đơn; lỗi ⇒ toast theo mã. Hai lần gọi sát nhau
// chỉ trả một lần (Review Focus 4). Lỗi mà đơn trên server đã trả bằng gói
// (lỗi sau khi ghi, hết giờ chờ) ⇒ vẫn là thành công, không toast lỗi.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { QUERYKEY } from '@/constants/query.constant'
import { usePackageCheckout } from '@/hooks/use-package-checkout'
import { resolveGlobalErrorCode } from '@/lib/global-error-gate'

const mockInitiate = jest.fn()
const mockGetOrder = jest.fn()
jest.mock('@/api', () => ({
  initiatePayment: (d: unknown) => mockInitiate(d),
  getOrderBySlug: (slug: string) => mockGetOrder(slug),
}))
let mockRemainingToday = 2
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => ({
    pkg: { slug: 'pk1', name: 'Gói 30 ly', remainingToday: mockRemainingToday },
    enabled: true,
    useLocked: false,
  }),
}))
const mockShowToast = jest.fn()
const mockShowErrorToast = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (m: string, type?: string) => mockShowToast(m, type),
  showErrorToast: (code: number) => mockShowErrorToast(code),
}))
jest.mock('@/i18n', () => ({
  __esModule: true,
  default: {
    t: (k: string, o?: Record<string, unknown>) => {
      const { ns: _ns, ...rest } = o ?? {}
      return Object.keys(rest).length ? `${k}${JSON.stringify(rest)}` : k
    },
  },
}))

const beError = (code: number) => ({
  response: { data: { statusCode: code } },
})
const pendingOrder = {
  slug: 'o1',
  status: 'pending',
  payment: null,
}
const paidByPackage = {
  slug: 'o1',
  status: 'paid',
  payment: { paymentMethod: 'service-package', statusCode: 'completed' },
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  })
  // Đúng hình key app dùng: gói, chi tiết đơn, danh sách đơn
  const keys = [
    [QUERYKEY.servicePackages, 'mine', 'u1'],
    ['order', 'o1'],
    ['orders', { page: 1 }],
  ]
  keys.forEach((k) => queryClient.setQueryData(k, { ok: true }))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const view = renderHook(() => usePackageCheckout(), { wrapper })
  const invalidated = () =>
    keys.map((k) => queryClient.getQueryState(k)?.isInvalidated)
  return { ...view, invalidated, queryClient }
}

beforeEach(() => {
  mockInitiate.mockReset()
  mockGetOrder.mockReset()
  mockGetOrder.mockResolvedValue({ result: pendingOrder })
  mockShowToast.mockClear()
  mockShowErrorToast.mockClear()
  mockRemainingToday = 2
})

it('thành công ⇒ initiate đúng payload, làm mới gói + đơn + danh sách, trả true', async () => {
  mockInitiate.mockResolvedValue({ result: {} })
  const { result, invalidated } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(true)
  expect(mockInitiate).toHaveBeenCalledWith({
    paymentMethod: 'service-package',
    orderSlug: 'o1',
  })
  expect(invalidated()).toEqual([true, true, true])
  expect(mockShowToast).not.toHaveBeenCalled()
  expect(mockShowErrorToast).not.toHaveBeenCalled()
})

it('lỗi 161204 ⇒ false + toast dailyLimit với số ly còn hôm nay', async () => {
  mockInitiate.mockRejectedValue(beError(161204))
  const { result, invalidated } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(false)
  expect(mockShowToast).toHaveBeenCalledWith(
    'toast.servicePackage.dailyLimit{"count":2}',
    'error',
  )
  expect(invalidated()).toEqual([false, false, false])
})

it('mutation bỏ toast chung (skipGlobalError) — chỉ toast của hook hiện', async () => {
  mockInitiate.mockRejectedValue(beError(161207))
  const { result, queryClient } = setup()

  await act(async () => {
    await result.current.payWithPackage('o1')
  })

  const mutations = queryClient.getMutationCache().getAll()
  expect(mutations).toHaveLength(1)
  expect(mutations[0].options.meta).toEqual({ skipGlobalError: true })
  // Cổng toast chung của app (lib/query-client.ts) bỏ qua mutation này
  expect(
    resolveGlobalErrorCode(mutations[0].options.meta, beError(161207)),
  ).toBeNull()
  expect(mockShowErrorToast).toHaveBeenCalledTimes(1)
})

it('lỗi 161204 khi hôm nay còn 0 ly ⇒ toast dailyLimitReached (theo mã)', async () => {
  mockRemainingToday = 0
  mockInitiate.mockRejectedValue(beError(161204))
  const { result } = setup()

  await act(async () => {
    await result.current.payWithPackage('o1')
  })

  expect(mockShowErrorToast).toHaveBeenCalledWith(161204)
  expect(mockShowToast).not.toHaveBeenCalled()
})

it('mã khác ⇒ toast theo bảng mã; không mã ⇒ toast lỗi chung', async () => {
  mockInitiate.mockRejectedValueOnce(beError(161207))
  const { result } = setup()
  await act(async () => {
    await result.current.payWithPackage('o1')
  })
  expect(mockShowErrorToast).toHaveBeenCalledWith(161207)

  mockInitiate.mockRejectedValueOnce(new Error('Network Error'))
  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })
  expect(ok).toBe(false)
  expect(mockShowToast).toHaveBeenCalledWith('toast.requestFailed', 'error')
})

it('lỗi 1010040 ⇒ báo khoá dùng gói, không phải lời khoá chung', async () => {
  mockInitiate.mockRejectedValue(beError(1010040))
  const { result } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(false)
  expect(mockShowToast).toHaveBeenCalledWith(
    'toast.servicePackage.useLocked',
    'error',
  )
  expect(mockShowErrorToast).not.toHaveBeenCalled()
})

it('gọi hai lần liền ⇒ initiate chỉ chạy một lần, cả hai nhận cùng kết quả', async () => {
  let resolve: (v: unknown) => void = () => {}
  mockInitiate.mockReturnValue(new Promise((r) => (resolve = r)))
  const { result } = setup()

  let first: Promise<boolean> | undefined
  let second: Promise<boolean> | undefined
  act(() => {
    first = result.current.payWithPackage('o1')
    second = result.current.payWithPackage('o1')
  })
  expect(result.current.isPaying).toBe(true)

  await act(async () => {
    resolve({ result: {} })
    await first
  })

  expect(mockInitiate).toHaveBeenCalledTimes(1)
  await expect(first).resolves.toBe(true)
  await expect(second).resolves.toBe(true)
  expect(result.current.isPaying).toBe(false)
})

it('lỗi (không mã / hết giờ chờ) nhưng đơn đã trả bằng gói ⇒ true, làm mới, không toast lỗi', async () => {
  mockInitiate.mockRejectedValue(new Error('timeout of 30000ms exceeded'))
  mockGetOrder.mockResolvedValue({ result: paidByPackage })
  const { result, invalidated, queryClient } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(true)
  // Hỏi lại đơn từ server dù cache còn mới
  expect(mockGetOrder).toHaveBeenCalledWith('o1')
  expect(queryClient.getQueryData(['order', 'o1'])).toEqual({
    result: paidByPackage,
  })
  expect(invalidated()).toEqual([true, true, true])
  expect(mockShowToast).not.toHaveBeenCalled()
  expect(mockShowErrorToast).not.toHaveBeenCalled()
})

it('lỗi có mã nhưng đơn đã trả bằng gói (status còn pending, thanh toán xong) ⇒ true', async () => {
  mockInitiate.mockRejectedValue(beError(500))
  mockGetOrder.mockResolvedValue({
    result: { ...paidByPackage, status: 'pending' },
  })
  const { result } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(true)
  expect(mockShowErrorToast).not.toHaveBeenCalled()
})

it('lỗi và đơn vẫn chờ thanh toán ⇒ false, toast lỗi như cũ', async () => {
  mockInitiate.mockRejectedValue(new Error('timeout of 30000ms exceeded'))
  const { result, invalidated } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(false)
  expect(mockGetOrder).toHaveBeenCalledWith('o1')
  expect(mockShowToast).toHaveBeenCalledWith('toast.requestFailed', 'error')
  expect(invalidated()).toEqual([false, false, false])
})

it('lỗi và hỏi lại đơn cũng lỗi ⇒ false, toast theo mã của lần trả', async () => {
  mockInitiate.mockRejectedValue(beError(161207))
  mockGetOrder.mockRejectedValue(new Error('Network Error'))
  const { result } = setup()

  let ok: boolean | undefined
  await act(async () => {
    ok = await result.current.payWithPackage('o1')
  })

  expect(ok).toBe(false)
  expect(mockShowErrorToast).toHaveBeenCalledTimes(1)
  expect(mockShowErrorToast).toHaveBeenCalledWith(161207)
})

it('lần tải đơn cũ đang chạy (bắt đầu trước khi server ghi) ⇒ hỏi lại không dính bản cũ, vẫn true', async () => {
  let resolveStale: (v: unknown) => void = () => {}
  mockGetOrder
    .mockReturnValueOnce(new Promise((r) => (resolveStale = r)))
    .mockResolvedValueOnce({ result: paidByPackage })
  mockInitiate.mockRejectedValue(new Error('timeout of 30000ms exceeded'))
  const { result, queryClient } = setup()
  // Vd. màn thanh toán tải lại đơn ngay trước khi server trả xong
  void queryClient
    .fetchQuery({
      queryKey: ['order', 'o1'],
      queryFn: () => mockGetOrder('o1') as Promise<unknown>,
      staleTime: 0,
    })
    .catch(() => {})

  let ok: boolean | undefined
  await act(async () => {
    const run = result.current.payWithPackage('o1')
    // Bản cũ về sau khi lần hỏi lại đã bắt đầu
    setTimeout(() => resolveStale({ result: pendingOrder }), 0)
    ok = await run
  })

  expect(ok).toBe(true)
  expect(mockGetOrder).toHaveBeenCalledTimes(2)
  expect(queryClient.getQueryData(['order', 'o1'])).toEqual({
    result: paidByPackage,
  })
  expect(mockShowToast).not.toHaveBeenCalled()
  expect(mockShowErrorToast).not.toHaveBeenCalled()
})
