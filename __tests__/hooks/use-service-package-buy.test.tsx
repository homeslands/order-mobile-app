// Hook mua gói: gói đang bán, đơn chờ, cờ SALE.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'

import { getMyServicePackageOrders, getServicePackagesForSale } from '@/api'
import {
  usePendingServicePackageOrder,
  useServicePackagesForSale,
} from '@/hooks/use-service-package-buy'
import { useServicePackageSale } from '@/hooks/use-service-package-use'

let mockUser: { slug: string } | null = null
let mockFlags: unknown

jest.mock('@/api', () => ({
  getServicePackagesForSale: jest.fn(),
  getServicePackageTemplate: jest.fn(),
  getMyServicePackageOrders: jest.fn(),
  getMyServicePackageOrder: jest.fn(),
}))
jest.mock('@/stores/user.store', () => ({
  useUserStore: (sel: (s: unknown) => unknown) => sel({ userInfo: mockUser }),
}))
jest.mock('@/hooks/use-service-package', () => ({
  useMyServicePackages: () => ({ data: undefined }),
}))
jest.mock('@/hooks/use-feature-lock', () => ({
  useGetSystemFeatureFlagsByGroup: () => ({ data: mockFlags }),
}))

const page = <T,>(items: T[]) => ({
  result: {
    items,
    total: items.length,
    page: 1,
    pageSize: 1,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
})

let client: QueryClient
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

beforeEach(() => {
  jest.clearAllMocks()
  mockUser = { slug: 'u1' }
  mockFlags = undefined
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useServicePackageSale', () => {
  it('cờ SALE khoá ⇒ saleLocked true', () => {
    mockFlags = { result: [{ name: 'SALE', isLocked: true }] }
    const { result } = renderHook(() => useServicePackageSale())
    expect(result.current.saleLocked).toBe(true)
  })

  it('cờ SALE mở hoặc chỉ USE khoá ⇒ false', () => {
    mockFlags = {
      result: [
        { name: 'SALE', isLocked: false },
        { name: 'USE', isLocked: true },
      ],
    }
    const { result } = renderHook(() => useServicePackageSale())
    expect(result.current.saleLocked).toBe(false)
  })

  it('chưa tải được cờ ⇒ false', () => {
    const { result } = renderHook(() => useServicePackageSale())
    expect(result.current.saleLocked).toBe(false)
  })
})

describe('usePendingServicePackageOrder', () => {
  it('trả đơn chờ đầu tiên', async () => {
    ;(getMyServicePackageOrders as jest.Mock).mockResolvedValue(
      page([{ slug: 'o1' }]),
    )
    const { result } = renderHook(() => usePendingServicePackageOrder(true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.data).toEqual({ slug: 'o1' }))
    expect(getMyServicePackageOrders).toHaveBeenCalledWith({
      status: 'pending',
      page: 1,
      size: 1,
    })
  })

  it('không có đơn chờ ⇒ null', async () => {
    ;(getMyServicePackageOrders as jest.Mock).mockResolvedValue(page([]))
    const { result } = renderHook(() => usePendingServicePackageOrder(true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.data).toBeNull())
  })

  it('enabled false ⇒ không gọi API', () => {
    renderHook(() => usePendingServicePackageOrder(false), { wrapper })
    expect(getMyServicePackageOrders).not.toHaveBeenCalled()
  })
})

describe('useServicePackagesForSale', () => {
  it('enabled false ⇒ không gọi API', () => {
    renderHook(() => useServicePackagesForSale(false), { wrapper })
    expect(getServicePackagesForSale).not.toHaveBeenCalled()
  })

  it('chưa đăng nhập ⇒ không gọi API', () => {
    mockUser = null
    renderHook(() => useServicePackagesForSale(true), { wrapper })
    expect(getServicePackagesForSale).not.toHaveBeenCalled()
  })

  it('enabled + đăng nhập ⇒ trả danh sách, trang 1 cỡ 20', async () => {
    ;(getServicePackagesForSale as jest.Mock).mockResolvedValue(
      page([{ slug: 't1' }]),
    )
    const { result } = renderHook(() => useServicePackagesForSale(true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.data).toEqual([{ slug: 't1' }]))
    expect(getServicePackagesForSale).toHaveBeenCalledWith({
      page: 1,
      size: 20,
    })
  })
})
