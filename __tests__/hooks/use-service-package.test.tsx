// Gói của tôi — hai hook đọc BE order: danh sách gói và lịch sử dùng một gói.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { getMyServicePackages, getMyServicePackageUsages } from '@/api'
import { QUERYKEY } from '@/constants'
import {
  SERVICE_PACKAGE_LIST_SIZE,
  useMyServicePackages,
  useServicePackageUsagesInfinite,
} from '@/hooks/use-service-package'
import { USER_SCOPED_QUERY_KEYS } from '@/lib/end-session'

jest.mock('@/api', () => ({
  getMyServicePackages: jest.fn(),
  getMyServicePackageUsages: jest.fn(),
}))
// end-session kéo theo store / FCM — test chỉ đọc danh sách key
jest.mock('@/lib/load-fcm-token-manager', () => ({}))
jest.mock('@/lib/query-client', () => ({ queryClient: {} }))
jest.mock('@/stores', () => ({}))
jest.mock('@/stores/notification.store', () => ({}))
jest.mock('@/utils/http', () => ({ resetHttpState: jest.fn() }))

const page = <T,>(items: T[], p = 1, totalPages = 1) => ({
  result: {
    items,
    total: items.length,
    page: p,
    pageSize: 20,
    totalPages,
    hasNext: p < totalPages,
    hasPrevious: p > 1,
  },
})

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

describe('useMyServicePackages', () => {
  it('một lần tải đủ (page 1, size lớn), trả mảng gói, key gắn tài khoản', async () => {
    ;(getMyServicePackages as jest.Mock).mockResolvedValue(
      page([{ slug: 'p1' }, { slug: 'p2' }]),
    )
    const { result } = renderHook(() => useMyServicePackages('u1'), {
      wrapper,
    })
    await waitFor(() =>
      expect(result.current.data).toEqual([{ slug: 'p1' }, { slug: 'p2' }]),
    )
    expect(getMyServicePackages).toHaveBeenCalledWith({
      page: 1,
      size: SERVICE_PACKAGE_LIST_SIZE,
    })
    const key = client!.getQueryCache().getAll()[0].queryKey
    expect(key[0]).toBe(QUERYKEY.servicePackages)
    expect(key).toContain('u1')
  })

  it('chưa đăng nhập ⇒ không gọi', () => {
    renderHook(() => useMyServicePackages(undefined), { wrapper })
    expect(getMyServicePackages).not.toHaveBeenCalled()
  })
})

describe('useServicePackageUsagesInfinite', () => {
  it('tải thêm trang tới hết, gửi đúng slug gói', async () => {
    ;(getMyServicePackageUsages as jest.Mock)
      .mockResolvedValueOnce(page([{ slug: 'a' }], 1, 2))
      .mockResolvedValueOnce(page([{ slug: 'b' }], 2, 2))
    const { result } = renderHook(
      () => useServicePackageUsagesInfinite('u1', 'pk1'),
      { wrapper },
    )
    await waitFor(() => expect(result.current.hasNextPage).toBe(true))
    await act(async () => {
      await result.current.fetchNextPage()
    })
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.hasNextPage).toBe(false)
    expect(getMyServicePackageUsages).toHaveBeenNthCalledWith(1, {
      slug: 'pk1',
      page: 1,
      size: 20,
    })
    expect(getMyServicePackageUsages).toHaveBeenNthCalledWith(2, {
      slug: 'pk1',
      page: 2,
      size: 20,
    })
  })

  it('thiếu tài khoản hoặc slug gói ⇒ không gọi', () => {
    renderHook(() => useServicePackageUsagesInfinite(undefined, 'pk1'), {
      wrapper,
    })
    renderHook(() => useServicePackageUsagesInfinite('u1', undefined), {
      wrapper,
    })
    expect(getMyServicePackageUsages).not.toHaveBeenCalled()
  })
})

it('đăng xuất / hết phiên dọn cache gói (không lộ sang tài khoản sau)', () => {
  expect(USER_SCOPED_QUERY_KEYS).toContainEqual([QUERYKEY.servicePackages])
})
