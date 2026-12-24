// Màn Nạp xu / Tặng xu (spec 5.3, 5.4): một màn, hai chế độ theo ý định;
// giới hạn theo coin-policy; cách tặng; giữ lựa chọn khi đổi cách; xác nhận
// → đặt đơn.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { STATIC_TOP_INSET } from '@/constants/status-bar'
import i18n from '@/i18n'

import BuyScreen from '@/app/gift-card/buy'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('@/utils/product-image-url', () => ({
  getProductImageUrl: () => null,
  IMAGE_PRESET: { THUMB: 200, HERO: 1080 },
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
let mockParams: Record<string, string> = {}
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  Redirect: () => null,
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: ({ title }: { title: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native')
    return <Text>{`[H] ${title}`}</Text>
  },
}))
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: { slug: 'u1' } }),
}))

// Danh sách / sheet người nhận: thay bằng bản rút gọn ghi lại props
const mockSheetProps = jest.fn()
jest.mock('@/components/gift-card/recipient-sheet', () => ({
  RecipientSheet: (p: {
    visible: boolean
    defaultQty?: number
    onSubmit: (v: object, i: number | null) => void
    onSendCodeInstead?: () => void
  }) => {
    mockSheetProps(p)
    if (!p.visible) return null
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pressable, Text } = require('react-native')
    return (
      <>
        <Pressable
          testID="sheet-add"
          onPress={() =>
            p.onSubmit(
              {
                recipientSlug: `r${Math.random()}`,
                phone: `09${Math.floor(Math.random() * 1e8)}`,
                name: 'An',
                quantity: p.defaultQty ?? 1,
                message: '',
              },
              null,
            )
          }
        >
          <Text>sheet-add</Text>
        </Pressable>
        <Pressable testID="sheet-send-code" onPress={p.onSendCodeInstead}>
          <Text>sheet-send-code</Text>
        </Pressable>
      </>
    )
  },
}))
jest.mock('@/components/gift-card/recipient-list', () => ({
  RecipientList: (p: {
    recipients: { quantity: number }[]
    onAdd: () => void
  }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pressable, Text } = require('react-native')
    return (
      <Pressable testID="list-add" onPress={p.onAdd}>
        <Text>{`[LIST ${p.recipients.length}]`}</Text>
      </Pressable>
    )
  },
}))
// Sheet xác nhận: bản rút gọn ghi lại props + nút đặt
const mockConfirmProps = jest.fn()
jest.mock('@/components/gift-card/buy/card-order-confirm-sheet', () => ({
  CardOrderConfirmSheet: (p: { visible: boolean; onSubmit: () => void }) => {
    mockConfirmProps(p)
    if (!p.visible) return null
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pressable, Text } = require('react-native')
    return (
      <Pressable testID="confirm-place" onPress={p.onSubmit}>
        <Text>confirm</Text>
      </Pressable>
    )
  },
}))

const CARDS = [
  {
    slug: 'c500',
    title: 'Thẻ 500k',
    price: 500000,
    points: 500000,
    version: 2,
    isActive: true,
    image: '',
  },
  {
    slug: 'c200',
    title: 'Thẻ 200k',
    price: 200000,
    points: 200000,
    version: 1,
    isActive: true,
    image: '',
  },
]
let mockCardsState: 'ok' | 'loading' | 'error' = 'ok'
const mockRefetchCards = jest.fn()
jest.mock('@/hooks/use-gift-cards', () => ({
  useGiftCards: () => ({
    data: mockCardsState === 'ok' ? { items: CARDS } : undefined,
    isPending: mockCardsState === 'loading',
    isError: mockCardsState === 'error',
    refetch: mockRefetchCards,
  }),
}))
let mockBalance: number | undefined = 0
jest.mock('@/hooks/use-coin-balance', () => ({
  useCoinBalance: () => ({
    balance: mockBalance ?? 0,
    hasData: mockBalance !== undefined,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}))
let mockMax: number | null = null
jest.mock('@/hooks/use-max-balance', () => ({
  useMaxBalance: () => ({ maxBalance: mockMax, isLoaded: true }),
}))
jest.mock('@/hooks/use-recent-recipients', () => ({
  useRecentRecipients: () => ({ orders: [] }),
}))
let mockLock: Record<string, boolean> = {}
const mockRefetchFlags = jest.fn()
jest.mock('@/hooks/use-gift-card-type-options', () => ({
  useGiftCardTypeOptions: () => ({
    lockMap: mockLock,
    refetch: mockRefetchFlags,
  }),
}))
const mockPlace = jest.fn()
let mockPlaceOpts: { onTypeLocked: () => void; onExceedMax: () => void }
jest.mock('@/hooks/use-place-card-order', () => ({
  usePlaceCardOrder: (o: typeof mockPlaceOpts) => {
    mockPlaceOpts = o
    return { place: mockPlace, isPending: false }
  },
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  mockParams = {}
  mockBalance = 0
  mockMax = null
  mockLock = {}
  mockCardsState = 'ok'
  mockPlace.mockResolvedValue(undefined)
})

const pick = (slug: string) =>
  fireEvent.press(screen.getByTestId(`denom-${slug}`))
const qtyValue = () => screen.getByTestId('qty-value').props.children

describe('Nạp xu (intent=self)', () => {
  it('tiêu đề Nạp xu, không có chọn cách tặng; chọn thẻ → chân màn xu vào ví', () => {
    mockParams = { intent: 'self' }
    render(<BuyScreen />)
    expect(screen.getByText('[H] Mua thẻ quà')).toBeTruthy()
    expect(screen.queryByText('Nạp vào tài khoản người nhận')).toBeNull()
    pick('c200')
    expect(screen.getByText('+200.000 xu vào tài khoản')).toBeTruthy()
  })

  it('sát trần: bộ đếm dừng, có câu giải thích', () => {
    mockParams = { intent: 'self' }
    mockMax = 5000000
    mockBalance = 4200000
    render(<BuyScreen />)
    pick('c500')
    fireEvent.press(screen.getByTestId('qty-inc'))
    expect(qtyValue()).toBe(1)
    expect(screen.getByText(/Đã tới số dư tối đa/)).toBeTruthy()
  })

  it('vượt trần ngay với 1 thẻ: mệnh giá mờ, không chọn được', () => {
    mockParams = { intent: 'self' }
    mockMax = 5000000
    mockBalance = 4800000
    render(<BuyScreen />)
    pick('c500')
    expect(screen.getByTestId('buy-continue').props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    )
    expect(screen.getByText(/vượt 5.000.000 xu/)).toBeTruthy()
  })

  it('không có trần (policy tắt): không chặn', () => {
    mockParams = { intent: 'self' }
    mockBalance = 99000000
    render(<BuyScreen />)
    pick('c500')
    fireEvent.press(screen.getByTestId('qty-inc'))
    expect(qtyValue()).toBe(2)
  })

  it('bị khoá theo cờ: báo tạm ngưng, nút Tiếp tục mờ', () => {
    mockParams = { intent: 'self' }
    mockLock = { SELF: true }
    render(<BuyScreen />)
    expect(screen.getByText('Mua thẻ quà đang tạm ngưng')).toBeTruthy()
    pick('c200')
    expect(screen.getByTestId('buy-continue').props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    )
  })

  // Mua cho chính mình: không có người nhận để soát lại — bấm là đặt, không
  // qua sheet xác nhận (tặng thẻ vẫn giữ sheet vì nhầm số người nhận là mất)
  it('bấm nút chân màn → đặt đơn SELF ngay, không mở sheet xác nhận', () => {
    mockParams = { intent: 'self' }
    render(<BuyScreen />)
    pick('c200')
    fireEvent.press(screen.getByTestId('qty-inc'))
    fireEvent.press(screen.getByTestId('buy-continue'))
    expect(screen.queryByTestId('confirm-place')).toBeNull()
    expect(mockPlace).toHaveBeenCalledWith({
      customerSlug: 'u1',
      cardSlug: 'c200',
      cardOrderType: 'SELF',
      quantity: 2,
      totalAmount: 400000,
      cardVersion: 1,
      receipients: [],
    })
  })

  it('nút chân màn ghi "Đặt và lấy mã QR"; lưu ý phạm vi dùng thẻ hiện trên màn', () => {
    mockParams = { intent: 'self' }
    render(<BuyScreen />)
    pick('c200')
    expect(screen.getByText('Đặt và lấy mã QR')).toBeTruthy()
    expect(screen.queryByText('Tiếp tục')).toBeNull()
    expect(
      screen.getByText(/Không áp dụng cho giao dịch ngoài hệ thống/),
    ).toBeTruthy()
  })

  it('BE báo vượt trần: lỗi ngay trên chân màn', () => {
    mockParams = { intent: 'self' }
    render(<BuyScreen />)
    pick('c200')
    act(() => mockPlaceOpts.onExceedMax())
    expect(
      screen.getByText('Số dư sẽ vượt mức tối đa — giảm số thẻ'),
    ).toBeTruthy()
  })
})

describe('Tặng xu (intent=gift)', () => {
  it('mặc định gửi vào ví; 2 người → chân màn số thẻ · số người; đặt GIFT', () => {
    mockParams = { intent: 'gift' }
    render(<BuyScreen />)
    expect(screen.getByText('[H] Tặng thẻ quà')).toBeTruthy()
    pick('c200')
    fireEvent.press(screen.getByTestId('list-add'))
    fireEvent.press(screen.getByTestId('sheet-add'))
    fireEvent.press(screen.getByTestId('list-add'))
    fireEvent.press(screen.getByTestId('sheet-add'))
    expect(screen.getByText('2 thẻ · 2 người nhận')).toBeTruthy()
    fireEvent.press(screen.getByTestId('buy-continue'))
    fireEvent.press(screen.getByTestId('confirm-place'))
    const req = mockPlace.mock.calls[0][0]
    expect(req.cardOrderType).toBe('GIFT')
    expect(req.quantity).toBe(2)
    expect(req.receipients).toHaveLength(2)
  })

  it('đổi sang Gửi mã rồi về: người nhận và mệnh giá còn nguyên', () => {
    mockParams = { intent: 'gift' }
    render(<BuyScreen />)
    pick('c200')
    fireEvent.press(screen.getByTestId('list-add'))
    fireEvent.press(screen.getByTestId('sheet-add'))
    fireEvent.press(screen.getByText('Gửi mã thẻ'))
    expect(screen.queryByText('[LIST 1]')).toBeNull()
    fireEvent.press(screen.getByText('Nạp vào tài khoản người nhận'))
    expect(screen.getByText('[LIST 1]')).toBeTruthy()
    expect(screen.getByText('1 thẻ · 1 người nhận')).toBeTruthy()
  })

  it('method=code: mở sẵn Gửi mã; 3 mã rồi sang ví → người đầu gợi ý 3 thẻ', () => {
    mockParams = { intent: 'gift', method: 'code' }
    render(<BuyScreen />)
    pick('c200')
    fireEvent.press(screen.getByTestId('qty-inc'))
    fireEvent.press(screen.getByTestId('qty-inc'))
    expect(screen.getByText('3 mã thẻ')).toBeTruthy()
    fireEvent.press(screen.getByText('Nạp vào tài khoản người nhận'))
    fireEvent.press(screen.getByTestId('list-add'))
    expect(mockSheetProps.mock.calls.at(-1)?.[0].defaultQty).toBe(3)
  })

  it('"Gửi mã thẻ cho số này" trong sheet → chuyển sang Gửi mã', () => {
    mockParams = { intent: 'gift' }
    render(<BuyScreen />)
    pick('c200')
    fireEvent.press(screen.getByTestId('list-add'))
    fireEvent.press(screen.getByTestId('sheet-send-code'))
    expect(screen.getByTestId('qty-value')).toBeTruthy()
  })

  it('đặt BUY khi gửi mã', () => {
    mockParams = { intent: 'gift', method: 'code' }
    render(<BuyScreen />)
    pick('c500')
    fireEvent.press(screen.getByTestId('buy-continue'))
    fireEvent.press(screen.getByTestId('confirm-place'))
    expect(mockPlace.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        cardOrderType: 'BUY',
        quantity: 1,
        totalAmount: 500000,
        cardVersion: 2,
        receipients: [],
      }),
    )
  })

  it('loại bị khoá khi đặt: tải lại cờ', () => {
    mockParams = { intent: 'gift' }
    render(<BuyScreen />)
    act(() => mockPlaceOpts.onTypeLocked())
    expect(mockRefetchFlags).toHaveBeenCalled()
  })
})

// ── Review cuối ──────────────────────────────────────────────────────────

// Đặt xong (đã sang màn thanh toán) mà sheet xác nhận còn mở: quay lại bấm
// lần nữa là ra đơn thứ hai
it('đặt xong thì đóng sheet xác nhận', async () => {
  mockParams = { intent: 'gift' }
  render(<BuyScreen />)
  pick('c200')
  fireEvent.press(screen.getByTestId('list-add'))
  fireEvent.press(screen.getByTestId('sheet-add'))
  fireEvent.press(screen.getByTestId('buy-continue'))
  await act(async () => {
    fireEvent.press(screen.getByTestId('confirm-place'))
  })
  expect(mockConfirmProps.mock.calls.at(-1)?.[0].visible).toBe(false)
})

// Mất mạng / lỗi tải danh sách thẻ: báo lỗi + Thử lại, không để lưới trống
it('lỗi tải mệnh giá: báo lỗi + Thử lại', () => {
  mockParams = { intent: 'self' }
  mockCardsState = 'error'
  render(<BuyScreen />)
  expect(screen.getByText('Không tải được dữ liệu')).toBeTruthy()
  fireEvent.press(screen.getByText('Thử lại'))
  expect(mockRefetchCards).toHaveBeenCalled()
})

it('đang tải mệnh giá: khung chờ cùng dáng ảnh lớn + chip', () => {
  mockParams = { intent: 'self' }
  mockCardsState = 'loading'
  render(<BuyScreen />)
  expect(screen.getByTestId('denom-skeleton')).toBeTruthy()
  expect(screen.getByTestId('denom-skeleton-hero')).toBeTruthy()
  expect(screen.getAllByTestId(/^denom-skeleton-chip-/)).toHaveLength(6)
})

// Góp ý trên máy: tiêu đề kẹt dưới lớp mờ của header, các phần trôi trên nền
it('nội dung bắt đầu dưới hẳn header nổi; mỗi phần là một thẻ', () => {
  mockParams = { intent: 'self' }
  render(<BuyScreen />)
  const scroll = screen.UNSAFE_getByType(ScrollView)
  const pad = StyleSheet.flatten(scroll.props.contentContainerStyle).paddingTop
  expect(pad).toBeGreaterThanOrEqual(STATIC_TOP_INSET + 76)
  expect(screen.getAllByTestId('buy-section').length).toBeGreaterThanOrEqual(2)
})

it('Nạp xu: hiện số dư hiện tại', () => {
  mockParams = { intent: 'self' }
  mockBalance = 255200
  render(<BuyScreen />)
  expect(screen.getByText('Số dư hiện tại')).toBeTruthy()
  expect(screen.getByText('255.200 xu')).toBeTruthy()
})
