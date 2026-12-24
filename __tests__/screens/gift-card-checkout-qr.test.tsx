// Màn thanh toán đơn thẻ, bấm "Tạo mã QR thanh toán": không có mã thì luôn nói
// rõ lý do trên màn (kèm số mã lỗi), không im lặng. Đơn đã có thanh toán mà
// không có ảnh QR ⇒ BE trả lại đúng thanh toán rỗng đó, bấm nữa vô ích ⇒ mời
// đặt đơn mới.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'

import GiftCardPaymentScreen from '@/app/gift-card/checkout/[slug]'
import i18n from '@/i18n'

let mockFrom: string | undefined
const mockInitiate = jest.fn()
jest.mock('@/api', () => ({
  initiateCardOrderPayment: (d: unknown) => mockInitiate(d),
}))
type MockOrder = Record<string, unknown> & {
  payment: { slug: string; qrCode: string | null } | null
}
let mockOrder: MockOrder
const mockRefetch = jest.fn()
jest.mock('@/hooks/use-gift-card-order-payment', () => ({
  // Như query thật: hỏi lại xong thì đơn trên màn đổi theo
  useGiftCardOrderPayment: () => {
    const { useState } = jest.requireActual<typeof import('react')>('react')
    const [order, setOrder] = useState(mockOrder)
    const refetch = async () => {
      const res = (await mockRefetch()) as { data: MockOrder }
      setOrder(res.data)
      return res
    }
    return { order, isPending: false, refetch }
  },
  useCardOrderPolling: () => {},
}))
jest.mock('@/hooks/use-animated-countdown', () => ({
  useAnimatedCountdown: () => ({ value: 100 }),
}))
jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => 'orange',
}))
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ slug: 'co1', from: mockFrom }),
  useRouter: () => ({}),
}))
jest.mock('@react-navigation/native', () => ({ useFocusEffect: () => {} }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('lucide-react-native', () => ({
  CircleX: () => null,
  Download: () => null,
  Smartphone: () => null,
  Timer: () => null,
  WifiOff: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
/* eslint-enable @typescript-eslint/no-require-imports */
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/layout', () => ({ ScreenContainer: () => null }))
jest.mock('@/components/ui', () => ({ Skeleton: () => null }))
const mockBack = jest.fn()
const mockReplace = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: {
    back: () => mockBack(),
    replace: (h: string) => mockReplace(h),
  },
  scheduleTransitionTask: () => {},
}))
jest.mock('@/stores', () => ({ useNotificationStore: () => false }))
jest.mock('@/providers/toast-provider', () => ({
  showToastInternal: jest.fn(),
}))
jest.mock('@/utils', () => ({
  downloadAndSaveImage: jest.fn(),
  formatCurrency: String,
  formatPoints: String,
  showErrorToastMessage: jest.fn(),
  showToast: jest.fn(),
}))

const NO_IMAGE = 'Ngân hàng không trả mã QR cho đơn này. Vui lòng đặt đơn mới.'
const GENERATE = 'Tạo mã QR thanh toán'
const withPayment = (qrCode: string | null): MockOrder => ({
  ...mockOrder,
  payment: { slug: 'p1', qrCode },
})

const setup = () => {
  const client = new QueryClient({
    defaultOptions: { mutations: { gcTime: Infinity } },
  })
  render(
    <QueryClientProvider client={client}>
      <GiftCardPaymentScreen />
    </QueryClientProvider>,
  )
}
const pressGenerate = async () => {
  fireEvent.press(screen.getByText(GENERATE))
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

beforeEach(async () => {
  await i18n.changeLanguage('vi')
  jest.clearAllMocks()
  mockFrom = 'buy'
  mockOrder = {
    slug: 'co1',
    paymentStatus: 'pending',
    orderDate: new Date().toISOString(),
    cardTitle: 'Thẻ 200',
    cardPrice: 200000,
    cardPoint: 200000,
    quantity: 1,
    totalAmount: 200000,
    payment: null,
  }
  mockRefetch.mockImplementation(() => Promise.resolve({ data: mockOrder }))
})

it('đơn chưa có thanh toán: nút tạo mã, không báo lỗi gì', () => {
  setup()
  expect(screen.getByText(GENERATE)).toBeTruthy()
  expect(screen.queryByTestId('qr-error')).toBeNull()
})

it('BE báo thành công nhưng không có mã QR ⇒ nói rõ, nút thành Đặt hàng lại', async () => {
  mockInitiate.mockResolvedValue({ result: withPayment(null) })
  setup()
  await pressGenerate()
  expect(screen.getByTestId('qr-error')).toHaveTextContent(NO_IMAGE)
  expect(screen.queryByText(GENERATE)).toBeNull()
  fireEvent.press(screen.getByText('Đặt hàng lại'))
  expect(mockBack).toHaveBeenCalled()
})

it.each([
  ['SELF', '/gift-card/buy?intent=self'],
  ['GIFT', '/gift-card/buy?intent=gift'],
  ['BUY', '/gift-card/buy?intent=gift&method=code'],
])('mở từ danh sách đơn, đơn %s: Đặt hàng lại mở màn mua', (type, href) => {
  mockFrom = undefined
  mockOrder = { ...withPayment(null), type }
  setup()
  fireEvent.press(screen.getByText('Đặt hàng lại'))
  expect(mockReplace).toHaveBeenCalledWith(href)
  expect(mockBack).not.toHaveBeenCalled()
})

it('mở đơn đã có thanh toán rỗng ⇒ báo ngay, không chờ bấm', () => {
  mockOrder = withPayment(null)
  setup()
  expect(screen.getByTestId('qr-error')).toHaveTextContent(NO_IMAGE)
  expect(screen.queryByText(GENERATE)).toBeNull()
})

it.each([
  [
    'mã có trong bảng',
    { response: { data: { statusCode: 103008 } } },
    /\(mã 103008\)$/,
  ],
  [
    'mã lạ',
    { response: { data: { statusCode: 158109 } } },
    /^Khởi tạo mã QR.*\(mã 158109\)$/,
  ],
  [
    '502 trả HTML',
    { response: { status: 502, data: '<html>' } },
    /\(mã 502\)$/,
  ],
  ['hết giờ chờ', { code: 'ECONNABORTED' }, /hết giờ chờ/],
  ['mất mạng', { code: 'ERR_NETWORK' }, /không kết nối được/],
])(
  'lỗi %s ⇒ lý do hiện trên màn, vẫn bấm lại được',
  async (_l, error, text) => {
    mockInitiate.mockRejectedValue(error)
    setup()
    await pressGenerate()
    expect(screen.getByTestId('qr-error')).toHaveTextContent(text)
    expect(screen.getByText(GENERATE)).toBeTruthy()
  },
)

it('phản hồi lỗi nhưng hỏi lại đơn đã có mã QR ⇒ không báo lỗi', async () => {
  mockInitiate.mockRejectedValue({ code: 'ECONNABORTED' })
  mockRefetch.mockResolvedValue({
    data: withPayment('data:image/png;base64,x'),
  })
  setup()
  await pressGenerate()
  expect(screen.queryByTestId('qr-error')).toBeNull()
})

it('bấm lại ⇒ xoá lỗi cũ; tạo được mã thì hiện QR', async () => {
  mockInitiate.mockRejectedValueOnce({ code: 'ERR_NETWORK' })
  setup()
  await pressGenerate()
  expect(screen.getByTestId('qr-error')).toBeTruthy()
  mockInitiate.mockResolvedValue({
    result: withPayment('data:image/png;base64,x'),
  })
  await pressGenerate()
  expect(screen.queryByTestId('qr-error')).toBeNull()
  expect(screen.getByText('Kiểm tra trạng thái')).toBeTruthy()
})
