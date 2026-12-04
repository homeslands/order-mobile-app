// Một dòng của danh sách dài (FlashList) theo kiểu nhóm iOS: các dòng liền
// nhau thành một thẻ trắng — dòng đầu bo trên, dòng cuối bo dưới, kẻ thụt
// từ cột chữ giữa các dòng. Cùng kiểu dòng với "… gần đây".
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import {
  InsetListItem,
  InsetListSkeleton,
} from '@/components/ui/recent-list-section'

const row = {
  key: 'a',
  Icon: () => null,
  iconColor: '#22c55e',
  title: 'Nạp thẻ quà tặng',
  subtitle: '09:12 · 02/08/2026',
  value: '+500.000',
  valueColor: '#16a34a',
  onPress: jest.fn(),
}
const flat = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<
    string,
    unknown
  >

it('dòng đầu bo trên, không kẻ; dòng cuối bo dưới', () => {
  const { rerender } = render(
    <InsetListItem row={row} first last={false} isDark={false} testID="r" />,
  )
  expect(flat('r').borderTopLeftRadius).toBe(16)
  expect(flat('r').borderBottomLeftRadius).toBe(0)
  expect(screen.queryByTestId('r-separator')).toBeNull()
  rerender(
    <InsetListItem row={row} first={false} last isDark={false} testID="r" />,
  )
  expect(flat('r').borderTopLeftRadius).toBe(0)
  expect(flat('r').borderBottomLeftRadius).toBe(16)
  expect(screen.getByTestId('r-separator')).toBeTruthy()
})

it('nội dung và bấm', () => {
  render(<InsetListItem row={row} first last isDark={false} testID="r" />)
  expect(screen.getByText('Nạp thẻ quà tặng')).toBeTruthy()
  expect(screen.getByText('+500.000')).toBeTruthy()
  fireEvent.press(screen.getByText('Nạp thẻ quà tặng'))
  expect(row.onPress).toHaveBeenCalled()
})

// Khung chờ cùng dáng danh sách mới: tiêu đề + các dòng gom trong một thẻ
// trắng (chấm tròn, hai vạch chữ, vạch số bên phải) — thay khối thẻ rời
describe('InsetListSkeleton', () => {
  it('số dòng theo yêu cầu, nằm trong một thẻ trắng', () => {
    render(<InsetListSkeleton rows={3} isDark={false} />)
    expect(screen.getAllByTestId(/^inset-skeleton-row-/)).toHaveLength(3)
    expect(
      StyleSheet.flatten(screen.getByTestId('inset-skeleton-card').props.style)
        .borderRadius,
    ).toBe(16)
  })
})
