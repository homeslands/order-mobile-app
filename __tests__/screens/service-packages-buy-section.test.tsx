// "Gói của tôi": thẻ đơn mua chờ và mục "Gói đang bán" khi khách chưa có gói
// đang dùng.
import {
  focusManager,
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

import ServicePackagesScreen from '@/app/profile/service-packages'
import { cancelMyServicePackageOrder, getMyServicePackageOrder } from '@/api'
import { QUERYKEY, ServicePackageStatus } from '@/constants'
import { useMyServicePackages } from '@/hooks/use-service-package'
import {
  usePendingServicePackageOrder,
  useServicePackagesForSale,
} from '@/hooks/use-service-package-buy'
import { useServicePackageSale } from '@/hooks/use-service-package-use'
import i18n from '@/i18n'
import { showErrorToast, showToast } from '@/utils/toast'

/* eslint-disable @typescript-eslint/no-require-imports */
const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  router: { push: (href: unknown) => mockPush(href) },
}))
let mockFocus: () => (() => void) | void
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useFocusEffect: (fn: () => void) => {
      mockFocus = fn
      useEffect(fn, [fn])
    },
  }
})
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@shopify/flash-list', () => {
  const { ScrollView, View } = require('react-native')
  return {
    FlashList: (p: {
      data: unknown[]
      renderItem: (i: { item: unknown; index: number }) => React.ReactNode
      ListHeaderComponent: React.ReactNode
      ListEmptyComponent: React.ReactNode
      refreshControl: React.ReactElement
    }) => (
      <ScrollView testID="list" refreshControl={p.refreshControl as never}>
        {p.ListHeaderComponent}
        {p.data.length === 0
          ? p.ListEmptyComponent
          : p.data.map((item, index) => (
              <View key={index}>{p.renderItem({ item, index })}</View>
            ))}
      </ScrollView>
    ),
  }
})
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('lucide-react-native', () => ({
  ChevronRight: () => null,
  Package: () => null,
  WifiOff: () => null,
}))
jest.mock('@/components/menu/menu-source-tabs', () => ({
  openPackageMenu: jest.fn(),
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/service-package/package-summary-card', () => ({
  PackageInfoCard: () => null,
  PackageSummaryCard: () => null,
}))
jest.mock('@/components/service-package/service-package-rows', () => ({
  packageToRow: (p: { slug: string }) => ({
    key: p.slug,
    Icon: () => null,
    title: p.slug,
    value: '',
    valueColor: 'black',
    onPress: () => {},
  }),
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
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
jest.mock('@/api', () => ({
  cancelMyServicePackageOrder: jest.fn(),
  getMyServicePackageOrder: jest.fn(),
}))
jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => 'orange',
}))
jest.mock('@/hooks/use-run-after-transition', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    useRunAfterTransition: (fn: () => void) => useEffect(() => fn(), []),
  }
})
jest.mock('@/hooks/use-service-package', () => ({
  useMyServicePackages: jest.fn(),
}))
jest.mock('@/hooks/use-service-package-buy', () => ({
  usePendingServicePackageOrder: jest.fn(),
  useServicePackagesForSale: jest.fn(),
}))
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => ({ enabled: false }),
  useServicePackageSale: jest.fn(),
}))
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: { slug: 'u1' } }),
}))
jest.mock('@/utils/toast', () => ({
  showToast: jest.fn(),
  showErrorToast: jest.fn(),
}))
/* eslint-enable @typescript-eslint/no-require-imports */

const usePackages = useMyServicePackages as jest.Mock
const usePending = usePendingServicePackageOrder as jest.Mock
const useForSale = useServicePackagesForSale as jest.Mock
const useSale = useServicePackageSale as jest.Mock
const cancel = cancelMyServicePackageOrder as jest.Mock
const getOrder = getMyServicePackageOrder as jest.Mock

const template = (n: number) => ({
  slug: `tpl-${n}`,
  name: `Gói mẫu ${n}`,
  image: null,
  price: 500000,
  unitPrice: 25000,
  quantity: 20,
  durationDays: 30,
  dailyLimit: 2,
})
const ORDER = { slug: 'ord-1', servicePackageName: 'Gói chờ', price: 450000 }

const refetchPackages = jest.fn(() => Promise.resolve())
const refetchPending = jest.fn(() => Promise.resolve())
const refetchForSale = jest.fn(() => Promise.resolve())

/** Giả query: tắt ⇒ chưa tải, bật ⇒ trả `data`. */
const fakeQuery =
  (data: unknown, refetch: jest.Mock, isError = false) =>
  (enabled: boolean) => ({
    data: enabled && !isError ? data : undefined,
    isError: enabled && isError,
    isFetched: enabled,
    refetch,
  })

function setup({
  packages = [] as unknown[],
  pending = null as unknown,
  forSale = [template(1), template(2)] as unknown[],
  saleLocked = false,
  packagesError = false,
  pendingError = false,
  pendingLoading = false,
} = {}) {
  usePackages.mockReturnValue({
    data: packagesError ? undefined : packages,
    isPending: false,
    isError: packagesError,
    refetch: refetchPackages,
  })
  usePending.mockImplementation(
    pendingLoading
      ? () => ({
          data: undefined,
          isFetched: false,
          refetch: refetchPending,
        })
      : fakeQuery(pending, refetchPending, pendingError),
  )
  useForSale.mockImplementation(fakeQuery(forSale, refetchForSale))
  useSale.mockReturnValue({ saleLocked })
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
  })
  const invalidate = jest.spyOn(client, 'invalidateQueries')
  render(
    <QueryClientProvider client={client}>
      <ServicePackagesScreen />
    </QueryClientProvider>,
  )
  return { invalidate }
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  getOrder.mockResolvedValue({ result: { ...ORDER, status: 'pending' } })
})

it('chưa có gói: liệt kê gói đang bán, bấm dòng mở màn mua', () => {
  setup()
  expect(screen.getByText('Gói đang bán')).toBeTruthy()
  expect(screen.getByText('Gói mẫu 1')).toBeTruthy()
  expect(screen.getByText('Gói mẫu 2')).toBeTruthy()
  expect(
    screen.getAllByText(
      /^20 ly · 25\.000.*\/ly · 30 ngày · tối đa 2 ly\/ngày$/,
    ),
  ).toHaveLength(2)
  expect(screen.queryByTestId('service-package-empty')).toBeNull()

  fireEvent.press(screen.getByTestId('package-for-sale-0'))
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/profile/service-package/buy/[slug]',
    params: { slug: 'tpl-1' },
  })
})

it('có đơn chờ: hiện thẻ đơn, "Thanh toán tiếp" mở đơn, không bán thêm', () => {
  setup({ pending: ORDER })
  expect(screen.getByText('Đơn mua gói đang chờ thanh toán')).toBeTruthy()
  expect(screen.getByText(/^Gói chờ · 450\.000/)).toBeTruthy()
  expect(screen.queryByText('Gói đang bán')).toBeNull()
  expect(screen.queryByTestId('service-package-empty')).toBeNull()
  expect(useForSale).not.toHaveBeenCalledWith(true)

  fireEvent.press(screen.getByText('Thanh toán tiếp'))
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/profile/service-package/order/[slug]',
    params: { slug: 'ord-1' },
  })
})

it('huỷ đơn: xác nhận rồi mới huỷ, làm mới nhóm gói', async () => {
  cancel.mockResolvedValue({})
  const { invalidate } = setup({ pending: ORDER })

  fireEvent.press(screen.getByText('Huỷ đơn'))
  expect(cancel).not.toHaveBeenCalled()
  fireEvent.press(screen.getByText('confirm-cancel'))

  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.servicePackages],
    }),
  )
  expect(cancel).toHaveBeenCalledWith('ord-1')
})

it('huỷ lỗi: toast theo mã, tải lại đơn chờ, ở lại màn', async () => {
  cancel.mockRejectedValue({ response: { data: { statusCode: 161107 } } })
  setup({ pending: ORDER })

  fireEvent.press(screen.getByText('Huỷ đơn'))
  fireEvent.press(screen.getByText('confirm-cancel'))

  await waitFor(() => expect(refetchPending).toHaveBeenCalled())
  expect(showErrorToast).toHaveBeenCalledWith(161107)
  expect(screen.getByText('Gói chờ', { exact: false })).toBeTruthy()
  expect(mockPush).not.toHaveBeenCalled()
})

const confirmCancel = () => {
  fireEvent.press(screen.getByText('Huỷ đơn'))
  fireEvent.press(screen.getByText('confirm-cancel'))
}

it('hộp thoại huỷ cảnh báo khách đã chuyển khoản', () => {
  setup({ pending: ORDER })
  fireEvent.press(screen.getByText('Huỷ đơn'))
  expect(
    screen.getByText(
      /Nếu bạn đã chuyển khoản, đừng huỷ\. Chờ vài phút để hệ thống xác nhận\./,
    ),
  ).toBeTruthy()
})

it('xác nhận huỷ nhưng đơn đã completed: không huỷ, làm mới nhóm gói', async () => {
  getOrder.mockResolvedValue({ result: { ...ORDER, status: 'completed' } })
  const { invalidate } = setup({ pending: ORDER })
  confirmCancel()
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.servicePackages],
    }),
  )
  expect(getOrder).toHaveBeenCalledWith('ord-1')
  expect(cancel).not.toHaveBeenCalled()
  expect(showErrorToast).not.toHaveBeenCalled()
})

it('xác nhận huỷ nhưng tiền đã tới: không huỷ, báo đang xử lý', async () => {
  getOrder.mockResolvedValue({
    result: {
      ...ORDER,
      status: 'pending',
      payment: { statusCode: 'completed' },
    },
  })
  setup({ pending: ORDER })
  confirmCancel()
  await waitFor(() =>
    expect(showToast).toHaveBeenCalledWith('Đã nhận tiền, đang xử lý', 'info'),
  )
  expect(cancel).not.toHaveBeenCalled()
})

it('hỏi lại đơn lỗi khi huỷ: không huỷ, báo lỗi chung', async () => {
  getOrder.mockRejectedValue(new Error('net'))
  setup({ pending: ORDER })
  confirmCancel()
  await waitFor(() =>
    expect(showToast).toHaveBeenCalledWith('toast.requestFailed', 'error'),
  )
  expect(cancel).not.toHaveBeenCalled()
})

it('đang huỷ: khoá "Huỷ đơn" và "Thanh toán tiếp", chỉ gửi một lần', async () => {
  let done: (v: unknown) => void = () => {}
  cancel.mockReturnValue(new Promise((r) => (done = r)))
  setup({ pending: ORDER })
  confirmCancel()
  await waitFor(() => expect(cancel).toHaveBeenCalledTimes(1))
  fireEvent.press(screen.getByText('Thanh toán tiếp'))
  expect(mockPush).not.toHaveBeenCalled()
  fireEvent.press(screen.getByText('Huỷ đơn'))
  expect(screen.queryByText('confirm-cancel')).toBeNull()
  await act(async () => done({}))
  expect(cancel).toHaveBeenCalledTimes(1)
})

it('khoá bán: không mục bán, không thẻ chờ, giữ lời hỏi nhân viên', () => {
  setup({ saleLocked: true, pending: ORDER })
  expect(screen.queryByText('Gói đang bán')).toBeNull()
  expect(screen.queryByText('Đơn mua gói đang chờ thanh toán')).toBeNull()
  expect(screen.getByTestId('service-package-empty')).toBeTruthy()
  expect(usePending).not.toHaveBeenCalledWith(true)
  expect(useForSale).not.toHaveBeenCalledWith(true)
})

it('đang có gói: không bán thêm, hai truy vấn mua bị tắt', () => {
  setup({
    packages: [{ slug: 'p1', status: ServicePackageStatus.ACTIVE }],
    pending: ORDER,
  })
  expect(screen.queryByText('Gói đang bán')).toBeNull()
  expect(screen.queryByText('Đơn mua gói đang chờ thanh toán')).toBeNull()
  expect(useForSale).toHaveBeenCalledWith(false)
  expect(useForSale).not.toHaveBeenCalledWith(true)
  expect(usePending).not.toHaveBeenCalledWith(true)
})

it('chỉ có gói cũ: mục bán nằm trên "Gói trước đây"', () => {
  setup({
    packages: [{ slug: 'old', status: ServicePackageStatus.EXPIRED }],
  })
  const titles = screen
    .getAllByText(/^(Gói đang bán|Gói trước đây)$/)
    .map((node) => node.props.children)
  expect(titles).toEqual(['Gói đang bán', 'Gói trước đây'])
})

it('không có gói bán: hiện lời hỏi nhân viên', () => {
  setup({ forSale: [] })
  expect(screen.queryByText('Gói đang bán')).toBeNull()
  expect(screen.getByTestId('service-package-empty')).toBeTruthy()
})

it('tra đơn chờ lỗi: vẫn hiện gói đang bán', () => {
  setup({ pendingError: true })
  expect(screen.getByText('Gói đang bán')).toBeTruthy()
})

it('đang tải mục mua: khung chờ, chưa hiện lời hỏi nhân viên', () => {
  setup({ pendingLoading: true })
  expect(screen.getByTestId('package-buy-loading')).toBeTruthy()
  expect(screen.queryByTestId('service-package-empty')).toBeNull()
  expect(screen.queryByText('Gói đang bán')).toBeNull()
})

it('lỗi tải gói: không có mục mua', () => {
  setup({ packagesError: true })
  expect(screen.queryByText('Gói đang bán')).toBeNull()
  expect(usePending).not.toHaveBeenCalledWith(true)
  expect(useForSale).not.toHaveBeenCalledWith(true)
})

/** Về lại màn: chạy lại hiệu ứng focus rồi gỡ, không để sót lần đăng ký. */
const refocus = () => act(() => mockFocus()?.())

it('quay lại màn: tải lại đơn chờ và danh sách gói, bỏ lần đầu', () => {
  setup()
  expect(refetchPending).not.toHaveBeenCalled()
  refocus()
  expect(refetchPending).toHaveBeenCalledTimes(1)
  expect(refetchPackages).toHaveBeenCalledTimes(1)
})

it('quay lại màn khi đang có gói: không chạy truy vấn mua đã tắt', () => {
  setup({ packages: [{ slug: 'p1', status: ServicePackageStatus.ACTIVE }] })
  refocus()
  expect(refetchPending).not.toHaveBeenCalled()
})

describe('app trở lại từ nền', () => {
  const comeBack = () =>
    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
  afterEach(() => focusManager.setFocused(undefined))

  it('tải lại đơn chờ cùng danh sách gói', () => {
    setup({ pending: ORDER })
    comeBack()
    expect(refetchPending).toHaveBeenCalledTimes(1)
    expect(refetchPackages).toHaveBeenCalledTimes(1)
  })

  it('rời màn rồi thì thôi nghe', () => {
    setup({ pending: ORDER })
    screen.unmount()
    comeBack()
    expect(refetchPending).not.toHaveBeenCalled()
  })

  it('đang có gói: không tải gì', () => {
    setup({ packages: [{ slug: 'p1', status: ServicePackageStatus.ACTIVE }] })
    comeBack()
    expect(refetchPending).not.toHaveBeenCalled()
    expect(refetchPackages).not.toHaveBeenCalled()
  })
})

it('kéo làm mới: tải lại gói, đơn chờ và gói đang bán', async () => {
  setup()
  await act(async () => {
    screen.getByTestId('list').props.refreshControl.props.onRefresh()
  })
  expect(refetchPackages).toHaveBeenCalled()
  expect(refetchPending).toHaveBeenCalled()
  expect(refetchForSale).toHaveBeenCalled()
})
