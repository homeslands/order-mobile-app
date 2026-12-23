// Màn "Mua gói": gói đang bán, đơn chờ, đang có gói, khoá bán, lỗi, trống.
import { act, fireEvent, render, screen } from '@testing-library/react-native'

import PackageShopScreen from '@/app/profile/service-package/buy'
import { usePackageBuyState } from '@/hooks/use-package-buy-state'
import { useServicePackagesForSale } from '@/hooks/use-service-package-buy'
import i18n from '@/i18n'

/* eslint-disable @typescript-eslint/no-require-imports */
const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  router: { push: (href: unknown) => mockPush(href) },
}))
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('lucide-react-native', () => ({
  ChevronRight: () => null,
  Package: () => null,
  WifiOff: () => null,
}))
jest.mock('@/components/navigation/floating-header', () => ({
  FloatingHeader: () => null,
}))
jest.mock('@/components/service-package/pending-package-order-card', () => {
  const { Text } = require('react-native')
  return { PendingPackageOrderCard: () => <Text>pending-card</Text> }
})
jest.mock('@/components/ui/query-error-state', () => {
  const { Text } = require('react-native')
  return {
    QueryErrorState: (p: { onRetry: () => void }) => (
      <Text onPress={p.onRetry}>error-state</Text>
    ),
  }
})
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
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
jest.mock('@/hooks/use-package-buy-state', () => ({
  usePackageBuyState: jest.fn(),
}))
jest.mock('@/hooks/use-service-package-buy', () => ({
  useServicePackagesForSale: jest.fn(),
}))
/* eslint-enable @typescript-eslint/no-require-imports */

const useState_ = usePackageBuyState as jest.Mock
const useForSale = useServicePackagesForSale as jest.Mock
const refresh = jest.fn(() => Promise.resolve())
const refetchForSale = jest.fn(() => Promise.resolve())

const TEMPLATE = {
  slug: 'tpl-1',
  name: 'Gói mẫu',
  image: null,
  price: 500000,
  unitPrice: 25000,
  quantity: 20,
  durationDays: 30,
  dailyLimit: 2,
}

function setup({ state = {}, forSale = [TEMPLATE], error = false } = {}) {
  useState_.mockReturnValue({
    packages: [],
    active: undefined,
    isLoading: false,
    isError: false,
    saleLocked: false,
    canBuy: true,
    pendingOrder: undefined,
    pendingFetched: true,
    refresh,
    ...state,
  })
  useForSale.mockImplementation((enabled: boolean) => ({
    data: enabled && !error ? forSale : undefined,
    isError: enabled && error,
    refetch: refetchForSale,
  }))
  render(<PackageShopScreen />)
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => jest.clearAllMocks())
afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

it('thẻ gói: bốn thông số, mỗi giá trị một dòng; bấm mở chi tiết', () => {
  setup()
  expect(screen.getByText('Gói mẫu')).toBeTruthy()
  for (const label of ['Số ly', 'Mỗi ly', 'Thời hạn', 'Mỗi ngày'])
    expect(screen.getByText(label).props.numberOfLines).toBe(1)
  for (const value of ['20 ly', /^25\.000/, '30 ngày', '2 ly'])
    expect(screen.getByText(value).props.numberOfLines).toBe(1)

  fireEvent.press(screen.getByTestId('package-for-sale-0'))
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/profile/service-package/buy/[slug]',
    params: { slug: 'tpl-1' },
  })
})

it('có đơn chờ: chỉ hiện đơn, không tải gói bán', () => {
  setup({ state: { pendingOrder: { slug: 'o1' } } })
  expect(screen.getByText('pending-card')).toBeTruthy()
  expect(screen.queryByText('Gói mẫu')).toBeNull()
  expect(useForSale).not.toHaveBeenCalledWith(true)
})

it('đang tra đơn chờ: khung chờ, chưa tải gói bán', () => {
  setup({ state: { pendingFetched: false } })
  expect(screen.getByTestId('package-buy-loading')).toBeTruthy()
  expect(useForSale).not.toHaveBeenCalledWith(true)
})

it('đang có gói: vẫn xem được gói bán, kèm lời báo', () => {
  setup({
    state: { active: { slug: 'p1' }, canBuy: false, pendingFetched: false },
  })
  expect(screen.getByText(/Bạn đang có gói còn hiệu lực/)).toBeTruthy()
  expect(screen.getByText('Gói mẫu')).toBeTruthy()
})

it('khoá bán: nhắc mua tại quầy, không tải gói bán', () => {
  setup({ state: { saleLocked: true, canBuy: false } })
  expect(screen.getByText(/Gói được bán tại quầy/)).toBeTruthy()
  expect(useForSale).not.toHaveBeenCalledWith(true)
})

it('không có gói bán: báo trống', () => {
  setup({ forSale: [] })
  expect(screen.getByText('Hiện chưa có gói nào đang bán.')).toBeTruthy()
})

it('tải gói bán lỗi: báo lỗi, Thử lại tải lại', async () => {
  setup({ error: true })
  await act(async () => {
    fireEvent.press(screen.getByText('error-state'))
  })
  expect(refresh).toHaveBeenCalled()
  expect(refetchForSale).toHaveBeenCalled()
})
