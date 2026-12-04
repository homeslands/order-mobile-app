// OrderReadyPickupSheet mount cạnh navigator tab (không bị key chủ đề remount):
// đổi chủ đề lễ lúc chạy phải làm nút "Xem chi tiết đơn" đổi màu theo.
import { act, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { OrderReadyPickupSheet } from '@/components/notification/order-ready-pickup-sheet'
import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import { setActivePalette } from '@/lib/seasonal-theme/active-palette'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

jest.mock('@/lib/auth/server-clock', () => ({
  serverNow: () => Date.parse('2026-06-01T00:00:00+07:00'),
}))
jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)
jest.mock('expo-router', () => ({ usePathname: () => '/home' }))
jest.mock('lucide-react-native', () => ({ CheckCircle2: () => null }))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('@/components/ui/glass-sheet-background', () => ({
  GlassSheetBackground: () => null,
}))
jest.mock('@/providers/toast-provider', () => ({
  showToastInternal: jest.fn(),
}))
jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: jest.fn() },
  scheduleTransitionTask: jest.fn(),
}))
jest.mock('@/hooks/use-order-ready-queue', () => ({
  useOrderReadyQueue: () => ({
    activeOrder: null,
    pendingCount: 0,
    markDone: jest.fn(),
    suppressFor: jest.fn(),
  }),
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  initialWindowMetrics: undefined,
}))
jest.mock('@gorhom/bottom-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { createElement: h, forwardRef, useImperativeHandle } = require('react')
  const { View: V } = require('react-native')
  /* eslint-enable @typescript-eslint/no-require-imports */
  const BottomSheetModal = forwardRef(
    (props: { children: unknown }, ref: unknown) => {
      useImperativeHandle(ref, () => ({ present: () => {}, dismiss: () => {} }))
      return h(V, null, props.children)
    },
  )
  return { BottomSheetModal, BottomSheetBackdrop: () => null }
})

const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')!

const setTheme = (on: boolean) =>
  act(() => {
    setActivePalette(on ? noel.primary : null)
    useSeasonalThemeStore.setState({
      themeId: on ? 'noel' : null,
      theme: on ? noel : null,
    })
  })

const buttonBg = (): unknown =>
  (
    StyleSheet.flatten(
      screen.getByLabelText('Xem chi tiết đơn').props.style,
    ) as { backgroundColor?: unknown }
  ).backgroundColor

describe('OrderReadyPickupSheet theo chủ đề lễ', () => {
  afterEach(() => setTheme(false))

  it('đổi chủ đề khi sheet đang mount thì màu nút đổi theo', () => {
    setTheme(false)
    render(<OrderReadyPickupSheet />)
    expect(buttonBg()).toBe('#F7A737')
    setTheme(true)
    expect(buttonBg()).toBe(noel.primary.light)
  })
})
