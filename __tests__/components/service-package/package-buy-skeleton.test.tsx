// Khung chờ màn mua gói dựng từ chính các khối thật: nhãn tĩnh hiện, giá trị
// mẫu phải bị che để khách không đọc nhầm thành gói thật.
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { PackageBuySkeleton } from '@/components/service-package/package-buy-skeleton'
import i18n from '@/i18n'

/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) => `${v}${c ? ` ${c}` : ''}`,
}))
jest.mock('expo-image', () => ({ Image: require('react-native').View }))
jest.mock('lucide-react-native', () => ({
  Check: () => null,
  ChevronRight: () => null,
  CupSoda: () => null,
}))
jest.mock('@/components/ui/text', () => ({
  Text: require('react-native').Text,
}))
/* eslint-enable @typescript-eslint/no-require-imports */

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

it('nhãn tĩnh hiện, mọi giá trị mẫu bị che, chưa chọn cách trả nào', () => {
  render(<PackageBuySkeleton isDark={false} primaryColor="orange" />)
  const hidden = { includeHiddenElements: true }
  for (const label of ['Áp dụng cho', 'Cách thanh toán', 'Thời hạn'])
    expect(screen.getByText(label, hidden)).toBeTruthy()
  for (const value of [
    'Gói cà phê 30 ngày',
    '30',
    /^25000/,
    '30 ngày',
    '2 ly',
    'Cà phê sữa',
  ]) {
    const node = screen.getByText(value, hidden)
    expect(StyleSheet.flatten(node.props.style).color).toBe('transparent')
  }
  for (const id of ['method-point', 'method-bank-transfer'])
    expect(screen.getByTestId(id, hidden).props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false, disabled: true }),
    )
})
