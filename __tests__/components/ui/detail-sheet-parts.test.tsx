// Khối dùng chung của sheet chi tiết giao dịch (điểm, xu): phần đầu căn giữa,
// nhóm thông tin thẻ trắng, dòng thông tin kẻ thụt kiểu iOS, nhãn trạng thái.
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { Text } from '@/components/ui/text'

import { colors } from '@/constants'

import {
  DetailGroup,
  DetailHero,
  DetailRow,
  StatusPill,
} from '@/components/ui/detail-sheet-parts'

it('phần đầu: icon, nhãn loại, số có dấu cùng màu loại', () => {
  render(
    <DetailHero
      Icon={() => null}
      color="#16a34a"
      title="Tích lũy"
      amount="+1.240 điểm"
      sub="Số dư sau: 47.990 điểm"
    />,
  )
  expect(screen.getByText('Tích lũy')).toBeTruthy()
  expect(
    StyleSheet.flatten(screen.getByText('+1.240 điểm').props.style).color,
  ).toBe('#16a34a')
  expect(screen.getByText('Số dư sau: 47.990 điểm')).toBeTruthy()
})

it('dòng đầu nhóm không kẻ; dòng sau kẻ thụt từ lề chữ', () => {
  render(
    <DetailGroup isDark={false}>
      <DetailRow label="Trạng thái" first isDark={false} testID="r1">
        <Text>Đã xác nhận</Text>
      </DetailRow>
      <DetailRow label="Ngày" isDark={false} testID="r2">
        <Text>08:37 · 05/10/2026</Text>
      </DetailRow>
    </DetailGroup>,
  )
  expect(screen.queryByTestId('r1-separator')).toBeNull()
  const sep = StyleSheet.flatten(screen.getByTestId('r2-separator').props.style)
  expect(sep.left).toBe(16)
  expect(sep.height).toBe(StyleSheet.hairlineWidth)
})

it('nhãn trạng thái: nền tô nhạt cùng màu chữ', () => {
  render(<StatusPill label="Chờ xử lý" color="#b45309" testID="p" />)
  expect(
    StyleSheet.flatten(screen.getByTestId('p').props.style).backgroundColor,
  ).toBe('#b453091F')
})

it('phần đầu: vòng icon trung tính như dòng danh sách, chỉ số tiền mang màu', () => {
  render(
    <DetailHero
      Icon={() => null}
      color="#16a34a"
      title="Tích lũy"
      amount="+1.240 điểm"
      testID="hero"
    />,
  )
  expect(
    StyleSheet.flatten(screen.getByTestId('hero-icon').props.style)
      .backgroundColor,
  ).toBe(`${colors.foreground.light}0D`)
})
