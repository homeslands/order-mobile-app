// Màn đơn mua gói đang chờ: tự tạo QR một lần khi đơn chưa có, hỏi trạng thái,
// hoàn tất / đã huỷ / huỷ đơn.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'

import ServicePackageOrderScreen from '@/app/profile/service-package/order/[slug]'
import {
  cancelMyServicePackageOrder,
  createMyServicePackageOrder,
  getMyServicePackageOrder,
  getServicePackagesForSale,
  payMyServicePackageOrder,
} from '@/api'
import { QUERYKEY, SystemLockFeatureGroup } from '@/constants'
import { useCardOrderPolling } from '@/hooks/use-gift-card-order-payment'
import i18n from '@/i18n'
import { ServicePackageOrderStatus } from '@/types'
import { downloadAndSaveImage } from '@/utils/download-image'
import { showErrorToast, showToast } from '@/utils/toast'

/* eslint-disable @typescript-eslint/no-require-imports */
const mockDismissTo = jest.fn()
let mockIsFocused = true
let mockHeld = false
let mockParams: { slug: string; showQr?: string } = { slug: 'ord-1' }
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: { dismissTo: (href: string) => mockDismissTo(href) },
}))
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useIsFocused: () => mockIsFocused,
    usePreventRemove: (held: boolean) => {
      mockHeld = held
    },
    useFocusEffect: (fn: () => void) => useEffect(fn, [fn]),
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('lucide-react-native', () => ({
  Check: () => null,
  ChevronRight: () => null,
  CupSoda: () => null,
  Download: () => null,
  WifiOff: () => null,
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
jest.mock('@/components/service-package/package-buy-skeleton', () => {
  const { View } = require('react-native')
  return { PackageBuySkeleton: () => <View testID="buy-skeleton" /> }
})
jest.mock('@/components/dialog/confirmation-dialog', () => {
  const { Text } = require('react-native')
  return {
    ConfirmationDialog: (p: {
      isOpen: boolean
      description: string
      onConfirm: () => void
    }) =>
      p.isOpen ? (
        <>
          <Text>{p.description}</Text>
          <Text onPress={p.onConfirm}>confirm-cancel</Text>
        </>
      ) : null,
  }
})
jest.mock('@/app/payment/payment-point-confirm-dialog', () => {
  const { Text } = require('react-native')
  return {
    PointConfirmDialog: (p: {
      visible: boolean
      orderSubtotal: number
      onConfirm: () => void
    }) =>
      p.visible ? (
        <Text onPress={p.onConfirm}>{`confirm-xu-${p.orderSubtotal}`}</Text>
      ) : null,
  }
})
let mockCoin: { balance: number; hasData: boolean; isError: boolean }
jest.mock('@/hooks/use-coin-balance', () => ({
  useCoinBalance: () => mockCoin,
}))
jest.mock('@/api', () => ({
  getMyServicePackageOrder: jest.fn(),
  payMyServicePackageOrder: jest.fn(),
  cancelMyServicePackageOrder: jest.fn(),
  createMyServicePackageOrder: jest.fn(),
  getMyServicePackageOrders: jest.fn(),
  getServicePackagesForSale: jest.fn(),
}))
jest.mock('@/hooks/use-gift-card-order-payment', () => ({
  useCardOrderPolling: jest.fn(),
}))
jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => 'orange',
}))
jest.mock('@/stores/user.store', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: { slug: 'u1' } }),
}))
jest.mock('@/utils/toast', () => ({
  showToast: jest.fn(),
  showErrorToast: jest.fn(),
  errorCodes: { 103009: 'toast.initiateQrCodeFail' },
}))
jest.mock('@/utils/download-image', () => ({
  downloadAndSaveImage: jest.fn(() => Promise.resolve(true)),
}))
/* eslint-enable @typescript-eslint/no-require-imports */

const getOrder = getMyServicePackageOrder as jest.Mock
const pay = payMyServicePackageOrder as jest.Mock
const cancel = cancelMyServicePackageOrder as jest.Mock
const forSale = getServicePackagesForSale as jest.Mock
const polling = useCardOrderPolling as jest.Mock

const LIST = '/profile/service-packages'
const ORDER_KEY = [QUERYKEY.servicePackages, 'order', 'ord-1']
const QR = 'data:image/png;base64,AAA'

const order = (over: Record<string, unknown> = {}) => ({
  slug: 'ord-1',
  status: ServicePackageOrderStatus.PENDING,
  servicePackageName: 'Gói 30 ly',
  price: 500000,
  unitPrice: 15000,
  quantity: 30,
  durationDays: 45,
  dailyLimit: 2,
  payment: null,
  ...over,
})
const withQr = () => order({ payment: { qrCode: QR } })

/** Gói mẫu khớp mọi thông số của đơn. */
const template = (over: Record<string, unknown> = {}) => ({
  slug: 'tpl-1',
  name: 'Gói 30 ly',
  description: 'Uống dần trong 45 ngày',
  price: 500000,
  unitPrice: 15000,
  quantity: 30,
  durationDays: 45,
  dailyLimit: 2,
  items: [{ slug: 'i1', product: { slug: 'p1', name: 'Cà phê sữa' } }],
  ...over,
})
const saleList = (...items: unknown[]) => Promise.resolve({ result: { items } })

/** BE giả: `current` là đơn hiện tại mà GET trả về. */
let current: ReturnType<typeof order>
let client: QueryClient
let invalidate: jest.SpyInstance

function renderScreen() {
  // Phần tử mới mỗi lần: cùng một phần tử thì React bỏ qua, không render lại
  const ui = () => (
    <QueryClientProvider client={client}>
      <ServicePackageOrderScreen />
    </QueryClientProvider>
  )
  const utils = render(ui())
  return { ...utils, again: () => utils.rerender(ui()) }
}

/** Tải lại đơn; chờ React Query báo observer (setTimeout 0) ngay trong act. */
const refetchOrder = () =>
  act(async () => {
    await client.refetchQueries({ queryKey: ORDER_KEY })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

beforeEach(() => {
  jest.clearAllMocks()
  mockIsFocused = true
  mockParams = { slug: 'ord-1' }
  forSale.mockImplementation(() => saleList(template()))
  mockCoin = { balance: 600000, hasData: true, isError: false }
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      // Hẹn giờ dọn mutation (5 phút) giữ tiến trình jest không thoát
      mutations: { gcTime: Infinity },
    },
  })
  invalidate = jest.spyOn(client, 'invalidateQueries')
  current = withQr()
  getOrder.mockImplementation(() => Promise.resolve({ result: current }))
  pay.mockImplementation(() => {
    current = withQr()
    return Promise.resolve({ result: current })
  })
  cancel.mockResolvedValue({ result: {} })
})

afterEach(() => client.clear())

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

test('đơn chờ chưa có QR: tạo QR bank-transfer đúng một lần rồi hiện QR + tiền', async () => {
  current = order()
  const { again } = renderScreen()
  const image = await screen.findByTestId('package-qr-image')
  expect(image.props.source).toBe(QR)
  expect(screen.getByText('500.000 đ')).toBeTruthy()
  again()
  await refetchOrder()
  expect(pay).toHaveBeenCalledTimes(1)
  expect(pay).toHaveBeenCalledWith('ord-1', 'bank-transfer')
})

test('đơn chờ đã có QR: không gọi trả tiền, không tạo đơn; lưu được ảnh QR', async () => {
  renderScreen()
  await screen.findByTestId('package-qr-image')
  expect(pay).not.toHaveBeenCalled()
  expect(createMyServicePackageOrder).not.toHaveBeenCalled()
  expect(polling).toHaveBeenLastCalledWith(expect.any(Function), true)
  fireEvent.press(screen.getByText('Lưu ảnh QR'))
  expect(downloadAndSaveImage).toHaveBeenCalledWith(QR, expect.any(String))
})

test('tạo QR lỗi: báo theo mã, không tự lặp, bấm thử lại được', async () => {
  current = order()
  pay.mockRejectedValueOnce({ response: { data: { statusCode: 161105 } } })
  renderScreen()
  const retry = await screen.findByText('Tạo lại mã QR')
  expect(showToast).toHaveBeenCalledWith(
    expect.stringContaining('(mã 161105)'),
    'error',
  )
  expect(pay).toHaveBeenCalledTimes(1)
  fireEvent.press(retry)
  await screen.findByTestId('package-qr-image')
  expect(pay).toHaveBeenCalledTimes(2)
})

test.each([
  ['103009', { data: { statusCode: 103009 } }, '(mã 103009)'],
  ['500', { data: { statusCode: 500 } }, '(mã 500)'],
  ['502 trang HTML', { status: 502, data: '<html>' }, '(mã 502)'],
  ['mất mạng', undefined, '(không kết nối được). Vui lòng thử lại'],
])('tạo QR lỗi %s: lý do nằm lại trên màn', async (_name, response, tail) => {
  const text = `Khởi tạo mã QR thất bại ${tail}`
  current = order()
  pay.mockRejectedValue({ response })
  renderScreen()
  expect((await screen.findByTestId('qr-error')).props.children).toBe(text)
  expect(showToast).not.toHaveBeenCalledWith('toast.requestFailed', 'error')
})

test.each([
  ['thanh toán rỗng', { statusCode: 'pending' }],
  ['chỉ còn QR đã huỷ', { qrCode: QR, statusCode: 'cancelled' }],
])(
  'BE báo thành công mà không có mã QR (%s): báo rõ, không im lặng',
  async (_name, payment) => {
    current = order({ payment })
    pay.mockImplementation(() => Promise.resolve({ result: current }))
    renderScreen()
    const text =
      'Ngân hàng không trả mã QR cho đơn này. Bạn trả bằng xu, hoặc huỷ đơn rồi mua lại'
    expect((await screen.findByTestId('qr-error')).props.children).toBe(text)
    expect(showToast).toHaveBeenCalledWith(text, 'error')
    expect(pay).toHaveBeenCalledTimes(1)
  },
)

describe('đủ thông tin gói như màn mua', () => {
  test('thẻ gói, mô tả, món áp dụng, cách trả, nút chính', async () => {
    renderScreen()
    expect(await screen.findByText('Gói 30 ly')).toBeTruthy()
    for (const text of ['Chờ thanh toán', '30', '45 ngày', '2 ly'])
      expect(screen.getByText(text)).toBeTruthy()
    expect(screen.getByText(/^15\.000/)).toBeTruthy()
    expect(await screen.findByText('Uống dần trong 45 ngày')).toBeTruthy()
    expect(screen.getByText('Cà phê sữa')).toBeTruthy()
    expect(screen.getByTestId('method-point')).toBeTruthy()
    expect(screen.getByTestId('show-qr-button')).toBeTruthy()
  })

  test.each([
    ['gói đã đổi giá', () => saleList(template({ price: 450000 }))],
    ['hai gói giống hệt', () => saleList(template(), template({ slug: 't2' }))],
    ['tải gói bán lỗi', () => Promise.reject(new Error('net'))],
  ])('%s: ẩn món áp dụng, vẫn trả được', async (_name, impl) => {
    forSale.mockImplementation(impl)
    renderScreen()
    await screen.findByTestId('package-qr-image')
    await act(async () => {})
    expect(screen.queryByText('Cà phê sữa')).toBeNull()
    expect(screen.getByText('Gói 30 ly')).toBeTruthy()
  })
})

describe('cuộn tới mã QR', () => {
  const layoutQr = () =>
    fireEvent(screen.getByTestId('package-qr'), 'layout', {
      nativeEvent: { layout: { y: 900 } },
    })
  let scrollTo: jest.SpyInstance
  beforeEach(() => {
    const { ScrollView } =
      jest.requireActual<typeof import('react-native')>('react-native')
    scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo')
    scrollTo.mockImplementation(() => {})
  })
  afterEach(() => scrollTo.mockRestore())

  test('mở từ "Thanh toán tiếp": đứng ở đầu trang, bấm nút mới cuộn', async () => {
    renderScreen()
    await screen.findByTestId('package-qr-image')
    layoutQr()
    expect(scrollTo).not.toHaveBeenCalled()
    fireEvent.press(screen.getByTestId('show-qr-button'))
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  test('vừa mua xong: tự cuộn, khách đã kéo thì thôi', async () => {
    mockParams = { slug: 'ord-1', showQr: '1' }
    renderScreen()
    await screen.findByTestId('package-qr-image')
    layoutQr()
    expect(scrollTo).toHaveBeenCalledTimes(1)
    fireEvent(screen.getByTestId('package-order-scroll'), 'scrollBeginDrag')
    layoutQr()
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })
})

test('chuyển completed rồi render lại: toast + điều hướng đúng một lần', async () => {
  const { again } = renderScreen()
  await screen.findByTestId('package-qr-image')
  current = order({ status: ServicePackageOrderStatus.COMPLETED })
  await refetchOrder()
  await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith(LIST))
  again()
  again()
  expect(mockDismissTo).toHaveBeenCalledTimes(1)
  expect(showToast).toHaveBeenCalledTimes(1)
  expect(showToast).toHaveBeenCalledWith('Đã mua gói', 'success')
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [QUERYKEY.servicePackages],
  })
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [QUERYKEY.profile, 'balance', 'u1'],
  })
  expect(polling).toHaveBeenLastCalledWith(expect.any(Function), false)
})

test.each([
  ServicePackageOrderStatus.CANCELLED,
  ServicePackageOrderStatus.FAIL,
])('đơn %s: báo đã huỷ, nút quay lại', async (status) => {
  current = order({ status })
  renderScreen()
  expect(await screen.findByText('Đơn đã huỷ')).toBeTruthy()
  expect(pay).not.toHaveBeenCalled()
  fireEvent.press(screen.getByText('Quay lại'))
  expect(mockDismissTo).toHaveBeenCalledWith(LIST)
})

test('huỷ đơn: hỏi lại, huỷ, làm mới danh sách rồi quay lại', async () => {
  renderScreen()
  fireEvent.press(await screen.findByText('Huỷ đơn'))
  expect(cancel).not.toHaveBeenCalled()
  fireEvent.press(screen.getByText('confirm-cancel'))
  await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith(LIST))
  expect(cancel).toHaveBeenCalledWith('ord-1')
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [QUERYKEY.servicePackages],
  })
})

test('huỷ đơn lỗi: báo theo mã, hỏi lại đơn, ở lại màn', async () => {
  cancel.mockRejectedValue({ response: { data: { statusCode: 161102 } } })
  renderScreen()
  fireEvent.press(await screen.findByText('Huỷ đơn'))
  const before = getOrder.mock.calls.length
  fireEvent.press(screen.getByText('confirm-cancel'))
  await waitFor(() => expect(showErrorToast).toHaveBeenCalledWith(161102))
  await waitFor(() =>
    expect(getOrder.mock.calls.length).toBeGreaterThan(before),
  )
  expect(mockDismissTo).not.toHaveBeenCalled()
})

/** Mở hộp thoại huỷ khi đơn trên màn còn chờ. */
async function openCancelDialog() {
  renderScreen()
  fireEvent.press(await screen.findByText('Huỷ đơn'))
}

test('hộp thoại huỷ cảnh báo khách đã chuyển khoản', async () => {
  await openCancelDialog()
  expect(
    screen.getByText(
      /Nếu bạn đã chuyển khoản, đừng huỷ\. Chờ vài phút để hệ thống xác nhận\./,
    ),
  ).toBeTruthy()
})

test('xác nhận huỷ nhưng đơn vừa completed: không huỷ, chạy đường hoàn tất', async () => {
  await openCancelDialog()
  current = order({ status: ServicePackageOrderStatus.COMPLETED })
  fireEvent.press(screen.getByText('confirm-cancel'))
  await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith(LIST))
  expect(cancel).not.toHaveBeenCalled()
  expect(showToast).toHaveBeenCalledWith('Đã mua gói', 'success')
})

test('xác nhận huỷ nhưng tiền vừa tới: không huỷ, hiện đang xử lý', async () => {
  await openCancelDialog()
  current = order({ payment: { qrCode: QR, statusCode: 'completed' } })
  fireEvent.press(screen.getByText('confirm-cancel'))
  expect(await screen.findByText('Đã nhận tiền, đang xử lý')).toBeTruthy()
  expect(cancel).not.toHaveBeenCalled()
  expect(mockDismissTo).not.toHaveBeenCalled()
})

test('hỏi lại đơn lỗi khi huỷ: không huỷ, báo lỗi chung, hiện lại QR', async () => {
  await openCancelDialog()
  getOrder.mockRejectedValue(new Error('net'))
  fireEvent.press(screen.getByText('confirm-cancel'))
  await waitFor(() =>
    expect(showToast).toHaveBeenCalledWith('toast.requestFailed', 'error'),
  )
  expect(cancel).not.toHaveBeenCalled()
  expect(await screen.findByTestId('package-qr-image')).toBeTruthy()
})

test('đang huỷ: ẩn QR, khoá nút huỷ, chỉ gửi một lần', async () => {
  let done: (v: unknown) => void = () => {}
  cancel.mockReturnValue(new Promise((r) => (done = r)))
  await openCancelDialog()
  fireEvent.press(screen.getByText('confirm-cancel'))
  await waitFor(() => expect(cancel).toHaveBeenCalledTimes(1))
  expect(screen.queryByTestId('package-qr-image')).toBeNull()
  expect(screen.getByTestId('package-order-spinner')).toBeTruthy()
  fireEvent.press(screen.getByText('Huỷ đơn'))
  expect(screen.queryByText('confirm-cancel')).toBeNull()
  await act(async () => done({ result: {} }))
  expect(cancel).toHaveBeenCalledTimes(1)
})

test('hộp thoại huỷ đang mở mà đơn completed: tự đóng', async () => {
  await openCancelDialog()
  expect(screen.getByText('confirm-cancel')).toBeTruthy()
  current = order({ status: ServicePackageOrderStatus.COMPLETED })
  await refetchOrder()
  expect(screen.queryByText('confirm-cancel')).toBeNull()
})

test.each([
  ['có QR', { qrCode: QR, statusCode: 'completed' }],
  ['chưa có QR', { statusCode: 'completed' }],
])(
  'đơn chờ mà tiền đã tới (%s): không QR, không huỷ, không gọi trả tiền, vẫn hỏi trạng thái',
  async (_name, payment) => {
    current = order({ payment })
    renderScreen()
    expect(await screen.findByText('Đã nhận tiền, đang xử lý')).toBeTruthy()
    expect(screen.queryByTestId('package-qr-image')).toBeNull()
    expect(screen.queryByText('Huỷ đơn')).toBeNull()
    expect(screen.queryByText('Tạo lại mã QR')).toBeNull()
    expect(pay).not.toHaveBeenCalled()
    expect(polling).toHaveBeenLastCalledWith(expect.any(Function), true)
  },
)

test('hoàn tất khi màn không ở trước: làm mới ngay, về lại màn mới báo và rời', async () => {
  const { again } = renderScreen()
  await screen.findByTestId('package-qr-image')
  mockIsFocused = false
  again()
  current = order({ status: ServicePackageOrderStatus.COMPLETED })
  await refetchOrder()
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.servicePackages],
    }),
  )
  expect(mockDismissTo).not.toHaveBeenCalled()
  expect(showToast).not.toHaveBeenCalled()
  mockIsFocused = true
  again()
  expect(mockDismissTo).toHaveBeenCalledTimes(1)
  expect(showToast).toHaveBeenCalledWith('Đã mua gói', 'success')
})

test('tạo QR khi cờ SALE khoá: lời riêng cho mua gói, tải lại cờ', async () => {
  current = order()
  pay.mockRejectedValue({ response: { data: { statusCode: 1010040 } } })
  renderScreen()
  await screen.findByText('Tạo lại mã QR')
  expect(showToast).toHaveBeenCalledWith(
    'toast.servicePackageBuy.saleLocked',
    'error',
  )
  expect(showErrorToast).not.toHaveBeenCalled()
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: [
      QUERYKEY.systemFeatureFlagsByGroup,
      SystemLockFeatureGroup.SERVICE_PACKAGE,
    ],
  })
})

test('tải đơn lỗi: màn lỗi có thử lại', async () => {
  getOrder.mockRejectedValueOnce(new Error('network'))
  renderScreen()
  fireEvent.press(await screen.findByText('Thử lại'))
  expect(await screen.findByTestId('package-qr-image')).toBeTruthy()
})

describe('đổi sang trả bằng xu khi đơn đang chờ', () => {
  /** Chọn xu rồi mở hộp xác nhận. */
  let renderedAgain: (() => void) | null = null
  async function chooseXu() {
    renderedAgain = renderScreen().again
    await screen.findByTestId('package-qr-image')
    fireEvent.press(screen.getByTestId('method-point'))
    expect(screen.queryByTestId('package-qr-image')).toBeNull()
    fireEvent.press(screen.getByText('Trả 500.000 xu'))
  }
  const confirmXu = () =>
    act(async () => fireEvent.press(screen.getByText('confirm-xu-500000')))

  test('mặc định QR; chọn xu, xác nhận ⇒ trả point trên chính đơn này, báo và về một lần', async () => {
    await chooseXu()
    expect(pay).not.toHaveBeenCalled()
    pay.mockImplementation(() => {
      current = order({ status: ServicePackageOrderStatus.COMPLETED })
      return Promise.resolve({ result: current })
    })
    await confirmXu()
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith(LIST))
    await refetchOrder()
    expect(pay).toHaveBeenCalledTimes(1)
    expect(pay).toHaveBeenCalledWith('ord-1', 'point')
    expect(createMyServicePackageOrder).not.toHaveBeenCalled()
    expect(mockDismissTo).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledWith('Đã mua gói', 'success')
  })

  test('đổi lại chuyển khoản: hiện lại đúng QR cũ, không gọi trả tiền', async () => {
    renderScreen()
    await screen.findByTestId('package-qr-image')
    fireEvent.press(screen.getByTestId('method-point'))
    fireEvent.press(screen.getByTestId('method-bank-transfer'))
    expect(screen.getByTestId('package-qr-image')).toBeTruthy()
    expect(pay).not.toHaveBeenCalled()
  })

  test('không đủ xu: dòng xu bị khoá, vẫn hiện QR', async () => {
    mockCoin = { balance: 100000, hasData: true, isError: false }
    renderScreen()
    await screen.findByTestId('package-qr-image')
    expect(screen.getByText('Thiếu 400.000 xu')).toBeTruthy()
    expect(screen.getByTestId('method-point')).toBeDisabled()
  })

  test('tiền chuyển khoản vừa tới: không trừ xu, hiện đang xử lý', async () => {
    await chooseXu()
    current = order({ payment: { qrCode: QR, statusCode: 'completed' } })
    await confirmXu()
    expect(await screen.findByText('Đã nhận tiền, đang xử lý')).toBeTruthy()
    expect(pay).not.toHaveBeenCalled()
  })

  test('BE từ chối, QR cũ đã huỷ: báo lỗi, KHÔNG huỷ đơn, không hiện QR chết', async () => {
    await chooseXu()
    pay.mockImplementation(() => {
      current = order({ payment: { qrCode: QR, statusCode: 'cancelled' } })
      return Promise.reject(
        Object.assign(new Error('x'), {
          response: { data: { statusCode: 158205 } },
        }),
      )
    })
    await confirmXu()
    await waitFor(() => expect(showErrorToast).toHaveBeenCalledWith(158205))
    await refetchOrder()
    expect(cancel).not.toHaveBeenCalled()
    expect(mockDismissTo).not.toHaveBeenCalled()
    fireEvent.press(screen.getByTestId('method-bank-transfer'))
    expect(pay).toHaveBeenLastCalledWith('ord-1', 'bank-transfer')
  })

  /** BE huỷ QR rồi từ chối trả xu; `during` chạy ngay lúc bị từ chối. */
  const rejectXu = (during: () => void) =>
    pay.mockImplementation(() => {
      during()
      return Promise.reject(
        Object.assign(new Error('x'), {
          response: { data: { statusCode: 158205 } },
        }),
      )
    })

  test('trả xu không thành, số dư về trước đơn: giữ spinner, không nháy QR cũ', async () => {
    await chooseXu()
    let release: () => void = () => {}
    rejectXu(() => {
      const dead = order({ payment: { qrCode: QR, statusCode: 'cancelled' } })
      // Lần hỏi lại của hook trả ngay; các lần tải lại của màn thì treo
      getOrder.mockResolvedValueOnce({ result: dead }).mockImplementation(
        () =>
          new Promise((resolve) => {
            release = () => resolve({ result: dead })
          }),
      )
      mockCoin = { balance: 100000, hasData: true, isError: false }
    })
    await confirmXu()
    await waitFor(() => expect(showErrorToast).toHaveBeenCalledWith(158205))
    expect(screen.getByTestId('package-order-spinner')).toBeTruthy()
    expect(screen.queryByTestId('package-qr-image')).toBeNull()
    expect(mockHeld).toBe(false)
    await act(async () => release())
    expect(screen.queryByTestId('package-qr-image')).toBeNull()
  })

  test('trả xu không thành và tải lại đơn lỗi: không QR cũ, không tạo QR mới, tới khi có đơn mới', async () => {
    await chooseXu()
    rejectXu(() => {
      const dead = order({ payment: { qrCode: QR, statusCode: 'cancelled' } })
      getOrder
        .mockResolvedValueOnce({ result: dead })
        .mockRejectedValue(new Error('net'))
      mockCoin = { balance: 100000, hasData: true, isError: false }
    })
    await confirmXu()
    const retry = await screen.findByText('Thử lại')
    expect(screen.queryByTestId('package-qr-image')).toBeNull()
    expect(screen.queryByText('Huỷ đơn')).toBeNull()
    expect(pay).toHaveBeenCalledTimes(1)
    // Hoá ra xu đã trừ: có đơn mới thì chạy đường hoàn tất
    current = order({ status: ServicePackageOrderStatus.COMPLETED })
    getOrder.mockImplementation(() => Promise.resolve({ result: current }))
    await act(async () => fireEvent.press(retry))
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledTimes(1))
    expect(pay).toHaveBeenCalledTimes(1)
  })

  test('trả xu xong khi màn không ở trước: đợi về lại màn mới rời, không báo hai lần', async () => {
    let done: () => void = () => {}
    await chooseXu()
    pay.mockReturnValue(
      new Promise((resolve) => {
        done = () => {
          current = order({ status: ServicePackageOrderStatus.COMPLETED })
          resolve({ result: current })
        }
      }),
    )
    await confirmXu()
    mockIsFocused = false
    renderedAgain!()
    await act(async () => done())
    expect(mockDismissTo).not.toHaveBeenCalled()
    mockIsFocused = true
    renderedAgain!()
    expect(mockDismissTo).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledTimes(1)
  })

  test('đang trả xu: khoá đổi cách trả và huỷ đơn, giữ khách ở lại màn', async () => {
    let done: (v: unknown) => void = () => {}
    await chooseXu()
    pay.mockReturnValue(new Promise((r) => (done = r)))
    await confirmXu()
    expect(screen.getByTestId('package-order-spinner')).toBeTruthy()
    expect(screen.getByTestId('method-bank-transfer')).toBeDisabled()
    expect(mockHeld).toBe(true)
    fireEvent.press(screen.getByText('Huỷ đơn'))
    expect(screen.queryByText('confirm-cancel')).toBeNull()
    await act(async () => done({ result: {} }))
    // Mở khoá trước khi app tự rời màn
    expect(mockHeld).toBe(false)
    expect(mockDismissTo).toHaveBeenCalledTimes(1)
  })

  test('đang hỏi huỷ mà hết đủ xu: không tự tạo QR dưới hộp thoại', async () => {
    const { again } = renderScreen()
    await screen.findByTestId('package-qr-image')
    fireEvent.press(screen.getByTestId('method-point'))
    current = order()
    await refetchOrder()
    fireEvent.press(screen.getByText('Huỷ đơn'))
    mockCoin = { balance: 100000, hasData: true, isError: false }
    again()
    expect(screen.getByText('confirm-cancel')).toBeTruthy()
    expect(pay).not.toHaveBeenCalled()
    // Huỷ luôn: vẫn không có QR nào được tạo
    await act(async () => fireEvent.press(screen.getByText('confirm-cancel')))
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith(LIST))
    expect(pay).not.toHaveBeenCalled()
  })
})
