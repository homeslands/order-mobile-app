// Nút gạt hai lựa chọn (Xu / Điểm ở "Giao dịch gần đây" của Trang chủ).
import { fireEvent, render, screen } from '@testing-library/react-native'

import { SegmentedToggle } from '@/components/ui/segmented-toggle'

const OPTS = [
  { value: 'coin' as const, label: 'Xu' },
  { value: 'points' as const, label: 'Điểm' },
]

it('bấm lựa chọn kia gọi onChange; lựa chọn đang chọn có trạng thái selected', () => {
  const onChange = jest.fn()
  render(
    <SegmentedToggle
      options={OPTS}
      value="coin"
      onChange={onChange}
      isDark={false}
      testID="seg"
    />,
  )
  expect(screen.getByTestId('seg-coin').props.accessibilityState.selected).toBe(
    true,
  )
  fireEvent.press(screen.getByText('Điểm'))
  expect(onChange).toHaveBeenCalledWith('points')
})

it('bấm lại lựa chọn đang chọn không gọi onChange', () => {
  const onChange = jest.fn()
  render(
    <SegmentedToggle
      options={OPTS}
      value="coin"
      onChange={onChange}
      isDark={false}
    />,
  )
  fireEvent.press(screen.getByText('Xu'))
  expect(onChange).not.toHaveBeenCalled()
})
