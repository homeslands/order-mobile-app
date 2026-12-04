// Người nhận gần đây lấy từ trang đầu các đơn đã trả của khách.
import { renderHook } from '@testing-library/react-native'

import { useRecentRecipients } from '@/hooks/use-recent-recipients'

const mockOrders = jest.fn()
jest.mock('@/hooks/use-card-order', () => ({
  useCardOrders: (p: unknown, o: unknown) => mockOrders(p, o),
}))

it('gọi đơn đã trả của khách, trang 1 cỡ 20, truyền enabled', () => {
  mockOrders.mockReturnValue({ data: { items: [{ slug: 'o1' }] } })
  const { result } = renderHook(() => useRecentRecipients('u1', true))
  expect(mockOrders).toHaveBeenCalledWith(
    { customerSlug: 'u1', status: 'completed', page: 1, size: 20 },
    { enabled: true },
  )
  expect(result.current.orders).toEqual([{ slug: 'o1' }])
})

it('chưa có tài khoản → tắt', () => {
  mockOrders.mockReturnValue({ data: undefined })
  renderHook(() => useRecentRecipients(undefined, true))
  expect(mockOrders).toHaveBeenLastCalledWith(expect.anything(), {
    enabled: false,
  })
})
