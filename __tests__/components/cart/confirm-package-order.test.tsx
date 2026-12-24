// Sheet xác nhận với giỏ gói: hiện "Trả bằng gói {tên}" và số tiền như hoá
// đơn (cần trả 0đ), nút "Đặt và trả bằng gói" tạo đơn rồi trả bằng gói ngay.
// Trả ok ⇒ màn thanh toán thành công; trả lỗi ⇒ màn thanh toán của đơn; tạo đơn lỗi ⇒ giữ
// giỏ; bấm hai lần ⇒ tạo đơn một lần. Giỏ thường giữ luồng cũ.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { ConfirmOrderSheet } from '@/components/cart/cart-confirm-order-sheet'
import { ROUTE } from '@/constants'
import i18n from '@/i18n'
import { useBranchStore } from '@/stores/branch.store'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import { useUserStore } from '@/stores/user.store'
import {
  OrderTypeEnum,
  type IOrderItem,
  type IProductVariant,
  type IUserInfo,
} from '@/types'

jest.mock('@gorhom/bottom-sheet', () => ({
  // Vẽ cả chân sheet (footerComponent) — nút Huỷ / Đặt nằm ở đó
  BottomSheetModal: ({
    children,
    footerComponent,
  }: {
    children: ReactNode
    footerComponent?: (p: object) => ReactNode
  }) => (
    <>
      {children}
      {footerComponent?.({})}
    </>
  ),
  BottomSheetScrollView: ({ children }: { children: ReactNode }) => children,
  BottomSheetBackdrop: () => null,
  BottomSheetFooter: ({ children }: { children: ReactNode }) => children,
}))
// Barrel kéo cả store thông báo (expo-notifications) — chỉ lấy store cần
jest.mock('@/stores', () => ({
  /* eslint-disable @typescript-eslint/no-require-imports */
  ...require('@/stores/order-flow.store'),
  ...require('@/stores/cart.store'),
  ...require('@/stores/branch.store'),
  ...require('@/stores/user.store'),
  /* eslint-enable @typescript-eslint/no-require-imports */
}))
// Barrel @/utils kéo cả module cần runtime expo — chỉ lấy hàm sheet dùng
jest.mock('@/utils', () => ({
  /* eslint-disable @typescript-eslint/no-require-imports */
  ...require('@/utils/cart'),
  ...require('@/utils/formatCurrency'),
  ...require('@/utils/google-map'),
  ...require('@/utils/toast'),
  /* eslint-enable @typescript-eslint/no-require-imports */
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/components/ui/glass-sheet-background', () => ({
  GlassSheetBackground: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
// Module giá native không có trong jest ⇒ utils/cart tự tính bằng JS
jest.mock('cart-price-calc', () => ({}))
jest.mock('@/api/order', () => ({
  getOrderBySlug: () => Promise.resolve({ result: {} }),
}))

const mockCreate = jest.fn()
const mockCreateAsync = jest.fn()
jest.mock('@/hooks', () => ({
  useCreateOrder: () => ({
    mutate: mockCreate,
    mutateAsync: mockCreateAsync,
    isPending: false,
  }),
  useCreateOrderWithoutLogin: () => ({ mutate: jest.fn(), isPending: false }),
  useCalculateDeliveryFee: () => ({ deliveryFee: 0 }),
}))
let mockPkg: Record<string, unknown> | undefined
let mockUseLocked = false
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => ({
    pkg: mockPkg,
    enabled: !!mockPkg && !mockUseLocked,
    useLocked: mockUseLocked,
  }),
}))
const mockPay = jest.fn()
jest.mock('@/hooks/use-package-checkout', () => ({
  usePackageCheckout: () => ({ payWithPackage: mockPay, isPaying: false }),
}))
let mockTaskQueue: (() => void)[] | null = null
const mockPush = jest.fn()
jest.mock('@/lib/navigation/navigation-engine', () => ({
  navigateNative: { push: (to: unknown) => mockPush(to) },
}))
jest.mock('@/lib/navigation', () => ({
  // Đang chuyển màn ⇒ task xếp hàng (như transition-task-queue), không chạy ngay
  scheduleTransitionTask: (fn: () => void) =>
    mockTaskQueue ? mockTaskQueue.push(fn) : fn(),
}))
const mockToast = jest.fn()
jest.mock('@/providers/toast-provider', () => ({
  showToastInternal: (_title: string, message: string, type: string) =>
    mockToast(message, type),
}))

const store = () => useOrderFlowStore.getState()

const item = (slug: string, quantity: number): IOrderItem =>
  ({
    id: slug,
    slug,
    name: slug,
    quantity,
    size: 'M',
    variant: { slug: `${slug}-m`, price: 29000 } as IProductVariant,
    originalPrice: 29000,
    promotion: null,
    note: '',
  }) as unknown as IOrderItem

function packageCart() {
  store().startCartKind('package', 'pk1')
  store().addOrderingItem(item('am', 2))
  useOrderFlowStore.setState((s) => ({
    orderingData: {
      ...s.orderingData!,
      type: OrderTypeEnum.AT_TABLE,
      table: 't1',
    },
  }))
}

function regularCart() {
  store().startCartKind('regular')
  store().addOrderingItem(item('am', 2))
  useOrderFlowStore.setState((s) => ({
    orderingData: {
      ...s.orderingData!,
      type: OrderTypeEnum.AT_TABLE,
      table: 't1',
    },
  }))
}

const onClose = jest.fn()

function renderSheet() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <ConfirmOrderSheet
        visible
        onClose={onClose}
        isDark={false}
        primaryColor="#000"
      />
    </QueryClientProvider>,
  )
}

const flush = () => act(async () => {})

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

beforeEach(() => {
  mockTaskQueue = null
  mockUseLocked = false
  jest.clearAllMocks()
  store().clearOrderingData()
  mockPkg = {
    slug: 'pk1',
    name: 'Gói 30 ly',
    status: 'active',
    unitPrice: 7900,
    remainingToday: 5,
    items: [],
  }
  useBranchStore.setState({ branch: { slug: 'b1' } } as never)
  useUserStore.setState({ userInfo: { slug: 'u1' } as IUserInfo })
})

it('giỏ gói ⇒ dòng "Trả bằng gói {tên}", tiền như hoá đơn, cần trả 0đ', () => {
  packageCart()
  renderSheet()

  expect(screen.getByText('Thanh toán: Trả bằng gói Gói 30 ly')).toBeTruthy()
  expect(screen.getByText('Tổng tiền hàng')).toBeTruthy()
  expect(screen.getByText('Giảm giá gói')).toBeTruthy()
  expect(screen.getByText('Trả bằng gói (đã trả trước)')).toBeTruthy()
  expect(screen.getByText('Cần trả')).toBeTruthy()
  // Món + tổng tiền hàng cùng 58.000
  expect(screen.getAllByText('58.000 đ').length).toBeGreaterThanOrEqual(2)
  expect(screen.getByText('-42.200 đ')).toBeTruthy()
  expect(screen.getByText('-15.800 đ')).toBeTruthy()
  expect(screen.getByText('0 đ')).toBeTruthy()
  expect(screen.getByText('Đặt và trả bằng gói')).toBeTruthy()
  // Không voucher / phí giao hàng / tổng tiền kiểu đơn thường
  expect(screen.queryByText('Mã giảm giá')).toBeNull()
  expect(screen.queryByText('Phí giao hàng')).toBeNull()
  expect(screen.queryByText('Tổng tiền')).toBeNull()
})

it('trả ok ⇒ sang thẳng màn thanh toán thành công, giỏ trống, toast còn {n} ly hôm nay', async () => {
  packageCart()
  mockCreateAsync.mockResolvedValue({ result: { slug: 'o1' } })
  mockPay.mockResolvedValue(true)
  renderSheet()

  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockCreateAsync).toHaveBeenCalledTimes(1)
  expect(mockCreateAsync.mock.calls[0][0]).toMatchObject({
    type: 'at-table',
    voucher: null,
    orderItems: [{ quantity: 2, variant: 'am-m' }],
  })
  expect(mockCreate).not.toHaveBeenCalled()
  expect(mockPay).toHaveBeenCalledWith('o1')
  expect(mockPush).toHaveBeenCalledTimes(1)
  expect(mockPush).toHaveBeenCalledWith({
    pathname: ROUTE.CLIENT_PAYMENT,
    params: { order: 'o1', paidBy: 'package' },
  })
  expect(store().orderingData).toBeNull()
  expect(store().paymentData).toBeNull()
  expect(onClose).toHaveBeenCalled()
  // 5 ly còn hôm nay − 2 ly trong đơn
  expect(mockToast).toHaveBeenCalledWith(
    'Đã đặt bằng gói — còn 3 ly hôm nay',
    'success',
  )
})

it('trả lỗi ⇒ sang màn thanh toán của đơn, giỏ trống, không báo đặt thành công', async () => {
  packageCart()
  mockCreateAsync.mockResolvedValue({ result: { slug: 'o1' } })
  mockPay.mockResolvedValue(false)
  renderSheet()

  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockPush).toHaveBeenCalledTimes(1)
  expect(mockPush).toHaveBeenCalledWith({
    pathname: ROUTE.CLIENT_PAYMENT,
    params: { order: 'o1' },
  })
  expect(store().orderingData).toBeNull()
  expect(onClose).toHaveBeenCalled()
  expect(mockToast).not.toHaveBeenCalledWith(
    'Đặt hàng thành công',
    expect.anything(),
  )
})

it('tạo đơn lỗi ⇒ giỏ giữ nguyên, không trả', async () => {
  packageCart()
  mockCreateAsync.mockRejectedValue({
    response: { data: { statusCode: 161206 } },
  })
  renderSheet()

  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockPay).not.toHaveBeenCalled()
  expect(mockPush).not.toHaveBeenCalled()
  expect(store().orderingData?.orderItems).toHaveLength(1)
  expect(store().orderingData?.servicePackageSlug).toBe('pk1')
  expect(onClose).toHaveBeenCalled()
})

it.each([
  ['trả ok', true],
  ['trả lỗi', false],
])(
  '%s nhưng task dọn giỏ còn chờ animation ⇒ bấm lại không tạo đơn thứ hai',
  async (_label, paid) => {
    packageCart()
    mockTaskQueue = []
    mockCreateAsync.mockResolvedValue({ result: { slug: 'o1' } })
    mockPay.mockResolvedValue(paid)
    renderSheet()

    fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
    await flush()
    expect(mockPay).toHaveBeenCalledTimes(1)
    // Giỏ gói vẫn còn, sheet chưa đóng — nút vẫn phải khoá
    expect(store().orderingData?.servicePackageSlug).toBe('pk1')
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.press(screen.getByRole('button', { busy: true }))
    await flush()
    expect(mockCreateAsync).toHaveBeenCalledTimes(1)

    // Hết animation ⇒ chạy task: dọn giỏ, đóng sheet, mở khoá
    const tasks = mockTaskQueue
    mockTaskQueue = null
    await act(async () => {
      tasks.forEach((fn) => fn())
    })
    expect(store().orderingData).toBeNull()
    expect(onClose).toHaveBeenCalled()
    expect(mockCreateAsync).toHaveBeenCalledTimes(1)
    expect(mockPay).toHaveBeenCalledTimes(1)
  },
)

it('cờ dùng gói khoá ⇒ không tạo đơn, báo khoá dùng gói, ẩn dòng "Trả bằng gói"', async () => {
  packageCart()
  mockUseLocked = true
  renderSheet()

  expect(screen.queryByText(/Thanh toán: Trả bằng gói/)).toBeNull()
  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockCreateAsync).not.toHaveBeenCalled()
  expect(mockCreate).not.toHaveBeenCalled()
  expect(mockPay).not.toHaveBeenCalled()
  expect(mockToast).toHaveBeenCalledWith(
    'Tính năng dùng gói đang tạm khoá',
    'error',
  )
  expect(store().orderingData?.servicePackageSlug).toBe('pk1')
})

it.each([
  ['còn 1 ly', 1, 'Hôm nay gói chỉ còn 1 ly'],
  ['hết ly', 0, 'Hôm nay bạn đã dùng đủ số ly của gói'],
])(
  'giỏ 2 ly, %s hôm nay ⇒ không tạo đơn, báo số ly còn',
  async (_label, remainingToday, message) => {
    packageCart()
    mockPkg = { ...mockPkg, remainingToday }
    renderSheet()

    fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
    await flush()

    expect(mockCreateAsync).not.toHaveBeenCalled()
    expect(mockCreate).not.toHaveBeenCalled()
    expect(mockPay).not.toHaveBeenCalled()
    expect(mockToast).toHaveBeenCalledWith(message, 'warning')
    expect(store().orderingData?.servicePackageSlug).toBe('pk1')
  },
)

it('giỏ 2 ly, còn đúng 2 ly ⇒ vẫn đặt được', async () => {
  packageCart()
  mockPkg = { ...mockPkg, remainingToday: 2 }
  mockCreateAsync.mockResolvedValue({ result: { slug: 'o1' } })
  mockPay.mockResolvedValue(true)
  renderSheet()

  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockCreateAsync).toHaveBeenCalledTimes(1)
  expect(mockPay).toHaveBeenCalledWith('o1')
})

it('trả ok nhưng điều hướng lỗi ⇒ vẫn dọn giỏ, không tạo đơn thứ hai', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  packageCart()
  mockCreateAsync.mockResolvedValue({ result: { slug: 'o1' } })
  mockPay.mockResolvedValue(true)
  mockPush.mockImplementationOnce(() => {
    throw new Error('nav')
  })
  renderSheet()

  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockPay).toHaveBeenCalledTimes(1)
  expect(store().orderingData).toBeNull()
  expect(onClose).toHaveBeenCalled()
  // Giỏ trống ⇒ sheet không còn nút Đặt để bấm lần nữa
  expect(screen.queryByText('Đặt và trả bằng gói')).toBeNull()
  expect(mockCreateAsync).toHaveBeenCalledTimes(1)
  warn.mockRestore()
})

it('bấm hai lần ⇒ tạo đơn một lần', async () => {
  packageCart()
  let resolve: (v: unknown) => void = () => {}
  mockCreateAsync.mockReturnValue(new Promise((r) => (resolve = r)))
  mockPay.mockResolvedValue(true)
  renderSheet()

  const button = screen.getByText('Đặt và trả bằng gói')
  fireEvent.press(button)
  fireEvent.press(button)
  await flush()
  fireEvent.press(screen.getByRole('button', { busy: true }))

  expect(mockCreateAsync).toHaveBeenCalledTimes(1)

  await act(async () => {
    resolve({ result: { slug: 'o1' } })
  })
  expect(mockPay).toHaveBeenCalledTimes(1)
})

it('gói của giỏ không còn (khác slug) ⇒ không tạo đơn, báo không tìm thấy gói', async () => {
  packageCart()
  mockPkg = { ...mockPkg, slug: 'pk-other' }
  renderSheet()

  fireEvent.press(screen.getByText('Đặt và trả bằng gói'))
  await flush()

  expect(mockCreateAsync).not.toHaveBeenCalled()
  expect(mockCreate).not.toHaveBeenCalled()
  expect(mockToast).toHaveBeenCalledWith('Không tìm thấy gói của bạn', 'error')
})

it('giỏ thường ⇒ luồng cũ: "Đặt hàng", tạo đơn rồi sang màn thanh toán', () => {
  regularCart()
  mockCreate.mockImplementation((_req, { onSuccess }) =>
    onSuccess({ result: { slug: 'o2' } }),
  )
  renderSheet()

  expect(screen.queryByText(/Trả bằng gói/)).toBeNull()
  fireEvent.press(screen.getByText('Đặt hàng'))

  expect(mockCreateAsync).not.toHaveBeenCalled()
  expect(mockPay).not.toHaveBeenCalled()
  expect(mockCreate).toHaveBeenCalledTimes(1)
  expect(mockPush).toHaveBeenCalledWith({
    pathname: ROUTE.CLIENT_PAYMENT,
    params: { order: 'o2' },
  })
  expect(mockToast).toHaveBeenCalledWith('Đặt hàng thành công', 'success')
})
