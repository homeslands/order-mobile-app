// Hai nút đầu Menu: "Tất cả" | "Gói của tôi · {n} ly". Chỉ hiện khi khách dùng
// được gói; n là số ly còn thêm được hôm nay (trừ ly đang có trong giỏ gói).
import { act, fireEvent, render, screen } from '@testing-library/react-native'

import {
  MenuSourceTabs,
  openPackageMenu,
} from '@/components/menu/menu-source-tabs'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import { useMenuSourceStore } from '@/stores/menu-source.store'
import type { ICustomerServicePackage } from '@/types'

let mockUse: { pkg?: ICustomerServicePackage; enabled: boolean }
let mockOrdering: {
  orderItems: { quantity: number }[]
  servicePackageSlug?: string
} | null = null

jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => mockUse,
}))
jest.mock('@/stores/order-flow.store', () => ({
  useOrderFlowStore: (sel: (s: unknown) => unknown) =>
    sel({ orderingData: mockOrdering }),
}))
const mockNavigate = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { navigate: (h: string) => mockNavigate(h) },
}))
jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => '#F7A737',
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (k: string, o?: Record<string, unknown>) =>
      o ? `${k}${JSON.stringify(o)}` : k,
  }),
}))

const pkg = {
  slug: 'pk1',
  name: 'Gói tháng',
  quantity: 30,
  remainingQuantity: 24,
  remainingToday: 2,
  dailyLimit: 2,
  endAt: new Date(2027, 0, 6).toISOString(),
  status: ServicePackageStatus.ACTIVE,
  items: [],
} as unknown as ICustomerServicePackage

beforeEach(() => {
  mockUse = { pkg, enabled: true }
  mockOrdering = null
  act(() => useMenuSourceStore.getState().setSource('all'))
})

afterEach(() => {
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

const badge = (count: number) =>
  screen.getByText(`menu.sourcePackageCount${JSON.stringify({ count })}`)

it('MS1 không dùng được gói ⇒ không hiện gì', () => {
  mockUse = { pkg, enabled: false }
  render(<MenuSourceTabs />)
  expect(screen.queryByText('menu.sourceAll')).toBeNull()
})

it('MS2 bấm "Gói của tôi" ⇒ nguồn là gói, hiện dòng tóm tắt gói', () => {
  render(<MenuSourceTabs />)
  expect(screen.queryByTestId('menu-package-summary')).toBeNull()
  fireEvent.press(badge(2))
  expect(useMenuSourceStore.getState().source).toBe('package')
  expect(screen.getByTestId('menu-package-summary')).toBeTruthy()
  expect(screen.getByText('menu.packageExpiry{"date":"05/01"}')).toBeTruthy()
  fireEvent.press(screen.getByText('menu.sourceAll'))
  expect(useMenuSourceStore.getState().source).toBe('all')
})

it('MS3 badge = remainingToday − số ly trong giỏ gói của gói này', () => {
  mockOrdering = {
    orderItems: [{ quantity: 1 }],
    servicePackageSlug: 'pk1',
  }
  render(<MenuSourceTabs />)
  expect(badge(1)).toBeTruthy()
})

it('MS4 giỏ thường / giỏ gói khác không trừ; không âm', () => {
  mockOrdering = { orderItems: [{ quantity: 5 }] }
  const { unmount } = render(<MenuSourceTabs />)
  expect(badge(2)).toBeTruthy()
  unmount()
  mockOrdering = { orderItems: [{ quantity: 5 }], servicePackageSlug: 'pk1' }
  render(<MenuSourceTabs />)
  expect(badge(0)).toBeTruthy()
})

it('MS6 một viên nền trượt chung, đúng ô đang chọn được báo selected', () => {
  render(<MenuSourceTabs />)
  expect(screen.getAllByTestId('menu-source-thumb')).toHaveLength(1)
  const selected = () =>
    screen
      .getAllByRole('tab')
      .map((tab) => tab.props.accessibilityState?.selected as boolean)
  expect(selected()).toEqual([true, false])
  fireEvent.press(badge(2))
  expect(selected()).toEqual([false, true])
  expect(screen.getAllByTestId('menu-source-thumb')).toHaveLength(1)
})

it('MS5 nút trên thẻ gói: chọn nguồn gói rồi sang tab Menu', () => {
  openPackageMenu()
  expect(useMenuSourceStore.getState().source).toBe('package')
  expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/menu')
})
