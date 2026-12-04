jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-return
  require('react-native-reanimated/mock'),
)

import { render, fireEvent } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { DeliveryInfoRow } from '@/components/delivery/delivery-info-row'
import {
  SEASONAL_THEMES,
  type SeasonalPalette,
} from '@/constants/seasonal-theme.constant'
import { setActivePalette } from '@/lib/seasonal-theme/active-palette'

const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')
  ?.primary as SeasonalPalette

describe('DeliveryInfoRow theo chủ đề lễ', () => {
  const emptyBg = (isDark: boolean): string => {
    const { getByTestId } = render(
      <DeliveryInfoRow address="" onPress={jest.fn()} isDark={isDark} />,
    )
    const style = StyleSheet.flatten(
      getByTestId('delivery-info-row').props.style,
    ) as { backgroundColor?: unknown }
    return String(style.backgroundColor).replace(/\s/g, '')
  }

  afterEach(() => setActivePalette(null))

  it('ngoài mùa lễ: nền chưa có địa chỉ giữ đúng màu cam hiện nay', () => {
    expect(emptyBg(false)).toBe('rgba(247,167,55,0.06)')
    expect(emptyBg(true)).toBe('rgba(214,137,16,0.08)')
  })

  it('mùa Noel: nền chưa có địa chỉ theo màu chính Noel', () => {
    setActivePalette(noel)
    expect(emptyBg(false)).toBe('rgba(217,45,58,0.06)')
  })
})

describe('DeliveryInfoRow', () => {
  it('renders CTA text when no address', () => {
    const { getByText } = render(
      <DeliveryInfoRow address="" onPress={jest.fn()} isDark={false} />,
    )
    expect(getByText('Chọn địa chỉ giao hàng')).toBeTruthy()
  })

  it('renders address text when address provided', () => {
    const { getByText } = render(
      <DeliveryInfoRow
        address="123 Nguyễn Trãi, Q.5"
        onPress={jest.fn()}
        isDark={false}
      />,
    )
    expect(getByText('123 Nguyễn Trãi, Q.5')).toBeTruthy()
  })

  it('calls onPress when tapped', () => {
    const onPress = jest.fn()
    const { getByTestId } = render(
      <DeliveryInfoRow address="" onPress={onPress} isDark={false} />,
    )
    fireEvent.press(getByTestId('delivery-info-row'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
