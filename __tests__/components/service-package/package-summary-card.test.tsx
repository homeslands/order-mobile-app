// Thẻ tóm tắt gói: số ly còn / tổng, thanh tiến độ, "hôm nay còn" chỉ ở gói
// đang dùng, hạn dùng là ngày trước endAt, món trùng nhãn gộp làm một.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { PackageSummaryCard } from '@/components/service-package/package-summary-card'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import type { ICustomerServicePackage } from '@/types'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }))
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (k: string, o?: Record<string, unknown>) =>
      o ? `${k}${JSON.stringify(o)}` : k,
  }),
}))

afterEach(() => {
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

const local = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d).toISOString()

const pkg = (over: Partial<ICustomerServicePackage> = {}) =>
  ({
    slug: 'pk1',
    name: 'Gói 39 ngày',
    price: 299000,
    unitPrice: 7000,
    quantity: 40,
    packageFee: 0,
    durationDays: 39,
    dailyLimit: 2,
    startAt: local(2026, 12, 1),
    endAt: local(2027, 1, 9),
    remainingQuantity: 30,
    usedQuantity: 10,
    status: ServicePackageStatus.ACTIVE,
    usedToday: 1,
    remainingToday: 1,
    items: [
      {
        slug: 'i1',
        product: { slug: 'p', name: 'Cà phê sữa' },
        variant: { slug: 'v1', size: { name: 'M' } },
      },
      {
        slug: 'i2',
        product: { slug: 'p', name: 'Cà phê sữa' },
        variant: { slug: 'v2', size: { name: 'M' } },
      },
      { slug: 'i3', product: { slug: 'q', name: 'Trà đào' } },
    ],
    ...over,
  }) as ICustomerServicePackage

it('gói đang dùng: còn / tổng, hôm nay còn, hạn dùng, giá mỗi ly, món gộp trùng', () => {
  render(<PackageSummaryCard pkg={pkg()} isDark={false} testID="card" />)
  expect(screen.getByText('30')).toBeTruthy()
  expect(
    screen.getByText('profile.servicePackage.remaining{"total":40}'),
  ).toBeTruthy()
  expect(screen.getByText('profile.servicePackage.todayLeft')).toBeTruthy()
  expect(
    screen.getByText(
      'profile.servicePackage.todayLeftValue{"left":1,"limit":2}',
    ),
  ).toBeTruthy()
  // Ngày dùng cuối 08/01 (endAt là 00:00 ngày 09/01)
  expect(screen.getByText(/^08\/01\/2027 · /)).toBeTruthy()
  expect(screen.getByText('7.000 đ')).toBeTruthy()
  expect(screen.getAllByText('Cà phê sữa · M')).toHaveLength(1)
  expect(screen.getByText('Trà đào')).toBeTruthy()
  expect(screen.getByText('profile.servicePackage.status.active')).toBeTruthy()
  const width = StyleSheet.flatten(
    screen.getByTestId('card-progress').props.style,
  ).width
  expect(width).toBe('75%')
})

it('gói hết hạn: không có dòng "hôm nay còn", không đếm ngày còn lại', () => {
  render(
    <PackageSummaryCard
      pkg={pkg({ status: ServicePackageStatus.EXPIRED, remainingToday: 0 })}
      isDark={false}
    />,
  )
  expect(screen.queryByText('profile.servicePackage.todayLeft')).toBeNull()
  expect(screen.queryByText(/daysLeft/)).toBeNull()
  expect(screen.getByText('08/01/2027')).toBeTruthy()
  expect(screen.getByText('profile.servicePackage.status.expired')).toBeTruthy()
})

it('có onPress thì cả thẻ bấm được', () => {
  const onPress = jest.fn()
  render(
    <PackageSummaryCard
      pkg={pkg()}
      isDark={false}
      onPress={onPress}
      testID="card"
    />,
  )
  fireEvent.press(screen.getByTestId('card'))
  expect(onPress).toHaveBeenCalled()
})

// NativeWind bỏ cả style khi Pressable nhận style dạng hàm: thẻ mất nền trắng,
// đệm và khoảng cách (thấy trên iPhone). Nền phải nằm ở View thường.
it('thẻ bấm được vẫn giữ nền thẻ trên một View thường', () => {
  render(
    <PackageSummaryCard
      pkg={pkg()}
      isDark={false}
      onPress={() => {}}
      testID="card"
    />,
  )
  expect(typeof screen.getByTestId('card').props.style).not.toBe('function')
  const surface = StyleSheet.flatten(
    screen.getByTestId('card-surface').props.style,
  )
  expect(surface.backgroundColor).toBe('#ffffff')
  expect(surface.padding).toBe(16)
})
