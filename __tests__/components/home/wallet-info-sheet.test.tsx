// Chú thích ẩn ở thẻ ví Trang chủ: xu và điểm tích luỹ là gì, có từ đâu,
// dùng vào việc gì, quy đổi ra sao (góp ý trên máy). Nội dung khớp BE: xu từ
// thẻ quà / được tặng / khuyến mãi, trả đơn ở quầy hoặc trong app; điểm tích
// theo giá trị đơn đã thanh toán (tỉ lệ là cấu hình BE — không ghi số).
import { render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import i18n from '@/i18n'

import { WalletInfoSheet } from '@/components/home/wallet-info-sheet'

jest.mock('@gorhom/bottom-sheet', () => ({
  BottomSheetModal: ({ children }: { children: ReactNode }) => children,
  BottomSheetScrollView: ({ children }: { children: ReactNode }) => children,
  BottomSheetBackdrop: () => null,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/components/ui/glass-sheet-background', () => ({
  GlassSheetBackground: () => null,
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

it('nói xu và điểm là gì, có từ đâu, dùng vào đâu, quy đổi', () => {
  render(<WalletInfoSheet visible onDismiss={jest.fn()} />)
  expect(screen.getByText('Xu và điểm tích luỹ')).toBeTruthy()
  // Xu
  expect(screen.getByText('Xu')).toBeTruthy()
  expect(
    screen.getByText('Mua thẻ quà, nhập mã thẻ quà, được tặng hoặc khuyến mãi'),
  ).toBeTruthy()
  expect(
    screen.getByText(
      'Trả đơn ở quầy (Trả bằng xu) hoặc khi thanh toán trong app',
    ),
  ).toBeTruthy()
  // Không ghi tỉ giá cho xu — "1 xu = 1đ" làm xu trông như tiền ảo (App Review 3.1.1)
  expect(screen.queryByText('1 xu = 1đ')).toBeNull()
  // Điểm
  expect(screen.getByText('Điểm tích luỹ')).toBeTruthy()
  expect(
    screen.getByText('Tự động tích theo giá trị mỗi đơn đã thanh toán'),
  ).toBeTruthy()
  expect(screen.getByText('Trừ vào tiền đơn khi thanh toán')).toBeTruthy()
  expect(screen.getByText('1 điểm = 1đ')).toBeTruthy()
})

it('tiếng Anh đủ chuỗi', async () => {
  await i18n.changeLanguage('en')
  render(<WalletInfoSheet visible onDismiss={jest.fn()} />)
  expect(screen.getByText('Coins and loyalty points')).toBeTruthy()
  expect(screen.queryByText('1 coin = 1 VND')).toBeNull()
  await i18n.changeLanguage('vi')
})
