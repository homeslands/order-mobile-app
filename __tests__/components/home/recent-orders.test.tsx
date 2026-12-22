// Home — "Đơn hàng gần đây": 3 đơn mới nhất, cùng kiểu dòng với "Giao dịch
// gần đây" ở ví xu (RecentListSection). Dùng chung cache trang đầu Lịch sử
// đơn. Chưa đăng nhập / chưa có đơn thì không hiện mục.
import { fireEvent, render, screen } from '@testing-library/react-native'

import i18n from '@/i18n'

import { RecentOrders } from '@/components/home/recent-orders'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }))
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))

const mockPush = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: (...a: unknown[]) => mockPush(...a) },
}))
let mockSlug: string | undefined = 'u1'
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: mockSlug ? { slug: mockSlug } : null }),
}))
const mockHistory = jest.fn()
const mockRefetch = jest.fn()
jest.mock('@/hooks/use-order', () => ({
  orderHistoryQuery: (owner: string, f: object) => ({ owner, ...f }),
  prefetchOrderHistory: jest.fn(),
  useOrderHistory: (q: unknown, o: { enabled: boolean }) => mockHistory(q, o),
}))

const order = (slug: string, extra: object = {}) => ({
  slug,
  type: 'take-out',
  status: 'paid',
  payment: { statusCode: 'completed' },
  subtotal: 45000,
  createdAt: '2026-08-14T19:40:00',
  orderItems: [
    { quantity: 2, variant: { product: { name: 'cà phê sữa' } } },
    { quantity: 1, variant: { product: { name: 'Trà đào' } } },
  ],
  ...extra,
})
const ORDERS = [order('o1'), order('o2'), order('o3'), order('o4')]
const ok = (items: unknown[]) => ({
  data: { pages: [{ result: { items } }] },
  isPending: false,
  isError: false,
  refetch: mockRefetch,
})

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  mockSlug = 'u1'
  jest.clearAllMocks()
  mockHistory.mockReturnValue(ok(ORDERS))
})

it('3 đơn mới nhất: món, loại · giờ · ngày, tổng tiền, trạng thái', () => {
  render(<RecentOrders ready />)
  expect(screen.getByText('Đơn hàng gần đây')).toBeTruthy()
  expect(screen.getAllByText('Cà phê sữa ×2, Trà đào')).toHaveLength(3)
  expect(screen.getAllByText('Mang về · 19:40 · 14/08/2026')).toHaveLength(3)
  expect(screen.getAllByText('45.000 đ')).toHaveLength(3)
  expect(screen.getAllByText('Đã thanh toán')).toHaveLength(3)
  // Cùng trang đầu với màn Lịch sử đơn — chung cache, chỉ khi đã sẵn sàng
  expect(mockHistory).toHaveBeenCalledWith({ owner: 'u1' }, { enabled: true })
})

it('bấm đơn mở chi tiết, "Xem tất cả" mở Lịch sử đơn', () => {
  render(<RecentOrders ready />)
  fireEvent.press(screen.getByTestId('recent-order-row-1'))
  expect(mockPush).toHaveBeenLastCalledWith('/order/o2')
  fireEvent.press(screen.getByText('Xem tất cả'))
  expect(mockPush).toHaveBeenLastCalledWith('/profile/history')
})

it('chưa đăng nhập: không hiện, không gọi API', () => {
  mockSlug = undefined
  render(<RecentOrders ready />)
  expect(screen.queryByText('Đơn hàng gần đây')).toBeNull()
  expect(mockHistory).toHaveBeenCalledWith(expect.anything(), {
    enabled: false,
  })
})

it('chưa có đơn nào: không hiện mục', () => {
  mockHistory.mockReturnValue(ok([]))
  render(<RecentOrders ready />)
  expect(screen.queryByText('Đơn hàng gần đây')).toBeNull()
})

it('lỗi tải: báo lỗi + Thử lại', () => {
  mockHistory.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: true,
    refetch: mockRefetch,
  })
  render(<RecentOrders ready />)
  expect(screen.getByText('Không tải được đơn hàng')).toBeTruthy()
  fireEvent.press(screen.getByText('Thử lại'))
  expect(mockRefetch).toHaveBeenCalled()
})

it('đơn đã trả bằng gói: 0 đ + nhãn "Trả bằng gói"; đơn chờ có phương thức gói giữ như thường', () => {
  mockHistory.mockReturnValue(
    ok([
      order('o1', {
        subtotal: 15800,
        payment: { paymentMethod: 'service-package', statusCode: 'completed' },
      }),
      order('o2', {
        status: 'pending',
        payment: { paymentMethod: 'service-package', statusCode: 'pending' },
      }),
    ]),
  )
  render(<RecentOrders ready />)
  expect(screen.getByText('0 đ')).toBeTruthy()
  expect(screen.getByText('Đã thanh toán · Trả bằng gói')).toBeTruthy()
  expect(screen.queryByText('15.800 đ')).toBeNull()
  expect(screen.getByText('45.000 đ')).toBeTruthy()
  expect(screen.getByText('Chưa thanh toán')).toBeTruthy()
})
