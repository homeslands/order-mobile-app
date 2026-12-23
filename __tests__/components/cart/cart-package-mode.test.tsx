// Giỏ gói: chỉ tại bàn / mang đi, không voucher, gói trả 0đ, tổng ly không vượt
// số ly còn dùng được hôm nay. Giỏ thường giữ nguyên như cũ.
import 'react-native-gesture-handler/jestSetup'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react-native'
import type { ReactElement } from 'react'

import type { CartDisplayItem } from '@/components/cart/cart-display-item'
import { CartFooter } from '@/components/cart/cart-footer'
import { CartItemRow } from '@/components/cart/cart-item-row'
import { CartOrderOptions } from '@/components/cart/cart-order-options'
import { colors } from '@/constants/colors.constant'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import { useOrderTypeOptions } from '@/hooks/use-order-type-options'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import { useUserStore } from '@/stores/user.store'
import {
  OrderTypeEnum,
  type IOrderItem,
  type IProductVariant,
  type IUserInfo,
} from '@/types'

jest.mock('react-native-reanimated', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const mock = require('react-native-reanimated/mock')
  const { useRef } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    ...mock,
    useSharedValue: (init: unknown) => useRef({ value: init }).current,
  }
})

let mockPkgLoaded = true
const mockPkg = {
  slug: 'pk1',
  status: ServicePackageStatus.ACTIVE,
  remainingToday: 2,
  items: [],
}
let mockUseLocked = false
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => ({
    pkg: mockPkgLoaded ? mockPkg : undefined,
    enabled: mockPkgLoaded && !mockUseLocked,
    useLocked: mockUseLocked,
  }),
}))

jest.mock('@/hooks', () => ({
  useGetSystemFeatureFlagsByGroup: () => ({
    data: {
      result: [
        {
          name: 'CREATE_PRIVATE',
          isLocked: false,
          children: [
            { name: 'AT_TABLE', isLocked: false },
            { name: 'TAKE_OUT', isLocked: false },
            { name: 'DELIVERY', isLocked: false },
          ],
        },
      ],
    },
  }),
  usePickupTime: () => ({
    shouldRender: false,
    selectedValue: 0,
    handleChange: () => {},
  }),
}))
jest.mock('@/hooks/use-table', () => ({
  tablesQueryOptions: (b: string) => ({
    queryKey: ['tables', b],
    queryFn: () => Promise.resolve({ result: [] }),
  }),
}))
jest.mock('@/hooks/use-auto-pick-table', () => ({
  useAutoPickTable: () => {},
}))
jest.mock('@/hooks/use-cart-validation', () => ({
  useCartValidation: () => ({ validate: () => Promise.resolve(null) }),
}))
jest.mock('@/hooks/use-branch-delivery', () => ({
  useCalculateDeliveryFee: () => ({ deliveryFee: 0 }),
}))
jest.mock('@/api', () => ({
  getSystemFeatureFlagsByGroup: () => Promise.resolve({ result: [] }),
}))
jest.mock('@/components/delivery', () => ({
  DeliveryInfoRow: () => null,
  DeliveryAddressSheet: () => null,
}))
jest.mock('@/components/cart/cart-confirm-order-sheet', () => ({
  ConfirmOrderSheet: () => null,
}))
jest.mock('@/components/cart/cart-order-type-sheet', () => ({
  SimpleOrderTypeSheet: () => null,
}))
jest.mock('@/components/cart/cart-table-sheet', () => ({
  SimpleTableSheet: () => null,
}))
jest.mock('@/components/cart/cart-voucher-sheet', () => ({
  VoucherSheet: () => null,
}))
jest.mock('@/components/ui/glass-surface', () => ({
  GlassSurface: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (n: number) => `${n}đ`,
}))
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('lucide-react-native', () => {
  const Icon = () => null
  return new Proxy({}, { get: () => Icon })
})
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (k: string, o?: unknown) =>
      o && typeof o === 'object' ? `${k}${JSON.stringify(o)}` : k,
  }),
}))

const store = () => useOrderFlowStore.getState()

const orderItem = (slug: string, quantity: number): IOrderItem =>
  ({
    id: slug,
    slug,
    name: slug,
    quantity,
    size: 'S',
    variant: { slug: `${slug}-s`, price: 30000 } as IProductVariant,
    originalPrice: 30000,
  }) as IOrderItem

function packageCart(type: OrderTypeEnum = OrderTypeEnum.AT_TABLE) {
  store().startCartKind('package', 'pk1')
  store().addOrderingItem(orderItem('tra', 2))
  act(() => store().setOrderingType(type))
}

function regularCart() {
  store().addOrderingItem(orderItem('cafe', 2))
}

function withQuery(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
}

beforeEach(() => {
  store().clearOrderingData()
  useUserStore.setState({ userInfo: null })
  mockUseLocked = false
  mockPkgLoaded = true
  mockPkg.remainingToday = 2
})

afterEach(() => {
  // Chạm các getter lười của expo/winter trước khi jest dọn môi trường
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe('loại đơn của giỏ gói', () => {
  // Giao hàng chỉ dành cho khách đã đăng nhập
  beforeEach(() => {
    useUserStore.setState({ userInfo: { slug: 'u1' } as IUserInfo })
  })

  it('giỏ gói ⇒ không có giao hàng', () => {
    packageCart()
    const { result } = renderHook(() => useOrderTypeOptions({ enabled: true }))
    const values = result.current.orderTypes.map((t) => t.value)
    expect(values).toEqual([OrderTypeEnum.AT_TABLE, OrderTypeEnum.TAKE_OUT])
  })

  it('giỏ thường vẫn có giao hàng', () => {
    regularCart()
    const { result } = renderHook(() => useOrderTypeOptions({ enabled: true }))
    expect(result.current.orderTypes.map((t) => t.value)).toContain(
      OrderTypeEnum.DELIVERY,
    )
  })

  it('giỏ gói đang giao hàng ⇒ mở giỏ tự về tại bàn', () => {
    packageCart(OrderTypeEnum.DELIVERY)
    expect(store().orderingData?.type).toBe(OrderTypeEnum.DELIVERY)
    render(withQuery(<CartOrderOptions isDark={false} primaryColor="#000" />))
    expect(store().orderingData?.type).toBe(OrderTypeEnum.AT_TABLE)
  })

  it('giỏ thường đang giao hàng ⇒ giữ nguyên', () => {
    regularCart()
    act(() => store().setOrderingType(OrderTypeEnum.DELIVERY))
    render(withQuery(<CartOrderOptions isDark={false} primaryColor="#000" />))
    expect(store().orderingData?.type).toBe(OrderTypeEnum.DELIVERY)
  })
})

describe('voucher', () => {
  it('giỏ gói ⇒ không có dòng voucher', () => {
    packageCart()
    render(withQuery(<CartOrderOptions isDark={false} primaryColor="#000" />))
    expect(screen.queryByText('menu.voucher')).toBeNull()
  })

  it('giỏ thường ⇒ vẫn có dòng voucher', () => {
    regularCart()
    render(withQuery(<CartOrderOptions isDark={false} primaryColor="#000" />))
    expect(screen.getByText('menu.voucher')).toBeTruthy()
  })
})

describe('chân giỏ', () => {
  it('giỏ gói ⇒ trả bằng gói 0đ, ghi số ly hôm nay', () => {
    packageCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    expect(screen.getByText('0đ')).toBeTruthy()
    expect(screen.getByText(/cart\.payByPackage/)).toBeTruthy()
    expect(
      screen.getByText('cart.packageCupsToday{"used":2,"total":2}'),
    ).toBeTruthy()
    // Không hiện giá niêm yết như số phải trả
    expect(screen.queryByText('60000đ')).toBeNull()
  })

  it('giỏ 2 ly, còn 2 ly ⇒ số ly màu thường', () => {
    packageCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    const cups = screen.getByText('cart.packageCupsToday{"used":2,"total":2}')
    expect(cups.props.style).not.toEqual(
      expect.arrayContaining([{ color: colors.destructive.light }]),
    )
  })

  it('giỏ 2 ly, còn 1 ly ⇒ số ly tô màu cảnh báo', () => {
    mockPkg.remainingToday = 1
    packageCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    const cups = screen.getByText('cart.packageCupsToday{"used":2,"total":1}')
    expect(cups.props.style).toEqual(
      expect.arrayContaining([{ color: colors.destructive.light }]),
    )
  })

  it('gói chưa tải ⇒ "2/0 ly" không tô màu cảnh báo', () => {
    mockPkgLoaded = false
    packageCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    const cups = screen.getByText('cart.packageCupsToday{"used":2,"total":0}')
    expect(cups.props.style).not.toEqual(
      expect.arrayContaining([{ color: colors.destructive.light }]),
    )
  })

  it('giỏ gói + cờ dùng gói khoá ⇒ báo khoá thay "Trả bằng gói · 0đ", nút đặt tắt', () => {
    mockUseLocked = true
    packageCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    expect(screen.getByText('toast.servicePackage.useLocked')).toBeTruthy()
    expect(screen.queryByText(/cart\.payByPackage/)).toBeNull()
    expect(screen.queryByText('0đ')).toBeNull()
    const button = screen.getByRole('button')
    expect(button.props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('giỏ thường + cờ dùng gói khoá ⇒ nút đặt vẫn bấm được', () => {
    mockUseLocked = true
    regularCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    expect(screen.queryByText('toast.servicePackage.useLocked')).toBeNull()
    const button = screen.getByRole('button')
    expect(button.props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('giỏ thường ⇒ tổng tiền như cũ', () => {
    regularCart()
    render(withQuery(<CartFooter isDark={false} primaryColor="#000" />))
    expect(screen.getByText('60000đ')).toBeTruthy()
    expect(screen.queryByText(/cart\.payByPackage/)).toBeNull()
    expect(screen.queryByText(/cart\.packageCupsToday/)).toBeNull()
  })
})

describe('dòng món giỏ gói', () => {
  function makeItem(over: Partial<CartDisplayItem> = {}): CartDisplayItem {
    return {
      cartKey: 'a',
      productId: 'p',
      name: 'trà',
      variantSlug: 'v',
      sizeSlug: 's',
      sizeName: '',
      price: 30000,
      originalPrice: 30000,
      quantity: 2,
      promotionValue: 0,
      note: '',
      imageUrl: null,
      hasSizeChoice: false,
      ...over,
    }
  }
  const noop = () => {}

  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('giỏ 2 ly, còn 2 ly hôm nay ⇒ nút + tắt, bấm không tăng', () => {
    const onQty = jest.fn()
    render(
      <CartItemRow
        item={makeItem()}
        primaryColor="#000"
        isDark={false}
        onDelete={noop}
        onQuantityChange={onQty}
        packageCupsLeft={0}
      />,
    )
    const plus = screen.getByLabelText('cart.increaseQty')
    expect(plus.props.accessibilityState).toMatchObject({ disabled: true })
    fireEvent.press(plus)
    act(() => {
      jest.runAllTimers()
    })
    expect(screen.getByText('2')).toBeTruthy()
    expect(onQty).not.toHaveBeenCalled()
    // − vẫn bấm được
    const minus = screen.getByLabelText('cart.decreaseQty')
    expect(minus.props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('còn 1 ly ⇒ tăng được đúng 1 lần, bấm nhanh không vượt', () => {
    const onQty = jest.fn()
    render(
      <CartItemRow
        item={makeItem()}
        primaryColor="#000"
        isDark={false}
        onDelete={noop}
        onQuantityChange={onQty}
        packageCupsLeft={1}
      />,
    )
    const plus = screen.getByLabelText('cart.increaseQty')
    fireEvent.press(plus)
    fireEvent.press(plus)
    act(() => {
      jest.runAllTimers()
    })
    expect(onQty).toHaveBeenCalledTimes(1)
    expect(onQty).toHaveBeenCalledWith('a', 3)
  })

  it('giỏ gói ⇒ giá niêm yết gạch + nhãn Gói', () => {
    render(
      <CartItemRow
        item={makeItem()}
        primaryColor="#000"
        isDark={false}
        onDelete={noop}
        packageCupsLeft={0}
      />,
    )
    expect(screen.getByText('cart.packageLabel')).toBeTruthy()
    expect(screen.getByText('60000đ').props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ textDecorationLine: 'line-through' }),
      ]),
    )
  })

  it('giỏ thường ⇒ không có nhãn Gói, nút + bấm được', () => {
    render(
      <CartItemRow
        item={makeItem()}
        primaryColor="#000"
        isDark={false}
        onDelete={noop}
      />,
    )
    expect(screen.queryByText('cart.packageLabel')).toBeNull()
    const plus = screen.getByLabelText('cart.increaseQty')
    fireEvent.press(plus)
    expect(screen.getByText('3')).toBeTruthy()
  })
})
