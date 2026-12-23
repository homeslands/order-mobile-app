// Màn mua gói: thẻ xem trước, chọn xu / QR theo số dư, kết quả mua, gói không
// còn bán (đúng một toast rồi quay lại), cờ SALE khoá.
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'

import ServicePackageBuyScreen from '@/app/profile/service-package/buy/[slug]'
import { getServicePackageTemplate } from '@/api'
import { QUERYKEY } from '@/constants'
import i18n from '@/i18n'
import { resolveGlobalErrorCode } from '@/lib/global-error-gate'
import { showErrorToast, showToast } from '@/utils/toast'

/* eslint-disable @typescript-eslint/no-require-imports */
const mockBack = jest.fn()
const mockDismissTo = jest.fn()
const mockReplace = jest.fn()
const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ slug: 'tpl-1' }),
  router: {
    back: () => mockBack(),
    dismissTo: (href: unknown) => mockDismissTo(href),
    replace: (href: unknown) => mockReplace(href),
    push: (href: string) => mockPush(href),
  },
}))
let mockIsFocused = true
let mockHeld = false
let mockOnBlocked: () => void = () => {}
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockIsFocused,
  usePreventRemove: (held: boolean, onBlocked: () => void) => {
    mockHeld = held
    mockOnBlocked = onBlocked
  },
}))
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('react-native-svg', () => {
  const { View } = require('react-native')
  return { __esModule: true, default: View, Circle: View, Line: View }
})
jest.mock('lucide-react-native', () => ({
  Check: () => null,
  ChevronRight: () => null,
  CupSoda: () => null,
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
jest.mock('@/app/payment/payment-point-confirm-dialog', () => {
  const { Text } = require('react-native')
  return {
    PointConfirmDialog: (p: {
      visible: boolean
      orderSubtotal: number
      coinBalance: number
      onConfirm: () => void
    }) =>
      p.visible ? (
        <Text
          onPress={p.onConfirm}
        >{`confirm-xu ${p.orderSubtotal} ${p.coinBalance}`}</Text>
      ) : null,
  }
})
jest.mock('@/components/dialog/confirmation-dialog', () => {
  const { Text } = require('react-native')
  return {
    ConfirmationDialog: (p: {
      isOpen: boolean
      title: string
      confirmLabel: string
      onConfirm: () => void
    }) =>
      p.isOpen ? (
        <>
          <Text>{p.title}</Text>
          <Text onPress={p.onConfirm}>{p.confirmLabel}</Text>
        </>
      ) : null,
  }
})
jest.mock('@/api', () => ({ getServicePackageTemplate: jest.fn() }))
const mockBuy = jest.fn()
let mockBuying = false
jest.mock('@/hooks/use-package-purchase', () => ({
  usePackagePurchase: () => ({ buy: mockBuy, isBuying: mockBuying }),
}))
let mockCoin: {
  balance: number
  hasData: boolean
  isLoading: boolean
  isError: boolean
}
jest.mock('@/hooks/use-coin-balance', () => ({
  useCoinBalance: () => mockCoin,
}))
let mockSaleLocked = false
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageSale: () => ({ saleLocked: mockSaleLocked }),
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
}))
/* eslint-enable @typescript-eslint/no-require-imports */

const getTemplate = getServicePackageTemplate as jest.Mock
const TEMPLATE_KEY = [QUERYKEY.servicePackages, 'template', 'tpl-1']
const FOR_SALE_KEY = [QUERYKEY.servicePackages, 'forSale']

const template = {
  slug: 'tpl-1',
  name: 'Gói 30 ly',
  description: 'Uống cả tháng',
  price: 299000,
  unitPrice: 10000,
  quantity: 30,
  packageFee: 0,
  durationDays: 45,
  dailyLimit: 2,
  isActive: true,
  items: [{ slug: 'i1', product: { slug: 'p1', name: 'Trà đào' } }],
}

const knownBalance = (balance: number) => ({
  balance,
  hasData: true,
  isLoading: false,
  isError: false,
})
const loadingBalance = {
  balance: 0,
  hasData: false,
  isLoading: true,
  isError: false,
}
const apiError = (statusCode: number) => ({
  response: { data: { statusCode } },
})

let client: QueryClient

function renderScreen() {
  const ui = () => (
    <QueryClientProvider client={client}>
      <ServicePackageBuyScreen />
    </QueryClientProvider>
  )
  const utils = render(ui())
  return { ...utils, again: () => utils.rerender(ui()) }
}

const radio = (method: 'point' | 'bank-transfer') =>
  screen.getByTestId(`method-${method}`)
const selected = (method: 'point' | 'bank-transfer') =>
  radio(method).props.accessibilityState.selected
const disabled = (method: 'point' | 'bank-transfer') =>
  radio(method).props.accessibilityState.disabled
const buyButton = () => screen.findByText('Mua gói · 299.000 đ')

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

beforeEach(() => {
  jest.clearAllMocks()
  mockBuying = false
  mockIsFocused = true
  mockSaleLocked = false
  mockCoin = knownBalance(500000)
  // Cùng cách toast chung như lib/query-client
  client = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        const code = resolveGlobalErrorCode(query.meta, error)
        if (code) showErrorToast(code)
      },
    }),
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  getTemplate.mockResolvedValue({ result: template })
})

afterEach(() => client.clear())

test('thẻ xem trước từ gói mẫu, mô tả và món áp dụng', async () => {
  renderScreen()
  expect(await screen.findByText('Gói 30 ly')).toBeTruthy()
  expect(screen.getByText('Chưa mua')).toBeTruthy()
  expect(screen.getByText('30')).toBeTruthy()
  expect(screen.getByText('10.000 đ')).toBeTruthy()
  expect(screen.getByText('45 ngày')).toBeTruthy()
  expect(screen.getByText('2 ly')).toBeTruthy()
  expect(screen.getByText('Uống cả tháng')).toBeTruthy()
  expect(screen.getByText('Trà đào')).toBeTruthy()
})

test('không đủ xu: mục xu mờ + "Thiếu", chọn QR; mua → mở đơn chờ', async () => {
  mockCoin = knownBalance(100000)
  mockBuy.mockResolvedValue({ kind: 'qr', orderSlug: 'ord-1' })
  renderScreen()
  const button = await buyButton()
  expect(screen.getByText('Thiếu 199.000 xu')).toBeTruthy()
  expect(disabled('point')).toBe(true)
  expect(selected('bank-transfer')).toBe(true)
  fireEvent.press(radio('point'))
  expect(selected('point')).toBe(false)
  await act(async () => fireEvent.press(button))
  expect(mockBuy).toHaveBeenCalledWith('tpl-1', 'bank-transfer')
  expect(mockReplace).toHaveBeenCalledWith({
    pathname: '/profile/service-package/order/[slug]',
    params: { slug: 'ord-1', showQr: '1' },
  })
})

test('đủ xu: chọn sẵn xu, hỏi lại rồi mới mua; trả xong thì về Gói của tôi', async () => {
  mockBuy.mockResolvedValue({ kind: 'paid' })
  renderScreen()
  const button = await buyButton()
  expect(screen.getByText('Số dư: 500.000 xu')).toBeTruthy()
  expect(selected('point')).toBe(true)
  fireEvent.press(button)
  expect(mockBuy).not.toHaveBeenCalled()
  await act(async () =>
    fireEvent.press(screen.getByText('confirm-xu 299000 500000')),
  )
  expect(mockBuy).toHaveBeenCalledWith('tpl-1', 'point')
  expect(mockDismissTo).toHaveBeenCalledWith('/profile/service-packages')
  // Hook đã toast, màn không toast lại
  expect(showToast).not.toHaveBeenCalled()
})

test('đơn mua còn chờ: mở đơn đó', async () => {
  mockCoin = knownBalance(0)
  mockBuy.mockResolvedValue({ kind: 'openPending', orderSlug: 'ord-9' })
  renderScreen()
  const button = await buyButton()
  await act(async () => fireEvent.press(button))
  expect(mockReplace).toHaveBeenCalledWith(
    expect.objectContaining({ params: { slug: 'ord-9' } }),
  )
})

test('cần số điện thoại: nhắc liên hệ nhân viên, một nút đóng', async () => {
  mockCoin = knownBalance(0)
  mockBuy.mockResolvedValue({ kind: 'needPhone' })
  renderScreen()
  const button = await buyButton()
  await act(async () => fireEvent.press(button))
  expect(screen.getByText('Cần số điện thoại để mua gói')).toBeTruthy()
  fireEvent.press(screen.getByText('Đã hiểu'))
  expect(mockPush).not.toHaveBeenCalled()
  expect(screen.queryByText('Cần số điện thoại để mua gói')).toBeNull()
})

test('mua lỗi: ở lại màn', async () => {
  mockCoin = knownBalance(0)
  mockBuy.mockResolvedValue({ kind: 'failed' })
  renderScreen()
  const button = await buyButton()
  await act(async () => fireEvent.press(button))
  expect(mockBack).not.toHaveBeenCalled()
  expect(mockReplace).not.toHaveBeenCalled()
  expect(showToast).not.toHaveBeenCalled()
})

test('đang mua: giữ khách ở lại và nhắc chờ; xong thì mở khoá', async () => {
  const { again } = renderScreen()
  await buyButton()
  expect(mockHeld).toBe(false)
  mockBuying = true
  again()
  expect(mockHeld).toBe(true)
  mockOnBlocked()
  expect(showToast).toHaveBeenCalledWith(
    'toast.servicePackageBuy.paying',
    'info',
  )
  mockBuying = false
  again()
  expect(mockHeld).toBe(false)
})

test('mua xong khi màn không ở trước: đợi về lại màn mới điều hướng', async () => {
  mockIsFocused = false
  mockBuy.mockResolvedValue({ kind: 'paid' })
  const { again } = renderScreen()
  fireEvent.press(await buyButton())
  await act(async () =>
    fireEvent.press(screen.getByText('confirm-xu 299000 500000')),
  )
  expect(mockDismissTo).not.toHaveBeenCalled()
  mockIsFocused = true
  again()
  expect(mockDismissTo).toHaveBeenCalledWith('/profile/service-packages')
})

test('gói hết bán trong lúc đang mua: đợi mua xong mới quay lại', async () => {
  const { again } = renderScreen()
  await buyButton()
  mockBuying = true
  again()
  getTemplate.mockRejectedValue(apiError(161007))
  await act(async () => {
    await client.refetchQueries({ queryKey: TEMPLATE_KEY })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(mockBack).not.toHaveBeenCalled()
  mockBuying = false
  again()
  expect(mockBack).toHaveBeenCalledTimes(1)
})

test('đã rời màn khi đang mua: không điều hướng nữa', async () => {
  mockCoin = knownBalance(0)
  let done: (v: unknown) => void = () => {}
  mockBuy.mockReturnValue(new Promise((r) => (done = r)))
  const { unmount } = renderScreen()
  fireEvent.press(await buyButton())
  unmount()
  await act(async () => done({ kind: 'qr', orderSlug: 'ord-1' }))
  expect(mockReplace).not.toHaveBeenCalled()
})

test('số dư chưa tải: không tính "Thiếu"; có số dư rồi mới chọn sẵn xu', async () => {
  mockCoin = loadingBalance
  const { again } = renderScreen()
  await buyButton()
  expect(screen.queryByText(/Thiếu/)).toBeNull()
  expect(screen.getByTestId('xu-balance-loading')).toBeTruthy()
  expect(disabled('point')).toBe(true)
  expect(selected('bank-transfer')).toBe(true)
  mockCoin = knownBalance(500000)
  again()
  expect(selected('point')).toBe(true)
})

test('số dư đang tải: khoá nút mua; khách tự chọn QR thì mua được ngay', async () => {
  mockCoin = loadingBalance
  mockBuy.mockResolvedValue({ kind: 'failed' })
  renderScreen()
  fireEvent.press(await buyButton())
  expect(mockBuy).not.toHaveBeenCalled()
  expect(
    screen.getByTestId('buy-button').props.accessibilityState.disabled,
  ).toBe(true)
  fireEvent.press(radio('bank-transfer'))
  await act(async () => fireEvent.press(await buyButton()))
  expect(mockBuy).toHaveBeenCalledWith('tpl-1', 'bank-transfer')
})

test('số dư về sau không ghi đè lựa chọn của khách', async () => {
  mockCoin = loadingBalance
  const { again } = renderScreen()
  await buyButton()
  fireEvent.press(radio('bank-transfer'))
  mockCoin = knownBalance(500000)
  again()
  expect(selected('bank-transfer')).toBe(true)
})

test('tải số dư lỗi: xu mờ, không "Thiếu", vẫn mua bằng QR được', async () => {
  mockCoin = { ...loadingBalance, isLoading: false, isError: true }
  renderScreen()
  await buyButton()
  expect(screen.queryByText(/Thiếu/)).toBeNull()
  expect(screen.queryByTestId('xu-balance-loading')).toBeNull()
  expect(disabled('point')).toBe(true)
  expect(selected('bank-transfer')).toBe(true)
})

test('xu đang chọn mà hết đủ: chuyển sang QR', async () => {
  const { again } = renderScreen()
  await buyButton()
  fireEvent.press(radio('point'))
  mockCoin = knownBalance(1000)
  again()
  expect(selected('bank-transfer')).toBe(true)
})

test('đang mua: khoá nút và các cách trả', async () => {
  mockBuying = true
  renderScreen()
  const button = await screen.findByTestId('buy-button')
  expect(button.props.accessibilityState.disabled).toBe(true)
  expect(screen.getByTestId('buy-progress')).toBeTruthy()
  expect(disabled('point')).toBe(true)
  expect(disabled('bank-transfer')).toBe(true)
})

test('cờ SALE khoá: không nút mua, không chọn cách trả, lời hỏi nhân viên', async () => {
  mockSaleLocked = true
  renderScreen()
  await screen.findByText('Gói 30 ly')
  expect(screen.queryByTestId('buy-button')).toBeNull()
  expect(screen.queryByTestId('method-bank-transfer')).toBeNull()
  expect(
    screen.getByText('Gói được bán tại quầy — hỏi nhân viên khi đến cửa hàng.'),
  ).toBeTruthy()
})

test.each([161001, 161007])(
  'gói không còn bán (%s): đúng một toast, quay lại một lần, làm mới danh sách',
  async (code) => {
    getTemplate.mockRejectedValue(apiError(code))
    const invalidate = jest.spyOn(client, 'invalidateQueries')
    const { again } = renderScreen()
    await waitFor(() => expect(mockBack).toHaveBeenCalled())
    again()
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(showErrorToast).toHaveBeenCalledTimes(1)
    expect(showErrorToast).toHaveBeenCalledWith(code)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FOR_SALE_KEY })
  },
)

test('gói ngừng bán lúc bấm mua: hook đã toast, màn chỉ quay lại', async () => {
  mockCoin = knownBalance(0)
  mockBuy.mockResolvedValue({ kind: 'failed' })
  renderScreen()
  const button = await buyButton()
  await act(async () => fireEvent.press(button))
  getTemplate.mockRejectedValue(apiError(161007))
  await act(() => client.refetchQueries({ queryKey: TEMPLATE_KEY }))
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1))
  expect(showErrorToast).not.toHaveBeenCalled()
})

test('mua xong, gói mẫu tải lại lỗi: không quay lại lần nữa', async () => {
  mockCoin = knownBalance(0)
  mockBuy.mockResolvedValue({ kind: 'qr', orderSlug: 'ord-1' })
  renderScreen()
  const button = await buyButton()
  await act(async () => fireEvent.press(button))
  getTemplate.mockRejectedValue(apiError(161007))
  await act(() => client.refetchQueries({ queryKey: TEMPLATE_KEY }))
  expect(mockBack).not.toHaveBeenCalled()
  expect(showErrorToast).not.toHaveBeenCalled()
})

test('tải gói lỗi khác: màn lỗi có thử lại', async () => {
  getTemplate.mockRejectedValueOnce(new Error('network'))
  renderScreen()
  fireEvent.press(await screen.findByText('Thử lại'))
  expect(await screen.findByText('Gói 30 ly')).toBeTruthy()
  expect(mockBack).not.toHaveBeenCalled()
})
