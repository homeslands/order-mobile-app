// Đơn mua thẻ đang chờ thanh toán — dùng chung tab Thẻ quà và Trang chủ.
import { act, renderHook } from '@testing-library/react-native'

import { usePendingCardOrder } from '@/hooks/use-pending-card-order'

const mockOrders = jest.fn()
jest.mock('@/hooks/use-card-order', () => ({
  useCardOrders: (p: unknown, o: unknown) => mockOrders(p, o),
}))

const refetch = jest.fn(() => Promise.resolve())
const order = (slug: string, minAgo: number) => ({
  slug,
  status: 'pending',
  paymentStatus: '',
  orderDate: new Date(Date.now() - minAgo * 60_000).toISOString(),
  cardTitle: 'Thẻ',
  cardPoint: 50000,
  cardImage: '',
})

beforeEach(() => {
  jest.clearAllMocks()
  mockOrders.mockReturnValue({
    data: { items: [order('a', 3), order('b', 10)] },
    isError: false,
    dataUpdatedAt: Date.now(),
    refetch,
  })
})

it('chọn đơn gần hết hạn nhất, đếm số đơn chờ', () => {
  const { result } = renderHook(() => usePendingCardOrder('u1', true))
  expect(result.current.pick?.order.slug).toBe('b')
  expect(result.current.pendingCount).toBe(2)
  expect(mockOrders).toHaveBeenCalledWith(
    { customerSlug: 'u1', status: 'pending', page: 1, size: 10 },
    { enabled: true },
  )
})

it('tắt: truyền enabled=false', () => {
  renderHook(() => usePendingCardOrder('u1', false))
  expect(mockOrders).toHaveBeenLastCalledWith(expect.anything(), {
    enabled: false,
  })
})

it('hết giờ: tải lại danh sách', () => {
  const { result } = renderHook(() => usePendingCardOrder('u1', true))
  act(() => result.current.handleExpire())
  expect(refetch).toHaveBeenCalled()
})
