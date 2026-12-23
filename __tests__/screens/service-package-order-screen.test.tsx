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
  payMyServicePackageOrder,
} from '@/api'
import { QUERYKEY } from '@/constants'
import { useCardOrderPolling } from '@/hooks/use-gift-card-order-payment'
import i18n from '@/i18n'
import { ServicePackageOrderStatus } from '@/types'
import { downloadAndSaveImage } from '@/utils/download-image'
import { showErrorToast, showToast } from '@/utils/toast'

/* eslint-disable @typescript-eslint/no-require-imports */
const mockDismissTo = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ slug: 'ord-1' }),
  router: { dismissTo: (href: string) => mockDismissTo(href) },
}))
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useIsFocused: () => true,
    useFocusEffect: (fn: () => void) => useEffect(fn, [fn]),
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('lucide-react-native', () => ({
  Download: () => null,
  WifiOff: () => null,
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
jest.mock('@/components/ui/skeleton', () => ({ Skeleton: () => null }))
jest.mock('@/components/dialog/confirmation-dialog', () => {
  const { Text } = require('react-native')
  return {
    ConfirmationDialog: (p: {
      isOpen: boolean
      confirmLabel: string
      onConfirm: () => void
    }) => (p.isOpen ? <Text onPress={p.onConfirm}>confirm-cancel</Text> : null),
  }
})
jest.mock('@/api', () => ({
  getMyServicePackageOrder: jest.fn(),
  payMyServicePackageOrder: jest.fn(),
  cancelMyServicePackageOrder: jest.fn(),
  createMyServicePackageOrder: jest.fn(),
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
}))
jest.mock('@/utils/download-image', () => ({
  downloadAndSaveImage: jest.fn(() => Promise.resolve(true)),
}))
/* eslint-enable @typescript-eslint/no-require-imports */

const getOrder = getMyServicePackageOrder as jest.Mock
const pay = payMyServicePackageOrder as jest.Mock
const cancel = cancelMyServicePackageOrder as jest.Mock
const polling = useCardOrderPolling as jest.Mock

const LIST = '/profile/service-packages'
const ORDER_KEY = [QUERYKEY.servicePackages, 'order', 'ord-1']
const QR = 'data:image/png;base64,AAA'

const order = (over: Record<string, unknown> = {}) => ({
  slug: 'ord-1',
  status: ServicePackageOrderStatus.PENDING,
  servicePackageName: 'Gói 30 ly',
  price: 500000,
  payment: null,
  ...over,
})
const withQr = () => order({ payment: { qrCode: QR } })

/** BE giả: `current` là đơn hiện tại mà GET trả về. */
let current: ReturnType<typeof order>
let client: QueryClient
let invalidate: jest.SpyInstance

function renderScreen() {
  const ui = (
    <QueryClientProvider client={client}>
      <ServicePackageOrderScreen />
    </QueryClientProvider>
  )
  const utils = render(ui)
  return { ...utils, again: () => utils.rerender(ui) }
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

beforeEach(() => {
  jest.clearAllMocks()
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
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

test('đơn chờ chưa có QR: tạo QR bank-transfer đúng một lần rồi hiện QR + tiền', async () => {
  current = order()
  const { again } = renderScreen()
  const image = await screen.findByTestId('package-qr-image')
  expect(image.props.source).toBe(QR)
  expect(screen.getByText('500.000 đ')).toBeTruthy()
  again()
  await act(() => client.refetchQueries({ queryKey: ORDER_KEY }))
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
  expect(showErrorToast).toHaveBeenCalledWith(161105)
  expect(pay).toHaveBeenCalledTimes(1)
  fireEvent.press(retry)
  await screen.findByTestId('package-qr-image')
  expect(pay).toHaveBeenCalledTimes(2)
})

test('chuyển completed rồi render lại: toast + điều hướng đúng một lần', async () => {
  const { again } = renderScreen()
  await screen.findByTestId('package-qr-image')
  current = order({ status: ServicePackageOrderStatus.COMPLETED })
  await act(() => client.refetchQueries({ queryKey: ORDER_KEY }))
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

test('tải đơn lỗi: màn lỗi có thử lại', async () => {
  getOrder.mockRejectedValueOnce(new Error('network'))
  renderScreen()
  fireEvent.press(await screen.findByText('Thử lại'))
  expect(await screen.findByTestId('package-qr-image')).toBeTruthy()
})
