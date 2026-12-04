// Tab "Thẻ quà" = ví xu (spec 5.2): ghép khối số dư, đơn chờ, giao dịch gần
// đây, hai ô; điều hướng đúng đích; kéo làm mới gọi lại tất cả; chưa đăng
// nhập thì không gọi API.
import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { RefreshControl } from 'react-native'

import i18n from '@/i18n'

import GiftCardTab from '@/app/(tabs)/gift-card'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }))
jest.mock('@/components/layout', () => ({
  TabScreenLayout: ({ children }: { children: ReactNode }) => children,
  TabHeader: ({ title }: { title: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native')
    return <Text>{title}</Text>
  },
  useTabBarBottomPadding: () => 0,
}))
jest.mock('@/components/notification/notification-bell', () => ({
  NotificationBell: () => null,
}))

const mockPush = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: (r: string) => mockPush(r) },
}))
const mockCoinPay = jest.fn()
jest.mock('@/hooks/use-qr-actions', () => ({
  useQrActions: () => ({ openCoinPayment: mockCoinPay }),
}))

let mockAuthed = true
jest.mock('@/stores', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) =>
    sel({ isAuthenticated: () => mockAuthed }),
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: mockAuthed ? { slug: 'u1' } : null }),
}))

const mockRefetch = {
  balance: jest.fn(() => Promise.resolve()),
  pending: jest.fn(() => Promise.resolve()),
  orders: jest.fn(() => Promise.resolve()),
  codes: jest.fn(() => Promise.resolve()),
  recent: jest.fn(() => Promise.resolve()),
}
const mockEnabledSeen: boolean[] = []
const mockQ = <T,>(
  data: T,
  key: keyof typeof mockRefetch,
  enabled: boolean,
) => {
  mockEnabledSeen.push(enabled)
  return {
    data: enabled ? data : undefined,
    isPending: !enabled,
    isError: false,
    dataUpdatedAt: 0,
    refetch: mockRefetch[key],
  }
}
const mockRecentOrder = () => new Date(Date.now() - 3 * 60_000).toISOString()

jest.mock('@/hooks/use-coin-balance', () => ({
  useCoinBalance: (enabled: boolean) => {
    mockEnabledSeen.push(enabled)
    return {
      balance: 255200,
      hasData: enabled,
      isLoading: false,
      isError: false,
      refetch: mockRefetch.balance,
    }
  },
}))
jest.mock('@/hooks/use-card-order', () => ({
  useCardOrders: (p: { status?: string }, o: { enabled: boolean }) =>
    p.status
      ? mockQ(
          {
            items: [
              {
                slug: 'co9',
                status: 'pending',
                orderDate: mockRecentOrder(),
                cardTitle: 'Thẻ 20k',
                cardPoint: 20000,
              },
            ],
            total: 1,
          },
          'pending',
          o.enabled,
        )
      : mockQ({ items: [], total: 7 }, 'orders', o.enabled),
}))
jest.mock('@/hooks/use-gift-cards', () => ({
  useUserGiftCards: (_p: unknown, o: { enabled: boolean }) =>
    mockQ({ items: [], total: 2 }, 'codes', o.enabled),
}))
jest.mock('@/hooks/use-point-transaction', () => ({
  useRecentCoinTransactions: (_s: string, enabled: boolean) =>
    mockQ(
      [
        {
          slug: 't1',
          type: 'in',
          objectType: 'gift-card',
          points: 500000,
          desc: '',
          createdAt: '2026-08-02T02:12:00Z',
        },
      ],
      'recent',
      enabled,
    ),
}))

// Ảnh thẻ trong banner đơn chờ — không cần trong test
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('@/utils/product-image-url', () => ({
  getProductImageUrl: (p?: string) => (p ? `https://img/${p}` : null),
  IMAGE_PRESET: { THUMB: 200, HERO: 1080 },
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  mockAuthed = true
  mockEnabledSeen.length = 0
  jest.clearAllMocks()
})

it('đã đăng nhập: số dư, đơn chờ, giao dịch, hai ô', () => {
  render(<GiftCardTab />)
  expect(screen.getByText('Thẻ quà & Xu')).toBeTruthy()
  expect(screen.getByText('255.200')).toBeTruthy()
  expect(screen.getByText(/Hết hạn sau/)).toBeTruthy()
  expect(screen.getByText('+500.000')).toBeTruthy()
  expect(screen.getByText('2')).toBeTruthy()
  expect(screen.getByText('7')).toBeTruthy()
  expect(screen.getByText('1 chờ thanh toán')).toBeTruthy()
})

it('điều hướng đúng đích', () => {
  render(<GiftCardTab />)
  fireEvent.press(screen.getByText('Nạp xu'))
  fireEvent.press(screen.getByText('Tặng xu'))
  fireEvent.press(screen.getByText('Nhập mã'))
  fireEvent.press(screen.getByText('Trả bằng xu'))
  fireEvent.press(screen.getByText('Thanh toán'))
  fireEvent.press(screen.getByText('Xem tất cả'))
  fireEvent.press(screen.getByText('Mã thẻ đã mua'))
  fireEvent.press(screen.getByText('Đơn mua thẻ'))
  expect(mockPush.mock.calls.map((c) => c[0])).toEqual([
    '/gift-card/buy?intent=self',
    '/gift-card/buy?intent=gift',
    '/gift-card/redeem',
    '/gift-card/checkout/co9',
    '/profile/coin-hub',
    '/profile/gift-cards',
    '/profile/gift-card-orders',
  ])
  expect(mockCoinPay).toHaveBeenCalled()
})

it('kéo làm mới gọi lại cả năm truy vấn', () => {
  render(<GiftCardTab />)
  screen.UNSAFE_getByType(RefreshControl).props.onRefresh()
  for (const fn of Object.values(mockRefetch)) expect(fn).toHaveBeenCalled()
})

it('chưa đăng nhập: mời đăng nhập, không truy vấn nào được bật', () => {
  mockAuthed = false
  render(<GiftCardTab />)
  expect(screen.getByText('Đăng nhập')).toBeTruthy()
  expect(mockEnabledSeen.length).toBeGreaterThan(0)
  expect(mockEnabledSeen.every((e) => e === false)).toBe(true)
  fireEvent.press(screen.getByText('Đăng nhập'))
  expect(mockPush).toHaveBeenCalledWith('/auth/login')
})
