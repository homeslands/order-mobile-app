// Mục "… gần đây" dùng chung (giao dịch xu ở ví, đơn hàng ở Home): tiêu đề
// kiểu Home (18, đậm, link màu chính), thẻ trắng phẳng, dòng có chấm icon,
// đường kẻ thụt từ cột chữ, đủ ba trạng thái tải / lỗi / trống.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { RecentListSection } from '@/components/ui/recent-list-section'
import { colors } from '@/constants'

const Icon = () => null
const rows = [
  {
    key: 'a',
    Icon,
    title: 'Dòng A',
    subtitle: '19:40 · 14/08/2026',
    value: '+500.000',
    valueColor: '#16a34a',
    caption: 'Đã thanh toán',
    onPress: jest.fn(),
  },
  {
    key: 'b',
    Icon,
    title: 'Dòng B',
    subtitle: 'phụ',
    value: '−88.000',
    valueColor: '#ef4444',
    onPress: jest.fn(),
  },
]
const base = {
  title: 'Giao dịch gần đây',
  seeAllLabel: 'Xem tất cả',
  emptyText: 'Trống',
  errorText: 'Lỗi tải',
  retryLabel: 'Thử lại',
  isDark: false,
  testIDPrefix: 'rl',
}

it('tiêu đề kiểu Home: 18, không viết hoa toàn bộ; link Xem tất cả', () => {
  const onSeeAll = jest.fn()
  render(
    <RecentListSection
      {...base}
      rows={rows}
      loading={false}
      error={false}
      onSeeAll={onSeeAll}
      onRetry={jest.fn()}
    />,
  )
  const title = StyleSheet.flatten(
    screen.getByText('Giao dịch gần đây').props.style,
  )
  expect(title.fontSize).toBe(18)
  expect(title.textTransform).toBeUndefined()
  fireEvent.press(screen.getByText('Xem tất cả'))
  expect(onSeeAll).toHaveBeenCalled()
})

it('dòng: tiêu đề, dòng phụ, giá trị, chú thích; bấm gọi đúng dòng', () => {
  render(
    <RecentListSection
      {...base}
      rows={rows}
      loading={false}
      error={false}
      onSeeAll={jest.fn()}
      onRetry={jest.fn()}
    />,
  )
  expect(screen.getByText('Dòng A')).toBeTruthy()
  expect(screen.getByText('+500.000')).toBeTruthy()
  expect(screen.getByText('Đã thanh toán')).toBeTruthy()
  fireEvent.press(screen.getByTestId('rl-row-1'))
  expect(rows[1].onPress).toHaveBeenCalled()
  // Góp ý trên máy: chữ to làm dòng chật — chữ nhỏ một nấc, đệm dọc 16
  const row = StyleSheet.flatten(screen.getByTestId('rl-row-0').props.style)
  expect(row.paddingVertical).toBe(16)
  expect(row.paddingHorizontal).toBe(16)
  const fs = (text: string) =>
    StyleSheet.flatten(screen.getByText(text).props.style).fontSize
  expect(fs('Dòng A')).toBe(14)
  expect(fs('19:40 · 14/08/2026')).toBe(12)
  expect(fs('+500.000')).toBe(14)
  expect(fs('Đã thanh toán')).toBe(11)
  expect(
    StyleSheet.flatten(screen.getByTestId('rl-dot-0').props.style).width,
  ).toBe(36)
})

it('thẻ trắng phẳng như Home — không đổ bóng', () => {
  render(
    <RecentListSection
      {...base}
      rows={rows}
      loading={false}
      error={false}
      onSeeAll={jest.fn()}
      onRetry={jest.fn()}
    />,
  )
  const card = StyleSheet.flatten(screen.getByTestId('rl-card').props.style)
  expect(card.shadowOpacity).toBeUndefined()
  expect(card.borderRadius).toBe(16)
})

it('trống / lỗi + Thử lại', () => {
  const onRetry = jest.fn()
  const { rerender } = render(
    <RecentListSection
      {...base}
      rows={[]}
      loading={false}
      error={false}
      onSeeAll={jest.fn()}
      onRetry={onRetry}
    />,
  )
  expect(screen.getByText('Trống')).toBeTruthy()
  rerender(
    <RecentListSection
      {...base}
      rows={undefined}
      loading={false}
      error
      onSeeAll={jest.fn()}
      onRetry={onRetry}
    />,
  )
  expect(screen.getByText('Lỗi tải')).toBeTruthy()
  expect(screen.queryByText('Trống')).toBeNull()
  fireEvent.press(screen.getByText('Thử lại'))
  expect(onRetry).toHaveBeenCalled()
})

// Trang chủ: nút gạt Xu / Điểm thay link "Xem tất cả"; nút mắt che số tiền
// Kiểu ví / ngân hàng: mọi dòng chung một vòng icon trung tính
it('vòng icon trung tính, giống nhau mọi dòng', () => {
  const bg = (id: string) =>
    StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor
  const props = {
    ...base,
    rows,
    loading: false,
    error: false,
    onSeeAll: jest.fn(),
    onRetry: jest.fn(),
  }
  const { rerender } = render(<RecentListSection {...props} />)
  expect(bg('rl-dot-0')).toBe(`${colors.foreground.light}0D`)
  expect(bg('rl-dot-1')).toBe(`${colors.foreground.light}0D`)
  rerender(<RecentListSection {...props} isDark />)
  expect(bg('rl-dot-0')).toBe(`${colors.foreground.dark}14`)
})

describe('accessory + masked', () => {
  it('accessory nằm dưới tiêu đề, vẫn giữ link Xem tất cả', () => {
    const { Text } = jest.requireActual('react-native')
    const onSeeAll = jest.fn()
    render(
      <RecentListSection
        {...base}
        onSeeAll={onSeeAll}
        accessory={<Text>[SEG]</Text>}
        rows={rows}
        loading={false}
        error={false}
        onRetry={jest.fn()}
      />,
    )
    expect(screen.getByText('[SEG]')).toBeTruthy()
    expect(screen.getByTestId('rl-accessory')).toBeTruthy()
    fireEvent.press(screen.getByText('Xem tất cả'))
    expect(onSeeAll).toHaveBeenCalled()
  })

  it('masked: số tiền thành ••••, mặc định không che', () => {
    const { rerender } = render(
      <RecentListSection
        {...base}
        rows={rows}
        loading={false}
        error={false}
        onSeeAll={jest.fn()}
        onRetry={jest.fn()}
      />,
    )
    expect(screen.getByText('+500.000')).toBeTruthy()
    rerender(
      <RecentListSection
        {...base}
        rows={rows}
        loading={false}
        error={false}
        onSeeAll={jest.fn()}
        onRetry={jest.fn()}
        masked
      />,
    )
    expect(screen.queryByText('+500.000')).toBeNull()
    expect(screen.getAllByText('••••')).toHaveLength(2)
  })
})
