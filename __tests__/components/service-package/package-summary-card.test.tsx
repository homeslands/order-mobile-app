// Thẻ gói kiểu thẻ hội viên (nền tối, vòng ly, mộc TREND chìm, đường đục lỗ)
// + khối trắng giá mỗi ly / món áp dụng. "Hôm nay" và số ngày còn chỉ ở gói
// đang dùng, hạn dùng là ngày trước endAt, món trùng nhãn gộp làm một.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { processColor, StyleSheet } from 'react-native'

import {
  PackageInfoCard,
  PackageSummaryCard,
} from '@/components/service-package/package-summary-card'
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
jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => '#F7A737',
}))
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

it('gói đang dùng: số ly còn, vòng ly, hôm nay, hạn dùng, số ngày còn', () => {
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
  expect(screen.getByText('08/01/2027')).toBeTruthy()
  expect(screen.getByText(/^profile\.servicePackage\.daysLeft/)).toBeTruthy()
  expect(screen.getByText('profile.servicePackage.status.active')).toBeTruthy()
  // Vòng: còn 30/40 → nét vẽ phủ 75% chu vi
  const ring = screen.getByTestId('card-ring')
  const c = 2 * Math.PI * 44 // vòng 96px, nét 8px
  expect(Number(ring.props.strokeDashoffset)).toBeCloseTo(c * 0.25, 1)
})

it('thẻ có mộc TREND chìm, logo tô trắng', () => {
  render(<PackageSummaryCard pkg={pkg()} isDark={false} testID="card" />)
  expect(screen.getByTestId('card-logo').props.tintColor).toBe(
    processColor('#ffffff'),
  )
})

it('gói hết hạn: không có "hôm nay", không đếm ngày còn, hiện đã dùng', () => {
  render(
    <PackageSummaryCard
      pkg={pkg({ status: ServicePackageStatus.EXPIRED, remainingToday: 0 })}
      isDark={false}
    />,
  )
  expect(screen.queryByText('profile.servicePackage.todayLeft')).toBeNull()
  expect(screen.queryByText(/daysLeft/)).toBeNull()
  expect(screen.getByText('08/01/2027')).toBeTruthy()
  expect(
    screen.getByText(
      'profile.servicePackage.usedOfTotal{"used":10,"total":40}',
    ),
  ).toBeTruthy()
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

// NativeWind bỏ cả style khi Pressable nhận style dạng hàm: thẻ mất nền,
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
  expect(surface.backgroundColor).toBe('#1c1c1e')
})

// Lối vào đặt món bằng gói từ thẻ gói đang dùng.
it('có onOrderPress: gói đang dùng có nút "Đặt món bằng gói"', () => {
  const onOrderPress = jest.fn()
  const onPress = jest.fn()
  render(
    <PackageSummaryCard
      pkg={pkg()}
      isDark={false}
      onPress={onPress}
      onOrderPress={onOrderPress}
    />,
  )
  fireEvent.press(screen.getByText('profile.servicePackage.orderWithPackage'))
  expect(onOrderPress).toHaveBeenCalledTimes(1)
  expect(onPress).not.toHaveBeenCalled()
})

it('hết ly hôm nay: thay nút bằng chữ "mai dùng tiếp"', () => {
  render(
    <PackageSummaryCard
      pkg={pkg({ remainingToday: 0 })}
      isDark={false}
      onOrderPress={jest.fn()}
    />,
  )
  expect(
    screen.queryByText('profile.servicePackage.orderWithPackage'),
  ).toBeNull()
  expect(screen.getByText('profile.servicePackage.usedUpToday')).toBeTruthy()
})

it('không có onOrderPress hoặc gói đã hết hạn: không có nút', () => {
  const { unmount } = render(<PackageSummaryCard pkg={pkg()} isDark={false} />)
  expect(
    screen.queryByText('profile.servicePackage.orderWithPackage'),
  ).toBeNull()
  unmount()
  render(
    <PackageSummaryCard
      pkg={pkg({ status: ServicePackageStatus.EXPIRED })}
      isDark={false}
      onOrderPress={jest.fn()}
    />,
  )
  expect(
    screen.queryByText('profile.servicePackage.orderWithPackage'),
  ).toBeNull()
  expect(screen.queryByText('profile.servicePackage.usedUpToday')).toBeNull()
})

it('khối thông tin: giá mỗi ly, món gộp trùng, dòng lịch sử khi có onHistoryPress', () => {
  const onHistoryPress = jest.fn()
  render(
    <PackageInfoCard
      pkg={pkg()}
      isDark={false}
      onHistoryPress={onHistoryPress}
    />,
  )
  expect(screen.getByText('7.000 đ')).toBeTruthy()
  expect(screen.getAllByText('Cà phê sữa · M')).toHaveLength(1)
  expect(screen.getByText('Trà đào')).toBeTruthy()
  fireEvent.press(screen.getByText('profile.servicePackage.usageHistory'))
  expect(onHistoryPress).toHaveBeenCalled()
})

it('khối thông tin không có onHistoryPress thì không có dòng lịch sử', () => {
  render(<PackageInfoCard pkg={pkg()} isDark={false} />)
  expect(screen.queryByText('profile.servicePackage.usageHistory')).toBeNull()
})
