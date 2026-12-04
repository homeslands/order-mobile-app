// Sheet sửa từng trường ở màn Thông tin cá nhân (spec profile-info-merge
// 4.2): Tên bắt buộc (báo dưới ô, Lưu tắt), không đổi gì thì Lưu tắt, gửi đã
// trim (họ / địa chỉ trống → null), lưu lỗi thì sheet vẫn mở và giữ chữ.
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native'

import { StyleSheet } from 'react-native'

import i18n from '@/i18n'

import { AddressSheet } from '@/components/profile/info/address-sheet'
import { NameSheet } from '@/components/profile/info/name-sheet'

const mockDismiss = jest.fn()
jest.mock('@gorhom/bottom-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react')
  const { TextInput } = require('react-native')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    // Vẽ cả chân sheet (footerComponent) — nút Huỷ / Lưu nằm ở đó
    BottomSheetModal: React.forwardRef(
      (
        {
          children,
          footerComponent,
        }: { children: unknown; footerComponent?: (p: object) => unknown },
        ref: unknown,
      ) => {
        React.useImperativeHandle(ref, () => ({
          present: jest.fn(),
          dismiss: mockDismiss,
        }))
        return [children, footerComponent?.({})]
      },
    ),
    BottomSheetFooter: ({ children }: { children: unknown }) => children,
    BottomSheetScrollView: ({ children }: { children: unknown }) => children,
    BottomSheetBackdrop: () => null,
    BottomSheetTextInput: TextInput,
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/components/ui/glass-sheet-background', () => ({
  GlassSheetBackground: () => null,
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => jest.clearAllMocks())

const saveBtn = () => screen.getByTestId('profile-sheet-save')
const disabled = () => saveBtn().props.accessibilityState?.disabled

describe('NameSheet', () => {
  const setup = (onSave = jest.fn().mockResolvedValue(true)) => {
    const onDismiss = jest.fn()
    render(
      <NameSheet
        visible
        onDismiss={onDismiss}
        lastName="Nguyễn"
        firstName="An"
        onSave={onSave}
      />,
    )
    return { onSave, onDismiss }
  }

  it('không đổi gì: Lưu tắt', () => {
    setup()
    expect(disabled()).toBe(true)
  })

  it('tên trống: báo "Vui lòng nhập tên", Lưu tắt', () => {
    setup()
    fireEvent.changeText(screen.getByTestId('name-sheet-first'), '   ')
    expect(screen.getByText('Vui lòng nhập tên')).toBeTruthy()
    expect(disabled()).toBe(true)
  })

  it('lưu gửi payload đã trim, họ trống → null; thành công thì đóng', async () => {
    const { onSave, onDismiss } = setup()
    fireEvent.changeText(screen.getByTestId('name-sheet-last'), '  ')
    fireEvent.changeText(screen.getByTestId('name-sheet-first'), ' Bình ')
    await act(async () => {
      fireEvent.press(saveBtn())
    })
    expect(onSave).toHaveBeenCalledWith({ lastName: null, firstName: 'Bình' })
    expect(onDismiss).toHaveBeenCalled()
  })

  it('lưu lỗi: sheet vẫn mở, giữ chữ đang gõ', async () => {
    const { onDismiss } = setup(jest.fn().mockResolvedValue(false))
    fireEvent.changeText(screen.getByTestId('name-sheet-first'), 'Bình')
    await act(async () => {
      fireEvent.press(saveBtn())
    })
    expect(onDismiss).not.toHaveBeenCalled()
    expect(screen.getByTestId('name-sheet-first').props.value).toBe('Bình')
  })

  it('nhãn Họ có "(không bắt buộc)" theo ngôn ngữ', async () => {
    setup()
    expect(screen.getByText(/\(không bắt buộc\)/)).toBeTruthy()
    await act(async () => {
      await i18n.changeLanguage('en')
    })
    expect(screen.getByText(/\(optional\)/)).toBeTruthy()
    await act(async () => {
      await i18n.changeLanguage('vi')
    })
  })
})

describe('AddressSheet', () => {
  it('xoá trắng → { address: null }', async () => {
    const onSave = jest.fn().mockResolvedValue(true)
    render(
      <AddressSheet
        visible
        onDismiss={jest.fn()}
        address="12 Lê Lợi"
        onSave={onSave}
      />,
    )
    expect(disabled()).toBe(true)
    fireEvent.changeText(screen.getByTestId('address-sheet-input'), '  ')
    await act(async () => {
      fireEvent.press(saveBtn())
    })
    expect(onSave).toHaveBeenCalledWith({ address: null })
  })
})

// Góp ý trên máy: hai nút phải là chân sheet cố định (như sheet xác nhận mua
// thẻ), không trôi theo nội dung
it('Huỷ / Lưu nằm trong chân sheet', () => {
  render(
    <NameSheet
      visible
      onDismiss={jest.fn()}
      lastName="Nguyễn"
      firstName="An"
      onSave={jest.fn()}
    />,
  )
  const footer = screen.getByTestId('profile-sheet-footer')
  expect(within(footer).getByTestId('profile-sheet-save')).toBeTruthy()
  expect(within(footer).getByText('Huỷ')).toBeTruthy()
})

it('nút chân sheet cao 48, bo tròn như các chân màn khác', () => {
  render(
    <NameSheet
      visible
      onDismiss={jest.fn()}
      lastName="Nguyễn"
      firstName="An"
      onSave={jest.fn()}
    />,
  )
  const st = StyleSheet.flatten(
    screen.getByTestId('profile-sheet-save').props.style,
  )
  expect(st.minHeight).toBe(48)
  expect(st.borderRadius).toBe(9999)
})
