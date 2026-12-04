// Trang chủ gộp: đơn mua thẻ đang chờ + "Giao dịch gần đây" gạt Xu / Điểm;
// nút mắt che số tiền; giao dịch điểm chỉ tải khi gạt sang lần đầu.
import { act, fireEvent, render, screen } from '@testing-library/react-native'

import i18n from '@/i18n'

import { HomeWalletActivity } from '@/components/home/home-wallet-activity'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('@/utils/product-image-url', () => ({
  getProductImageUrl: () => null,
  IMAGE_PRESET: { THUMB: 200, HERO: 1080 },
}))
const mockFocus: (() => void)[] = []
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void) => {
    mockFocus.push(cb)
  },
}))
const mockPush = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: (...a: unknown[]) => mockPush(...a) },
}))
// Sheet chi tiết thật dùng bottom-sheet + truy vấn — thay bằng dấu hiệu nhận
// đúng giao dịch và trạng thái mở
jest.mock('@/app/profile/coin-transaction-detail-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    CoinTransactionDetailSheet: (p: {
      visible: boolean
      transaction: { slug: string }
    }) =>
      p.visible ? h(Text, null, `coin-detail:${p.transaction.slug}`) : null,
  }
})
jest.mock('@/app/profile/loyalty-point-detail-dialog', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    LoyaltyPointDetailHistoryDialog: (p: {
      isOpen: boolean
      history: { slug: string }
    }) => (p.isOpen ? h(Text, null, `points-detail:${p.history.slug}`) : null),
  }
})
let mockSlug: string | undefined = 'u1'
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: mockSlug ? { slug: mockSlug } : null }),
}))

const mockPendingArgs = jest.fn()
const mockPending = {
  pick: null as unknown,
  pendingCount: 0,
  isError: false,
  hasData: true,
  refetch: jest.fn(),
  markNow: jest.fn(),
  handleExpire: jest.fn(),
}
jest.mock('@/hooks/use-pending-card-order', () => ({
  usePendingCardOrder: (s: unknown, e: unknown) => {
    mockPendingArgs(s, e)
    return mockPending
  },
}))
const mockCoinArgs = jest.fn()
const mockCoinRefetch = jest.fn()
let mockCoinState: 'ok' | 'error' = 'ok'
jest.mock('@/hooks/use-point-transaction', () => ({
  useRecentCoinTransactions: (s: unknown, e: unknown) => {
    mockCoinArgs(s, e)
    return mockCoinState === 'ok'
      ? {
          data: [
            {
              slug: 't1',
              type: 'in',
              objectType: 'gift-card',
              points: 500000,
              desc: '',
              createdAt: '2026-08-02T09:12:00',
            },
          ],
          isPending: false,
          isError: false,
          refetch: mockCoinRefetch,
        }
      : {
          data: undefined,
          isPending: false,
          isError: true,
          refetch: mockCoinRefetch,
        }
  },
}))
const mockPointsArgs = jest.fn()
const mockPointsRefetch = jest.fn()
jest.mock('@/hooks/use-loyalty-point', () => ({
  useRecentLoyaltyHistory: (s: unknown, e: unknown) => {
    mockPointsArgs(s, e)
    return {
      data: [
        {
          id: 'h1',
          slug: 'h1',
          type: 'add',
          points: 4400,
          lastPoints: 0,
          orderSlug: '',
          date: '2026-08-14T19:40:00',
        },
      ],
      isPending: false,
      isError: false,
      refetch: mockPointsRefetch,
    }
  },
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  mockSlug = 'u1'
  mockCoinState = 'ok'
  mockPending.pick = null
  mockFocus.length = 0
})

const lastEnabled = (fn: jest.Mock) => fn.mock.calls.at(-1)?.[1]

it('mặc định Xu: 3 dòng xu, chưa tải giao dịch điểm', () => {
  render(<HomeWalletActivity ready hidden={false} />)
  expect(screen.getByText('Giao dịch gần đây')).toBeTruthy()
  expect(screen.getByText('+500.000')).toBeTruthy()
  expect(lastEnabled(mockCoinArgs)).toBe(true)
  expect(lastEnabled(mockPointsArgs)).toBe(false)
})

it('gạt Điểm: hiện dòng điểm, bật tải điểm; gạt về Xu rồi lại Điểm vẫn bật', () => {
  render(<HomeWalletActivity ready hidden={false} />)
  fireEvent.press(screen.getByText('Điểm'))
  expect(screen.getByText('Tích lũy')).toBeTruthy()
  expect(screen.getByText('+4.400')).toBeTruthy()
  expect(lastEnabled(mockPointsArgs)).toBe(true)
  fireEvent.press(screen.getByText('Xu'))
  expect(lastEnabled(mockPointsArgs)).toBe(true)
  fireEvent.press(screen.getByText('Điểm'))
  expect(lastEnabled(mockPointsArgs)).toBe(true)
})

it('nút mắt: che số tiền, cả sau khi gạt', () => {
  render(<HomeWalletActivity ready hidden />)
  expect(screen.queryByText('+500.000')).toBeNull()
  expect(screen.getByText('••••')).toBeTruthy()
  fireEvent.press(screen.getByText('Điểm'))
  expect(screen.queryByText('+4.400')).toBeNull()
  expect(screen.getByText('••••')).toBeTruthy()
})

it('bấm dòng mở chi tiết giao dịch đó, không chuyển màn', () => {
  render(<HomeWalletActivity ready hidden={false} />)
  fireEvent.press(screen.getByText('Nạp thẻ quà tặng'))
  expect(screen.getByText('coin-detail:t1')).toBeTruthy()
  fireEvent.press(screen.getByText('Điểm'))
  fireEvent.press(screen.getByText('Tích lũy'))
  expect(screen.getByText('points-detail:h1')).toBeTruthy()
  expect(mockPush).not.toHaveBeenCalled()
})

it('đơn chờ còn hạn: hiện, Thanh toán mở đúng đơn', () => {
  mockPending.pick = {
    order: {
      slug: 'co9',
      status: 'pending',
      paymentStatus: '',
      orderDate: '',
      cardTitle: 'Thẻ',
      cardPoint: 50000,
      cardImage: '',
    },
    remainingMs: 300_000,
    others: 0,
  }
  render(<HomeWalletActivity ready hidden={false} />)
  expect(screen.getByText('Thẻ quà 50.000 đ')).toBeTruthy()
  fireEvent.press(screen.getByText('Thanh toán'))
  expect(mockPush).toHaveBeenLastCalledWith('/gift-card/checkout/co9')
})

it('chưa đăng nhập: không vẽ gì, không bật truy vấn', () => {
  mockSlug = undefined
  render(<HomeWalletActivity ready hidden={false} />)
  expect(screen.queryByText('Giao dịch gần đây')).toBeNull()
  expect(lastEnabled(mockPendingArgs)).toBe(false)
  expect(lastEnabled(mockCoinArgs)).toBe(false)
})

it('chưa sẵn sàng (đang chuyển màn): chưa bật truy vấn', () => {
  render(<HomeWalletActivity ready={false} hidden={false} />)
  expect(lastEnabled(mockPendingArgs)).toBe(false)
  expect(lastEnabled(mockCoinArgs)).toBe(false)
})

it('lỗi tải giao dịch xu: báo lỗi + Thử lại', () => {
  mockCoinState = 'error'
  render(<HomeWalletActivity ready hidden={false} />)
  expect(screen.getByText('Không tải được giao dịch')).toBeTruthy()
  fireEvent.press(screen.getByText('Thử lại'))
  expect(mockCoinRefetch).toHaveBeenCalled()
})

it('quay lại Trang chủ: đặt lại mốc giờ, làm mới đơn chờ và khối đang hiện', () => {
  render(<HomeWalletActivity ready hidden={false} />)
  const focus = mockFocus.at(-1)!
  act(() => focus())
  expect(mockPending.refetch).not.toHaveBeenCalled()
  act(() => focus())
  expect(mockPending.markNow).toHaveBeenCalled()
  expect(mockPending.refetch).toHaveBeenCalled()
  expect(mockCoinRefetch).toHaveBeenCalled()
})

it('quay lại Trang chủ rồi gạt sang khối kia: làm mới khối đó một lần', () => {
  render(<HomeWalletActivity ready hidden={false} />)
  // Lần đầu gạt Điểm: truy vấn vừa bật tự tải — không gọi làm mới thêm
  fireEvent.press(screen.getByText('Điểm'))
  fireEvent.press(screen.getByText('Xu'))
  expect(mockPointsRefetch).not.toHaveBeenCalled()
  // Đi đặt món được cộng điểm rồi quay lại (focus lần 2): chỉ làm mới Xu
  act(() => mockFocus.at(-1)?.())
  act(() => mockFocus.at(-1)?.())
  expect(mockCoinRefetch).toHaveBeenCalledTimes(1)
  expect(mockPointsRefetch).not.toHaveBeenCalled()
  // Gạt sang Điểm: dữ liệu điểm có thể cũ so với tổng trên thẻ → làm mới
  fireEvent.press(screen.getByText('Điểm'))
  expect(mockPointsRefetch).toHaveBeenCalledTimes(1)
  // Gạt qua lại tiếp: không gọi thêm
  fireEvent.press(screen.getByText('Xu'))
  fireEvent.press(screen.getByText('Điểm'))
  expect(mockCoinRefetch).toHaveBeenCalledTimes(1)
  expect(mockPointsRefetch).toHaveBeenCalledTimes(1)
})

it('"Xem tất cả" mở lịch sử theo khối đang chọn', () => {
  render(<HomeWalletActivity ready hidden={false} />)
  fireEvent.press(screen.getByText('Xem tất cả'))
  expect(mockPush).toHaveBeenLastCalledWith('/profile/coin-hub')
  fireEvent.press(screen.getByText('Điểm'))
  fireEvent.press(screen.getByText('Xem tất cả'))
  expect(mockPush).toHaveBeenLastCalledWith('/profile/loyalty-point-hub')
})
