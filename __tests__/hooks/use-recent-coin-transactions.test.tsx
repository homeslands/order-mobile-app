// Ví xu trên tab: 3 giao dịch xu mới nhất. Key bắt đầu bằng
// QUERYKEY.pointTransactions để chỗ nào đang làm mới ví xu (nạp thẻ, trả xu)
// cũng làm mới khối này.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'

import { getPointTransactions } from '@/api'
import { QUERYKEY } from '@/constants'
import { useRecentCoinTransactions } from '@/hooks/use-point-transaction'
import { coinTxLabelKey } from '@/utils/coin-transaction-label'

jest.mock('@/api', () => ({
  getPointTransactions: jest.fn(),
  getPointTransactionAnalysis: jest.fn(),
}))

const ITEMS = [{ slug: 't1' }, { slug: 't2' }]
let client: QueryClient | undefined

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={client!}>{children}</QueryClientProvider>
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  ;(getPointTransactions as jest.Mock).mockResolvedValue({
    result: { items: ITEMS, totalPages: 5 },
  })
})
afterEach(() => {
  jest.clearAllMocks()
  client?.clear()
})

it('gọi trang 1, 3 dòng, trả thẳng danh sách', async () => {
  const { result } = renderHook(
    () => useRecentCoinTransactions('u1', true),
    { wrapper },
  )
  await waitFor(() => expect(result.current.data).toEqual(ITEMS))
  expect(getPointTransactions).toHaveBeenCalledWith({
    userSlug: 'u1',
    page: 1,
    size: 3,
  })
  const key = client!.getQueryCache().getAll()[0].queryKey
  expect(key[0]).toBe(QUERYKEY.pointTransactions)
})

it('chưa được phép / chưa có tài khoản: không gọi', () => {
  renderHook(() => useRecentCoinTransactions('u1', false), { wrapper })
  renderHook(() => useRecentCoinTransactions(undefined, true), { wrapper })
  expect(getPointTransactions).not.toHaveBeenCalled()
})

it('nhãn giao dịch theo loại dùng chung với thẻ giao dịch', () => {
  const tx = (type: string, objectType: string) =>
    ({ type, objectType }) as Parameters<typeof coinTxLabelKey>[0]
  expect(coinTxLabelKey(tx('out', 'order'))).toBe(
    'profile.coin.txLabel.orderPayment',
  )
  expect(coinTxLabelKey(tx('in', 'gift-card'))).toBe(
    'profile.coin.txLabel.giftCardRedeem',
  )
  expect(coinTxLabelKey(tx('in', 'lạ'))).toBeNull()
})
