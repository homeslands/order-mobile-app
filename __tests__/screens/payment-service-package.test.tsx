// Màn thanh toán đơn thường đủ điều kiện trả bằng gói: getPackagePayBlocker =
// null ⇒ có mục "Trả bằng gói"; có lý do chặn ⇒ không có. Chọn gói ⇒ ẩn ô
// điểm tích luỹ, cần trả 0đ, nút "Trả bằng gói" gọi payWithPackage (không QR,
// không hộp xác nhận xu); thành công ⇒ màn thành công như trả bằng xu; lỗi ⇒
// ở lại màn. Đổi sang phương thức khác ⇒ luồng cũ.
//
// Render thật màn + radio + thẻ tổng tiền; các khối không liên quan (thẻ đơn,
// món, voucher, ô điểm, hộp xác nhận xu) thay bằng dấu hiệu đơn giản.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import type { ReactNode } from 'react'

import PaymentPage from '@/app/payment/[order]'
import { RadioGroup } from '@/components/ui/radio'
import { PaymentMethod } from '@/constants'
import i18n from '@/i18n'
import { useUserStore } from '@/stores/user.store'
import { OrderStatus, OrderTypeEnum, type IUserInfo } from '@/types'

/* eslint-disable @typescript-eslint/no-require-imports */
let mockParams: Record<string, string> = { order: 'o1' }
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
}))
jest.mock('@react-navigation/native', () => ({ useFocusEffect: () => {} }))
jest.mock('expo-image', () => {
  const Image = () => null
  Image.clearMemoryCache = () => {}
  return { Image }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: require('react-native').ScrollView,
}))
jest.mock('@/components/layout', () => ({
  ScreenContainer: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/order/countdown-badge', () => ({
  CountdownBadge: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
jest.mock('@/components/ui', () => ({
  ...require('@/components/ui/radio'),
  ...require('@/components/ui/label'),
  ...require('@/components/ui/input'),
  Skeleton: () => null,
}))
jest.mock('@/stores', () => ({
  ...require('@/stores/user.store'),
  useNotificationStore: Object.assign(() => undefined, {
    getState: () => ({ notifications: [] }),
  }),
}))
jest.mock('@/utils', () => ({
  // Tổng như máy tính giỏ trả cho 2 ly × 29.000 (món thay bằng dấu hiệu)
  calculateOrderDisplayAndTotals: () => ({
    displayItems: [],
    cartTotals: {
      subTotalBeforeDiscount: 58000,
      promotionDiscount: 0,
      voucherDiscount: 0,
      finalTotal: 58000,
    },
  }),
  ...require('@/utils/formatCurrency'),
  ...require('@/utils/enum-labels'),
  downloadAndSaveImage: jest.fn(),
  showToast: jest.fn(),
  showErrorToast: jest.fn(),
  showErrorToastMessage: jest.fn(),
}))
jest.mock('@/lib/navigation', () => ({
  navigateNative: { replace: jest.fn(), back: jest.fn() },
}))
jest.mock('@/app/payment/loyalty-points-input', () => {
  const { Text } = require('react-native')
  return () => <Text>loyalty-input</Text>
})
jest.mock('@/app/payment/voucher-conflict-bottom-sheet', () => () => null)
jest.mock('@/app/payment/voucher-sheet-in-payment', () => ({
  VoucherSheetInPayment: () => null,
}))
jest.mock('@/app/payment/payment-order-info-card', () => ({
  PaymentOrderInfoCard: () => null,
}))
jest.mock('@/app/payment/payment-product-item', () => ({
  PaymentProductItem: () => null,
}))
jest.mock('@/app/payment/payment-point-confirm-dialog', () => {
  const { Text } = require('react-native')
  return {
    PointConfirmDialog: ({ visible }: { visible: boolean }) =>
      visible ? <Text>point-confirm</Text> : null,
  }
})
/* eslint-enable @typescript-eslint/no-require-imports */

const baseOrder = {
  slug: 'o1',
  status: OrderStatus.PENDING,
  type: OrderTypeEnum.AT_TABLE,
  subtotal: 58000,
  accumulatedPointsToUse: 0,
  loss: 0,
  deliveryFee: 0,
  voucher: null,
  payment: undefined,
  owner: { slug: 'u1' },
  orderItems: [],
  createdAt: '2026-12-22T08:00:00.000Z',
}
// Đơn đang hiện — đổi object để giả lập đơn tải lại (vd. vừa áp voucher)
let mockOrder: Record<string, unknown> = baseOrder

let mockPending = false
let mockTransitioning = false
const mockInitiate = jest.fn()
const mockRefetch = jest.fn()
jest.mock('@/hooks', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    PAID_NOTIFICATION_CODES: new Set<string>(),
    useOrderBySlug: () => ({
      data: mockPending ? undefined : { result: mockOrder },
      isPending: mockPending,
      isError: false,
      refetch: () => {
        mockRefetch()
        return Promise.resolve({ data: { result: mockOrder } })
      },
    }),
    useInitiatePayment: () => ({ mutate: mockInitiate, isPending: false }),
    useInitiatePublicPayment: () => ({ mutate: jest.fn(), isPending: false }),
    usePaymentStatusDetector: () => ({ showSuccess: false }),
    // Đang chuyển màn ⇒ chưa chạy
    useRunAfterTransition: (fn: () => void) =>
      useEffect(() => {
        if (!mockTransitioning) fn()
      }, []),
    useUpdateVoucherInOrder: () => ({ mutate: jest.fn() }),
    useUpdatePublicVoucherInOrder: () => ({ mutate: jest.fn() }),
  }
})
jest.mock('@/hooks/use-coin-balance', () => ({
  useCoinBalance: () => ({ balance: 0, refetch: jest.fn() }),
}))
jest.mock('@/hooks/use-loyalty-point', () => ({
  useLoyaltyPoints: () => ({ data: { totalPoints: 0 }, refetch: jest.fn() }),
}))
const mockPkg = { name: 'Gói Sáng', remainingToday: 3 }
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => ({
    pkg: mockPkg,
    enabled: true,
    useLocked: false,
  }),
}))
const mockPay = jest.fn<Promise<boolean>, [string]>()
jest.mock('@/hooks/use-package-checkout', () => ({
  usePackageCheckout: () => ({ payWithPackage: mockPay, isPaying: false }),
}))
const mockBlocker = jest.fn()
jest.mock('@/utils/service-package-order', () => ({
  ...jest.requireActual<object>('@/utils/service-package-order'),
  getPackagePayBlocker: (...args: unknown[]) => mockBlocker(...args) as unknown,
}))

const PACKAGE = 'Trả bằng gói'

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  })
  return render(
    <QueryClientProvider client={client}>
      <PaymentPage />
    </QueryClientProvider>,
  )
}

const payButton = () =>
  screen.getByRole('button', { name: /^(Thanh toán|Trả bằng gói)$/ })

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

beforeEach(() => {
  jest.clearAllMocks()
  mockOrder = baseOrder
  mockParams = { order: 'o1' }
  mockPending = false
  mockTransitioning = false
  mockBlocker.mockReturnValue(null)
  useUserStore.setState({
    userInfo: {
      slug: 'u1',
      phonenumber: '0900000000',
      balance: { points: 0 },
    } as unknown as IUserInfo,
  })
})

it('đơn đủ điều kiện ⇒ có mục "Trả bằng gói" kèm tên gói và số ly', async () => {
  renderPage()
  expect(await screen.findByText(PACKAGE)).toBeTruthy()
  expect(screen.getByText('Gói Sáng · còn 3 ly hôm nay')).toBeTruthy()
  expect(mockBlocker).toHaveBeenCalledWith(
    expect.objectContaining({ slug: 'o1' }),
    { pkg: mockPkg, userSlug: 'u1', useLocked: false },
  )
})

it("có lý do chặn ('voucher') ⇒ không có mục gói, màn như cũ", async () => {
  mockBlocker.mockReturnValue('voucher')
  renderPage()
  expect(await screen.findByText('Chuyển khoản ngân hàng')).toBeTruthy()
  expect(screen.queryByText(PACKAGE)).toBeNull()
  expect(screen.queryByText(/ly hôm nay/)).toBeNull()
  expect(screen.getByText('loyalty-input')).toBeTruthy()
  expect(payButton().props.accessibilityLabel).toBe('Thanh toán')
})

it('chọn gói ⇒ ẩn ô điểm tích luỹ, cần trả 0đ, nút "Trả bằng gói"', async () => {
  renderPage()
  // Chuyển khoản (tự chọn): Tạm tính, Tổng tiền và QR mẫu (bản dev) đều
  // 58.000 đ
  expect(await screen.findAllByText('58.000 đ')).toHaveLength(3)
  expect(screen.getByText('Tải QR code')).toBeTruthy()
  fireEvent.press(screen.getByText(PACKAGE))
  expect(screen.queryByText('loyalty-input')).toBeNull()
  expect(screen.queryByText('Tải QR code')).toBeNull()
  // Tạm tính giữ 58.000 đ, Tổng tiền (số cần trả) thành 0 đ
  expect(screen.getAllByText('58.000 đ')).toHaveLength(1)
  expect(screen.getByText('0 đ')).toBeTruthy()
  expect(payButton().props.accessibilityLabel).toBe(PACKAGE)
})

it('bấm "Trả bằng gói" ⇒ payWithPackage, không QR, không hộp xác nhận xu; thành công ⇒ màn thành công', async () => {
  mockPay.mockResolvedValue(true)
  renderPage()
  fireEvent.press(await screen.findByText(PACKAGE))
  await act(async () => {
    fireEvent.press(payButton())
  })
  expect(mockPay).toHaveBeenCalledTimes(1)
  expect(mockPay).toHaveBeenCalledWith('o1')
  expect(mockInitiate).not.toHaveBeenCalled()
  expect(screen.queryByText('point-confirm')).toBeNull()
  expect(await screen.findByText('Thanh toán thành công!')).toBeTruthy()
})

it('trả gói lỗi ⇒ ở lại màn, nút bấm lại được', async () => {
  mockPay.mockResolvedValue(false)
  renderPage()
  fireEvent.press(await screen.findByText(PACKAGE))
  await act(async () => {
    fireEvent.press(payButton())
  })
  expect(mockPay).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Thanh toán thành công!')).toBeNull()
  // Server có thể đã trừ ly dù phản hồi lỗi ⇒ tải lại đơn
  expect(mockRefetch).toHaveBeenCalled()
  await act(async () => {
    fireEvent.press(payButton())
  })
  expect(mockPay).toHaveBeenCalledTimes(2)
})

it('đổi lại chuyển khoản ⇒ luồng cũ: ô điểm, tổng tiền, nút Thanh toán', async () => {
  renderPage()
  fireEvent.press(await screen.findByText(PACKAGE))
  fireEvent.press(screen.getByText('Chuyển khoản ngân hàng'))
  expect(screen.getByText('loyalty-input')).toBeTruthy()
  expect(screen.getAllByText('58.000 đ')).toHaveLength(3)
  expect(screen.getByText('Tải QR code')).toBeTruthy()
  expect(payButton().props.accessibilityLabel).toBe('Thanh toán')
  fireEvent.press(payButton())
  expect(mockPay).not.toHaveBeenCalled()
  expect(mockInitiate).toHaveBeenCalledWith(
    { paymentMethod: PaymentMethod.BANK_TRANSFER, orderSlug: 'o1' },
    expect.any(Object),
  )
})

it('đang chọn gói mà đơn hết đủ điều kiện ⇒ bỏ chọn gói', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  })
  const tree = () => (
    <QueryClientProvider client={client}>
      <PaymentPage />
    </QueryClientProvider>
  )
  const view = render(tree())
  fireEvent.press(await screen.findByText(PACKAGE))
  expect(payButton().props.accessibilityLabel).toBe(PACKAGE)
  mockBlocker.mockReturnValue('voucher')
  mockOrder = { ...baseOrder, voucher: { slug: 'v1', code: 'V1' } }
  view.rerender(tree())
  await waitFor(() => expect(screen.queryByText(PACKAGE)).toBeNull())
  expect(screen.getByText('loyalty-input')).toBeTruthy()
  expect(screen.queryByText('0 đ')).toBeNull()
})

it('gói bị bỏ chọn rồi đơn đủ điều kiện lại ⇒ radio không còn chọn gói, nút chưa chọn phương thức', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  })
  const tree = () => (
    <QueryClientProvider client={client}>
      <PaymentPage />
    </QueryClientProvider>
  )
  const view = render(tree())
  fireEvent.press(await screen.findByText(PACKAGE))
  expect(screen.UNSAFE_getByType(RadioGroup).props.value).toBe(
    PaymentMethod.SERVICE_PACKAGE,
  )
  // Áp voucher ⇒ đơn hết đủ điều kiện ⇒ bỏ chọn gói
  mockBlocker.mockReturnValue('voucher')
  mockOrder = { ...baseOrder, voucher: { slug: 'v1', code: 'V1' } }
  view.rerender(tree())
  await waitFor(() => expect(screen.queryByText(PACKAGE)).toBeNull())
  // Gỡ voucher ⇒ mục gói hiện lại nhưng không được vẽ là đang chọn
  mockBlocker.mockReturnValue(null)
  mockOrder = { ...baseOrder }
  view.rerender(tree())
  expect(await screen.findByText(PACKAGE)).toBeTruthy()
  expect(screen.UNSAFE_getByType(RadioGroup).props.value).toBe('')
  expect(
    screen.getByRole('button', { name: 'Chưa chọn phương thức' }),
  ).toBeTruthy()
})

it('màn chưa chọn mà không phải vừa bỏ chọn gói ⇒ radio vẫn lấy phương thức của server (defaultValue)', async () => {
  // Đơn có thanh toán gói cũ trên server, gói không được chào ⇒ màn coi như
  // chưa chọn (null), không tự chọn — radio phải rơi về defaultValue, không ''
  mockBlocker.mockReturnValue('voucher')
  mockOrder = {
    ...baseOrder,
    payment: {
      paymentMethod: PaymentMethod.SERVICE_PACKAGE,
      statusMessage: OrderStatus.PENDING,
    },
  }
  renderPage()
  expect(await screen.findByText('loyalty-input')).toBeTruthy()
  expect(screen.UNSAFE_getByType(RadioGroup).props.value).toBe(
    PaymentMethod.SERVICE_PACKAGE,
  )
})

it('thanh toán gói cũ trên server nhưng đơn không đủ điều kiện ⇒ nút "Chưa chọn phương thức" tắt, không trả bằng gói', async () => {
  mockBlocker.mockReturnValue('voucher')
  mockOrder = {
    ...baseOrder,
    payment: {
      paymentMethod: PaymentMethod.SERVICE_PACKAGE,
      statusMessage: OrderStatus.PENDING,
    },
  }
  renderPage()
  expect(await screen.findByText('loyalty-input')).toBeTruthy()
  expect(screen.queryByText('0 đ')).toBeNull()
  // Không để nút "Thanh toán" bấm được mà không làm gì
  const button = screen.getByRole('button', { name: 'Chưa chọn phương thức' })
  expect(button.props.accessibilityState).toMatchObject({ disabled: true })
  expect(screen.queryByRole('button', { name: 'Thanh toán' })).toBeNull()
  await act(async () => {
    fireEvent.press(button)
  })
  expect(mockPay).not.toHaveBeenCalled()
  expect(mockInitiate).not.toHaveBeenCalled()
})

// Trả bằng gói mà phản hồi lỗi dù server đã trả: màn này mở ra với đơn đã
// thanh toán — không được chào nút trả nào nữa.
const payActions = () =>
  screen.queryAllByRole('button', {
    name: /^(Thanh toán|Trả bằng gói|Chưa chọn phương thức|Kiểm tra thanh toán|Tạo lại mã QR|Hết hạn thanh toán)$/,
  })

it('đơn đã thanh toán (PAID) ⇒ không có nút thanh toán', async () => {
  mockBlocker.mockReturnValue('notPending')
  mockOrder = {
    ...baseOrder,
    status: OrderStatus.PAID,
    payment: {
      paymentMethod: PaymentMethod.SERVICE_PACKAGE,
      statusCode: 'completed',
      statusMessage: 'completed',
    },
  }
  renderPage()
  await waitFor(() => expect(mockBlocker).toHaveBeenCalled())
  expect(payActions()).toHaveLength(0)
})

it('vừa đặt và trả bằng gói từ giỏ ⇒ thẳng màn thành công, kể cả khi đơn chưa tải xong', () => {
  mockParams = { order: 'o1', paidBy: 'package' }
  mockPending = true
  mockTransitioning = true
  renderPage()
  expect(screen.getByText('Thanh toán thành công!')).toBeTruthy()
  expect(payActions()).toHaveLength(0)
})

it('thanh toán gói đã xong mà đơn còn PENDING (chưa cập nhật) ⇒ màn thành công, không có nút thanh toán', async () => {
  mockBlocker.mockReturnValue(null)
  mockOrder = {
    ...baseOrder,
    payment: {
      paymentMethod: PaymentMethod.SERVICE_PACKAGE,
      statusCode: 'completed',
      statusMessage: 'completed',
    },
  }
  renderPage()
  expect(await screen.findByText('Thanh toán thành công!')).toBeTruthy()
  await waitFor(() => expect(mockBlocker).toHaveBeenCalled())
  expect(payActions()).toHaveLength(0)
  expect(mockPay).not.toHaveBeenCalled()
  expect(mockInitiate).not.toHaveBeenCalled()
})

it.each([
  ['chưa có thanh toán', null, 'Thanh toán'],
  [
    'thanh toán đã huỷ',
    {
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      statusCode: 'cancelled',
      statusMessage: 'cancelled',
    },
    'Thanh toán',
  ],
  [
    'đang chờ chuyển khoản (có QR)',
    {
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      statusCode: 'pending',
      statusMessage: 'pending',
      qrCode: 'https://qr.example/o1.png',
      createdAt: '2026-12-22T08:00:00.000Z',
    },
    'Kiểm tra thanh toán',
  ],
])('đơn PENDING, %s ⇒ vẫn có nút bấm được', async (_case, payment, label) => {
  mockBlocker.mockReturnValue('voucher')
  mockOrder = { ...baseOrder, payment }
  renderPage()
  const button = await screen.findByRole('button', { name: label })
  expect(button.props.accessibilityState?.disabled).toBeFalsy()
})
