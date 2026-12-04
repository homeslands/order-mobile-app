// Bánh xe ngày sinh ở màn Thông tin cá nhân (spec profile-info-merge 4.2):
// năm 1900 → năm nay (BE chỉ nhận 19xx / 20xx), không gửi ngày tương lai,
// kẹp ngày theo số ngày của tháng; onSelect trả promise thì chờ — chỉ đóng
// khi lưu thành công.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createRef } from 'react'
import { ScrollView } from 'react-native'

import i18n from '@/i18n'

import {
  DateOfBirthWheelPicker,
  type DateOfBirthWheelPickerRef,
} from '@/components/profile/date-of-birth-wheel-picker'
import { clampDob, dobMax } from '@/utils/profile-fields'

const mockDismiss = jest.fn()
const mockPresent = jest.fn()
jest.mock('@gorhom/bottom-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    BottomSheetModal: React.forwardRef(
      ({ children }: { children: unknown }, ref: unknown) => {
        React.useImperativeHandle(ref, () => ({
          present: mockPresent,
          dismiss: mockDismiss,
        }))
        return children
      },
    ),
    BottomSheetBackdrop: () => null,
  }
})
jest.mock('@/components/ui/glass-sheet-background', () => ({
  GlassSheetBackground: () => null,
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => jest.clearAllMocks())

const confirm = () =>
  fireEvent.press(screen.getByText(i18n.t('profile:profile.dobPicker.confirm')))

const year = new Date().getFullYear()

it('năm từ 1900 tới năm nay', () => {
  render(<DateOfBirthWheelPicker value="1996-08-14" onSelect={jest.fn()} />)
  expect(screen.getByText('1900')).toBeTruthy()
  expect(screen.getByText(String(year))).toBeTruthy()
  expect(screen.queryByText(String(year + 1))).toBeNull()
})

it('ngày sau hôm nay → gửi ngày đã kẹp (không quá hôm nay)', () => {
  const onSelect = jest.fn()
  const future = `${year}-12-31`
  render(<DateOfBirthWheelPicker value={future} onSelect={onSelect} />)
  confirm()
  expect(onSelect).toHaveBeenCalledWith(clampDob(future))
  expect(onSelect.mock.calls[0][0] <= dobMax()).toBe(true)
})

it('29/02 năm không nhuận → 28/02', () => {
  const onSelect = jest.fn()
  render(<DateOfBirthWheelPicker value="2023-02-01" onSelect={onSelect} />)
  const [dayWheel] = screen.UNSAFE_getAllByType(ScrollView)
  // ô 40 / ITEM_HEIGHT — cuộn tới ngày 29
  const itemH =
    (dayWheel.props.contentContainerStyle as { paddingVertical: number })
      .paddingVertical / 2
  fireEvent(dayWheel, 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { y: 28 * itemH } },
  })
  confirm()
  expect(onSelect).toHaveBeenCalledWith('2023-02-28')
})

it('onSelect trả false → sheet không đóng; true → đóng', async () => {
  const ref = createRef<DateOfBirthWheelPickerRef>()
  const onSelect = jest.fn().mockResolvedValueOnce(false)
  render(
    <DateOfBirthWheelPicker ref={ref} value="1996-08-14" onSelect={onSelect} />,
  )
  await act(async () => {
    confirm()
  })
  expect(onSelect).toHaveBeenCalledWith('1996-08-14')
  expect(mockDismiss).not.toHaveBeenCalled()
  onSelect.mockResolvedValueOnce(true)
  await act(async () => {
    confirm()
  })
  expect(mockDismiss).toHaveBeenCalled()
})

it('onSelect thường (không promise) → đóng ngay như cũ', () => {
  render(<DateOfBirthWheelPicker value="1996-08-14" onSelect={jest.fn()} />)
  confirm()
  expect(mockDismiss).toHaveBeenCalled()
})
