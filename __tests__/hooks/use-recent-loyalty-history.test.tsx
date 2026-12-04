// 3 giao dịch điểm mới nhất cho Trang chủ (gạt sang "Điểm").
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'

import { getLoyaltyPointHistory } from '@/api'
import { QUERYKEY } from '@/constants'
import { useRecentLoyaltyHistory } from '@/hooks/use-loyalty-point'

jest.mock('@/api', () => ({
  getLoyaltyPointHistory: jest.fn(),
  getLoyaltyPoints: jest.fn(),
}))

let client: QueryClient | undefined
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client!}>{children}</QueryClientProvider>
)
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  ;(getLoyaltyPointHistory as jest.Mock).mockResolvedValue({
    result: { items: [{ id: 'h1' }], totalPages: 3 },
  })
})
afterEach(() => {
  jest.clearAllMocks()
  client?.clear()
})

it('trang 1, 3 dòng, key dưới loyaltyPoints', async () => {
  const { result } = renderHook(() => useRecentLoyaltyHistory('u1', true), {
    wrapper,
  })
  await waitFor(() => expect(result.current.data).toEqual([{ id: 'h1' }]))
  expect(getLoyaltyPointHistory).toHaveBeenCalledWith({
    slug: 'u1',
    page: 1,
    size: 3,
    // BE bắt buộc `types` (GetPointHistoryQueryDto: @IsArray @IsNotEmpty) —
    // thiếu là 400, khối Điểm ở Trang chủ báo lỗi
    types: ['add', 'use', 'reserve', 'refund'],
  })
  expect(client!.getQueryCache().getAll()[0].queryKey[0]).toBe(
    QUERYKEY.loyaltyPoints,
  )
})

it('tắt / thiếu tài khoản: không gọi', () => {
  renderHook(() => useRecentLoyaltyHistory('u1', false), { wrapper })
  renderHook(() => useRecentLoyaltyHistory(undefined, true), { wrapper })
  expect(getLoyaltyPointHistory).not.toHaveBeenCalled()
})
