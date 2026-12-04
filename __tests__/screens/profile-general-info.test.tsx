// Màn Thông tin cá nhân gộp xem + sửa (spec profile-info-merge 4.1): dòng Hồ
// sơ / Liên hệ / Chi nhánh, sửa từng dòng qua sheet, trường trống hiện "Thêm",
// SĐT / email theo trạng thái xác thực, không còn nút Đăng xuất; edit=dob mở
// sẵn bánh xe; hết phiên (userInfo null) thì rời màn.
import * as fs from 'fs'
import * as path from 'path'

import { act, fireEvent, render, screen } from '@testing-library/react-native'

import i18n from '@/i18n'

import GeneralInfo from '@/app/profile/general-info'

jest.mock('cart-price-calc', () => ({}))
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/components/navigation/floating-header', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    FloatingHeader: ({ title }: { title: string }) => h(Text, null, title),
  }
})
const mockAvatarOpen = jest.fn()
jest.mock('@/hooks/use-avatar-picker', () => ({
  useAvatarPicker: () => ({
    open: mockAvatarOpen,
    sheetProps: {
      visible: false,
      onClose: jest.fn(),
      onCamera: jest.fn(),
      onLibrary: jest.fn(),
    },
    uploading: false,
  }),
}))
jest.mock('@/components/profile/avatar-picker-sheet', () => ({
  AvatarPickerSheet: () => null,
}))
const mockSave = jest.fn()
jest.mock('@/hooks/use-update-profile-field', () => ({
  useUpdateProfileField: () => ({ save: mockSave, saving: false }),
}))
const mockWheelOpen = jest.fn()
const mockWheelProps = jest.fn()
jest.mock('@/components/profile/date-of-birth-wheel-picker', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    DateOfBirthWheelPicker: React.forwardRef(
      ({ onSelect }: { onSelect: (d: string) => unknown }, ref: unknown) => {
        mockWheelProps(onSelect)
        React.useImperativeHandle(ref, () => ({
          open: mockWheelOpen,
          close: jest.fn(),
        }))
        return null
      },
    ),
  }
})
const mockNameProps = jest.fn()
jest.mock('@/components/profile/info/name-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    NameSheet: ({
      visible,
      onSave,
    }: {
      visible: boolean
      onSave: (p: unknown) => unknown
    }) => {
      mockNameProps(onSave)
      return visible ? h(Text, null, '[NAME SHEET]') : null
    },
  }
})
jest.mock('@/components/profile/info/address-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    AddressSheet: ({ visible }: { visible: boolean }) =>
      visible ? h(Text, null, '[ADDRESS SHEET]') : null,
  }
})
const mockPush = jest.fn()
const mockBack = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: {
    push: (...a: unknown[]) => mockPush(...a),
    back: () => mockBack(),
  },
}))
let mockParams: { edit?: string } = {}
let mockFocused = true
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  // Chạy callback như màn đang focus (bỏ qua khi mockFocused = false)
  useFocusEffect: (cb: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(() => {
      if (mockFocused) cb()
    }, [cb])
  },
}))
jest.mock('@/hooks/use-run-after-transition', () => ({
  useRunAfterTransition: (cb: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(cb, [])
  },
}))

type User = Record<string, unknown> | null
let mockUser: User = null
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: { userInfo: User }) => unknown) =>
    sel({ userInfo: mockUser }),
}))

const fullUser = {
  slug: 'u1',
  firstName: 'An',
  lastName: 'Nguyễn Văn',
  dob: '14/08/1996',
  address: '12 Lê Lợi',
  phonenumber: '0901234567',
  email: 'an@gmail.com',
  isVerifiedPhonenumber: true,
  isVerifiedEmail: false,
  branch: { slug: 'b1', name: 'Trend Lê Lợi', address: '12 Lê Lợi, Q.1' },
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  mockFocused = true
  mockParams = {}
  mockUser = { ...fullUser }
})

it('hiện các dòng hồ sơ + liên hệ + chi nhánh, không có nút Đăng xuất', () => {
  render(<GeneralInfo />)
  expect(screen.getByText('Thông tin cá nhân')).toBeTruthy()
  expect(screen.getAllByText('Nguyễn Văn An').length).toBeGreaterThan(0)
  expect(screen.getByText('14/08/1996')).toBeTruthy()
  expect(screen.getByText('12 Lê Lợi')).toBeTruthy()
  expect(screen.getByText('0901234567')).toBeTruthy()
  expect(screen.getByText('an@gmail.com')).toBeTruthy()
  expect(screen.getByText('Trend Lê Lợi')).toBeTruthy()
  expect(screen.queryByText('Đăng xuất')).toBeNull()
})

it('trường trống hiện "Thêm" và dòng nhắc ngày sinh', () => {
  mockUser = { ...fullUser, dob: '', address: '', email: '' }
  render(<GeneralInfo />)
  expect(screen.getAllByText('Thêm').length).toBe(3)
  expect(screen.getByText('Thêm ngày sinh để nhận quà sinh nhật')).toBeTruthy()
})

it('SĐT đã xác thực: không bấm được; email chưa xác thực: mở màn xác thực', () => {
  render(<GeneralInfo />)
  expect(screen.queryByTestId('info-phone-chevron')).toBeNull()
  fireEvent.press(screen.getByTestId('info-email'))
  expect(mockPush).toHaveBeenCalledWith('/profile/verify-email')
})

it('SĐT chưa xác thực: mở màn xác thực SĐT', () => {
  mockUser = { ...fullUser, isVerifiedPhonenumber: false }
  render(<GeneralInfo />)
  fireEvent.press(screen.getByTestId('info-phone'))
  expect(mockPush).toHaveBeenCalledWith('/profile/verify-phone-number')
})

it('chạm "Họ và tên" mở sheet; lưu gọi save với payload tên', async () => {
  mockSave.mockResolvedValue(true)
  render(<GeneralInfo />)
  expect(screen.queryByText('[NAME SHEET]')).toBeNull()
  fireEvent.press(screen.getByTestId('info-name'))
  expect(screen.getByText('[NAME SHEET]')).toBeTruthy()
  await act(async () => {
    const onSave = mockNameProps.mock.calls.at(-1)?.[0] as (
      p: unknown,
    ) => unknown
    await onSave({ lastName: null, firstName: 'Bình' })
  })
  expect(mockSave).toHaveBeenCalledWith({ lastName: null, firstName: 'Bình' })
})

it('chạm "Địa chỉ" mở sheet địa chỉ', () => {
  render(<GeneralInfo />)
  fireEvent.press(screen.getByTestId('info-address'))
  expect(screen.getByText('[ADDRESS SHEET]')).toBeTruthy()
})

it('chạm "Ngày sinh" mở bánh xe; chọn → save({ dob: "DD/MM/YYYY" })', async () => {
  mockSave.mockResolvedValue(true)
  render(<GeneralInfo />)
  fireEvent.press(screen.getByTestId('info-dob'))
  expect(mockWheelOpen).toHaveBeenCalled()
  let ok: unknown
  await act(async () => {
    const select = mockWheelProps.mock.calls.at(-1)?.[0] as (
      d: string,
    ) => unknown
    ok = await select('1997-09-02')
  })
  expect(mockSave).toHaveBeenCalledWith({ dob: '02/09/1997' })
  expect(ok).toBe(true)
})

it('nút máy ảnh mở sheet đổi ảnh', () => {
  render(<GeneralInfo />)
  fireEvent.press(screen.getByLabelText('Đổi ảnh đại diện'))
  expect(mockAvatarOpen).toHaveBeenCalled()
})

it('edit=dob: tự mở bánh xe', () => {
  mockParams = { edit: 'dob' }
  render(<GeneralInfo />)
  expect(mockWheelOpen).toHaveBeenCalled()
})

it('userInfo về null (hết phiên): back một lần, không crash', () => {
  const { rerender } = render(<GeneralInfo />)
  mockUser = null
  rerender(<GeneralInfo />)
  rerender(<GeneralInfo />)
  expect(mockBack).toHaveBeenCalledTimes(1)
})

it('không mã hex / fontWeight trong file', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/profile/general-info.tsx'),
    'utf-8',
  )
  expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
  expect(src).not.toMatch(/fontWeight/)
})

// Góp ý trên máy: header như tab Tài khoản — lớp chuyển màu + nút kính, KHÔNG
// BlurView (blur làm nhoè avatar); nội dung bắt đầu dưới vùng chuyển màu
// (FloatingHeader cao STATIC_TOP_INSET + 78)
it('header chuyển màu như tab Tài khoản, avatar nằm dưới vùng header', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/profile/general-info.tsx'),
    'utf-8',
  )
  expect(src).toMatch(/<FloatingHeader[^>]*disableBlur/)
  expect(src).not.toMatch(/SolidHeader/)
  expect(src).toMatch(/paddingTop: STATIC_TOP_INSET \+ 80/)
})
