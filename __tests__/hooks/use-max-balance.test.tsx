// Đọc chính sách số dư tối đa — lỗi API thì coi như không giới hạn (BE vẫn
// là chốt cuối), không khoá màn.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'

import { getCoinPolicies } from '@/api/coin-policy'
import { useMaxBalance } from '@/hooks/use-max-balance'

jest.mock('@/api/coin-policy', () => ({ getCoinPolicies: jest.fn() }))

let client: QueryClient | undefined
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client!}>{children}</QueryClientProvider>
)
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(() => {
  jest.clearAllMocks()
  client?.clear()
})

it('đọc trần từ chính sách đang bật', async () => {
  ;(getCoinPolicies as jest.Mock).mockResolvedValue({
    result: [{ key: 'MAX_BALANCE', value: '5000000', isActive: true }],
  })
  const { result } = renderHook(() => useMaxBalance(true), { wrapper })
  await waitFor(() => expect(result.current.isLoaded).toBe(true))
  expect(result.current.maxBalance).toBe(5000000)
})

it('lỗi API → không giới hạn', async () => {
  ;(getCoinPolicies as jest.Mock).mockRejectedValue(new Error('500'))
  const { result } = renderHook(() => useMaxBalance(true), { wrapper })
  await waitFor(() => expect(result.current.isLoaded).toBe(true))
  expect(result.current.maxBalance).toBeNull()
})

it('chưa được phép thì không gọi', () => {
  renderHook(() => useMaxBalance(false), { wrapper })
  expect(getCoinPolicies).not.toHaveBeenCalled()
})
