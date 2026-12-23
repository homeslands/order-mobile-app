// Hộp thoại phải có nền đặc cả trên máy có Liquid Glass: khung bao chạy
// opacity 0 → 1, iOS không vẽ kính khi view cha có alpha < 1 ⇒ hộp mất nền.
import { act, render, screen } from '@testing-library/react-native'

import { PointConfirmDialog } from '@/app/payment/payment-point-confirm-dialog'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

jest.mock('@/hooks/use-glass', () => ({ useGlassEnabled: () => true }))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('@/components/navigation/pressable-with-feedback', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  PressableWithFeedback: require('react-native').Pressable,
}))
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (k: string) => k }),
}))

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

it('Dialog: nền thẻ đặc', () => {
  render(
    <Dialog open onOpenChange={jest.fn()}>
      <Dialog.Content>
        <Text>nội dung</Text>
      </Dialog.Content>
    </Dialog>,
  )
  expect(screen.getByTestId('dialog-background')).toHaveStyle({
    backgroundColor: colors.card.light,
  })
})

it('hộp xác nhận trả xu: nền thẻ đặc', async () => {
  render(
    <PointConfirmDialog
      visible
      onClose={jest.fn()}
      onConfirm={jest.fn()}
      orderSubtotal={1000}
      coinBalance={5000}
      primaryColor="orange"
      isDark
    />,
  )
  await act(async () => {})
  expect(screen.getByTestId('point-confirm-background')).toHaveStyle({
    backgroundColor: colors.card.dark,
  })
})

it('nút viền: chữ trắng ở chế độ tối', () => {
  render(<Button variant="outline">Giữ đơn</Button>)
  expect(String(screen.getByText('Giữ đơn').props.className)).toContain(
    'dark:text-white',
  )
})
