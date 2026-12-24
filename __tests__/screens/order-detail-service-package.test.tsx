// Chi tiết đơn đã trả bằng gói: hiện như hoá đơn — Tổng tiền hàng 58.000,
// Giảm giá gói −42.200, Trả bằng gói (đã trả trước) −15.800, Đã trả 0đ. Số
// 7.900 × 2 do BE ghi (đơn giá × ly) không bao giờ là tổng thanh toán. Đơn
// chờ có phương thức gói (lần trả hỏng) giữ cách hiện thường.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import OrderDetailPage from '@/app/order/[id]'
import { PaymentMethod } from '@/constants'
import i18n from '@/i18n'
import { OrderStatus, OrderTypeEnum } from '@/types'

/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'o1' }),
}))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }))
jest.mock('@react-navigation/native', () => ({ useFocusEffect: () => {} }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: require('react-native').ScrollView,
}))
jest.mock('lucide-react-native', () => ({ Copy: () => null }))
jest.mock('@/components/layout', () => ({
  ScreenContainer: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
jest.mock('@/components/ui', () => ({ Skeleton: () => null }))
jest.mock('@/components/dialog', () => {
  const { Text } = require('react-native')
  return { CancelOrderDialog: () => <Text>cancel-dialog</Text> }
})
jest.mock('@/app/payment/payment-invoice-section', () => ({
  InvoiceSection: () => null,
}))
jest.mock('@/app/payment/payment-product-item', () => ({
  PaymentProductItem: () => null,
}))
jest.mock('@/api', () => ({ getOrderBySlug: jest.fn() }))
jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: jest.fn(), back: jest.fn() },
}))
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ getUserInfo: () => ({ slug: 'u1' }) }),
  useNotificationStore: () => undefined,
}))
jest.mock('@/stores/selectors/notification.selectors', () => ({
  firstUnreadOrderPaidSlug: () => undefined,
}))
jest.mock('@/utils', () => ({
  // BE ghi sai tiền gói ⇒ máy tính giỏ trả số 7.900 × 2: không được lên màn
  calculateOrderDisplayAndTotals: () => ({
    displayItems: [],
    cartTotals: {
      subTotalBeforeDiscount: 15800,
      promotionDiscount: 0,
      voucherDiscount: 0,
      finalTotal: 15800,
    },
  }),
  ...require('@/utils/formatCurrency'),
  ...require('@/utils/enum-labels'),
  formatDateTime: () => '22/12/2026',
  showToast: jest.fn(),
  showErrorToast: jest.fn(),
}))

let mockOrder: Record<string, unknown>
jest.mock('@/hooks', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useOrderBySlug: () => ({
      data: { result: mockOrder },
      isPending: false,
      refetch: () => Promise.resolve({ data: { result: mockOrder } }),
    }),
    useRunAfterTransition: (fn: () => void) => useEffect(fn, []),
  }
})
/* eslint-enable @typescript-eslint/no-require-imports */

const item = (slug: string) => ({
  slug,
  quantity: 1,
  subtotal: 7900,
  note: '',
  variant: { slug: `v-${slug}`, price: 29000, product: { name: 'Trà đào' } },
})

const order = (over: Record<string, unknown> = {}) => ({
  slug: 'o1',
  referenceNumber: 1,
  status: OrderStatus.PAID,
  type: OrderTypeEnum.AT_TABLE,
  subtotal: 15800,
  accumulatedPointsToUse: 0,
  loss: 0,
  deliveryFee: 0,
  voucher: null,
  createdAt: '2026-12-22T08:00:00.000Z',
  payment: {
    paymentMethod: PaymentMethod.SERVICE_PACKAGE,
    statusCode: 'completed',
  },
  orderItems: [item('a'), item('b')],
  ...over,
})

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OrderDetailPage />
    </QueryClientProvider>,
  )
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

it('đơn đã trả bằng gói: hoá đơn 58.000 / −42.200 / −15.800 / đã trả 0đ', () => {
  mockOrder = order()
  renderPage()
  expect(screen.getByText('Tổng tiền hàng')).toBeTruthy()
  expect(screen.getByText('58.000 đ')).toBeTruthy()
  expect(screen.getByText('Giảm giá gói')).toBeTruthy()
  expect(screen.getByText('-42.200 đ')).toBeTruthy()
  expect(screen.getByText('Trả bằng gói (đã trả trước)')).toBeTruthy()
  expect(screen.getByText('-15.800 đ')).toBeTruthy()
  expect(screen.getByText('Đã trả')).toBeTruthy()
  expect(screen.getByText('0 đ')).toBeTruthy()
  expect(screen.getByText(/^Trả bằng gói · /)).toBeTruthy()
  // Số BE ghi (7.900 × 2) không là tổng thanh toán
  expect(screen.queryByText('15.800 đ')).toBeNull()
  expect(screen.queryByText('Tổng tiền')).toBeNull()
  expect(screen.queryByText('Cập nhật')).toBeNull()
  expect(screen.queryByText('cancel-dialog')).toBeNull()
})

it('đơn chờ có phương thức gói (lần trả hỏng) giữ cách hiện thường', () => {
  mockOrder = order({
    status: OrderStatus.PENDING,
    payment: {
      paymentMethod: PaymentMethod.SERVICE_PACKAGE,
      statusCode: 'pending',
    },
  })
  renderPage()
  expect(screen.getByText('Tổng tiền')).toBeTruthy()
  expect(screen.queryByText('Đã trả')).toBeNull()
  expect(screen.queryByText('Giảm giá gói')).toBeNull()
  expect(screen.queryByText('Trả bằng gói (đã trả trước)')).toBeNull()
  expect(screen.getAllByText('15.800 đ').length).toBeGreaterThan(0)
  expect(screen.queryByText('0 đ')).toBeNull()
})

it.each([PaymentMethod.SERVICE_PACKAGE, PaymentMethod.POINT])(
  'đã trả (%s) mà đơn còn PENDING ⇒ không có Huỷ / Cập nhật / Thanh toán',
  (paymentMethod) => {
    mockOrder = order({
      status: OrderStatus.PENDING,
      payment: { paymentMethod, statusCode: 'completed' },
    })
    renderPage()
    expect(screen.queryByText('cancel-dialog')).toBeNull()
    expect(screen.queryByText('Cập nhật')).toBeNull()
    expect(screen.queryByText('Thanh toán')).toBeNull()
  },
)

it('đơn chưa trả ⇒ vẫn đủ Huỷ / Cập nhật / Thanh toán', () => {
  mockOrder = order({ status: OrderStatus.PENDING, payment: null })
  renderPage()
  expect(screen.getByText('cancel-dialog')).toBeTruthy()
  expect(screen.getByText('Cập nhật')).toBeTruthy()
  expect(screen.getAllByText('Thanh toán').length).toBeGreaterThan(0)
})
