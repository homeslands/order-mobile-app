// Một dòng ở màn Thông tin cá nhân: vòng icon trung tính như dòng giao dịch,
// giá trị bên phải; trống thì hiện chữ "Thêm" màu chính; chỉ có › khi bấm
// được; nhãn xác thực đúng token màu.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { ProfileInfoRow } from '@/components/profile/info/profile-info-row'
import { txIconTone } from '@/components/ui/recent-list-section'
import { colors } from '@/constants'

const Icon = () => null
const color = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style).color

it('có giá trị: hiện giá trị, bấm được thì có ›', () => {
  const onPress = jest.fn()
  render(
    <ProfileInfoRow
      Icon={Icon}
      label="Họ và tên"
      value="Nguyễn Văn An"
      emptyLabel="Thêm"
      onPress={onPress}
      first
      isDark={false}
      testID="r"
    />,
  )
  expect(screen.getByText('Nguyễn Văn An')).toBeTruthy()
  expect(screen.getByTestId('r-chevron')).toBeTruthy()
  fireEvent.press(screen.getByTestId('r'))
  expect(onPress).toHaveBeenCalled()
  expect(
    StyleSheet.flatten(screen.getByTestId('r-dot').props.style).backgroundColor,
  ).toBe(txIconTone(false).bg)
  expect(screen.queryByTestId('r-separator')).toBeNull()
})

it('trống: "Thêm" màu chính', () => {
  render(
    <ProfileInfoRow
      Icon={Icon}
      label="Ngày sinh"
      emptyLabel="Thêm"
      onPress={jest.fn()}
      first={false}
      isDark
      testID="r"
    />,
  )
  expect(color('Thêm')).toBe(colors.primary.dark)
  expect(screen.getByTestId('r-separator')).toBeTruthy()
})

it('không onPress: không có ›; tag warn / ok đúng màu token', () => {
  const { rerender } = render(
    <ProfileInfoRow
      Icon={Icon}
      label="Email"
      value="a@b.c"
      emptyLabel="Thêm"
      tag={{ text: 'Chưa xác thực', tone: 'warn' }}
      first
      isDark={false}
      testID="r"
    />,
  )
  expect(screen.queryByTestId('r-chevron')).toBeNull()
  expect(color('Chưa xác thực')).toBe(colors.warning.textLight)
  rerender(
    <ProfileInfoRow
      Icon={Icon}
      label="Email"
      value="a@b.c"
      emptyLabel="Thêm"
      tag={{ text: 'Đã xác thực', tone: 'ok' }}
      first
      isDark
      testID="r"
    />,
  )
  expect(color('Đã xác thực')).toBe(colors.success.dark)
})
