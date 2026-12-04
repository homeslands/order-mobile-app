// Xác minh số điện thoại — đồng bộ màn xác minh email và sửa lỗi logic:
// - Xác minh xong: Thông tin cá nhân hiện "Đã xác minh" ngay (trước chỉ
//   invalidate query ['profile'] đang tắt → store không đổi tới lần đăng nhập
//   sau).
// - Gửi lại mã lỗi: báo lỗi (trước im lặng).
// - Hướng dẫn đúng loại mã: 6 ký tự chữ + số (BE getRandomString), không phải
//   "6 chữ số".
// - Quay lại từ bước nhập mã giữ mã đang chờ; gửi lại khi mã còn hạn thì vào
//   thẳng bước nhập mã, không gửi thêm SMS.
import * as fs from 'fs'
import * as path from 'path'

import { act, fireEvent, render, screen } from '@testing-library/react-native'

import i18n from '@/i18n'

import VerifyPhoneScreen from '@/app/profile/verify-phone-number'

jest.mock('cart-price-calc', () => ({}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@/components/ui', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { TouchableOpacity, View } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    Button: ({
      onPress,
      disabled,
      children,
    }: {
      onPress: () => void
      disabled?: boolean
      children: unknown
    }) =>
      h(
        TouchableOpacity,
        { onPress, disabled, accessibilityState: { disabled } },
        children,
      ),
    Skeleton: () => h(View),
  }
})
jest.mock('@/components/navigation/floating-header', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text, TouchableOpacity } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    FloatingHeader: ({
      title,
      onBack,
    }: {
      title: string
      onBack: () => void
    }) =>
      h(TouchableOpacity, { testID: 'header-back', onPress: onBack }, [
        h(Text, { key: 't' }, title),
      ]),
  }
})
jest.mock('@/components/auth', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { TextInput } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    OTPInput: ({
      value,
      onChange,
    }: {
      value: string
      onChange: (v: string) => void
    }) => h(TextInput, { testID: 'otp', value, onChangeText: onChange }),
    AnimatedCountdownText: () => null,
  }
})
const mockBack = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { back: () => mockBack() },
  scheduleTransitionTask: (fn: () => void) => fn(),
}))
const mockToast = jest.fn()
jest.mock('@/utils', () => ({
  showToast: (...a: unknown[]) => mockToast(...a),
  showErrorToast: jest.fn(),
}))
const mockResendSecs = { value: 45 }
const mockSend = jest.fn()
const mockResend = jest.fn()
const mockConfirm = jest.fn()
jest.mock('@/hooks', () => ({
  useAnimatedCountdown: () => ({ value: 100 }),
  useCountdown: ({ expiresAt }: { expiresAt: string }) =>
    expiresAt === new Date(0).toISOString() ? mockResendSecs.value : 100,
  useResendCooldown: () => ({
    resendAvailableAt: new Date(0).toISOString(),
    restartResendCooldown: jest.fn(),
  }),
  useScreenTransition: () => ({ isTransitionComplete: true }),
  useVerifyPhoneNumber: () => ({ mutate: mockSend, isPending: false }),
  useResendPhoneNumberVerification: () => ({
    mutate: mockResend,
    isPending: false,
  }),
  useConfirmPhoneNumberVerification: () => ({
    mutate: mockConfirm,
    isPending: false,
  }),
}))

type Status = { expiresAt: string } | null
jest.mock('@/stores', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { create } = require('zustand')
  /* eslint-enable @typescript-eslint/no-require-imports */
  const useUserStore = create((set: (p: object) => void) => ({
    userInfo: {
      slug: 'u1',
      phonenumber: '0389415925',
      isVerifiedPhonenumber: false,
    },
    phoneNumberVerificationStatus: null as Status,
    setPhoneNumberVerificationStatus: (s: Status) =>
      set({ phoneNumberVerificationStatus: s }),
    setUserInfo: (u: object) => set({ userInfo: u }),
  }))
  return { useUserStore }
})
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { useUserStore } = require('@/stores')

const inFuture = () => new Date(Date.now() + 5 * 60_000).toISOString()
const pending = () =>
  useUserStore.setState({
    phoneNumberVerificationStatus: { expiresAt: inFuture() },
  })

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  mockResendSecs.value = 45
  useUserStore.setState({
    userInfo: {
      slug: 'u1',
      phonenumber: '0389415925',
      isVerifiedPhonenumber: false,
    },
    phoneNumberVerificationStatus: null,
  })
})

const read = () =>
  fs.readFileSync(
    path.resolve(__dirname, '../../app/profile/verify-phone-number.tsx'),
    'utf-8',
  )

it('bước gửi: tiêu đề lớn, số điện thoại nhận mã', () => {
  render(<VerifyPhoneScreen />)
  expect(screen.getAllByText('Xác minh số điện thoại').length).toBeGreaterThan(
    0,
  )
  expect(screen.getByText('0389415925')).toBeTruthy()
})

it('xác minh xong: "Đã xác minh" ngay, rồi quay lại', async () => {
  pending()
  mockConfirm.mockImplementation((_c: unknown, o: { onSuccess: () => void }) =>
    o.onSuccess(),
  )
  render(<VerifyPhoneScreen />)
  fireEvent.changeText(screen.getByTestId('otp'), 'AB12CD')
  await act(async () => {
    fireEvent.press(screen.getByText('Xác minh'))
  })
  expect(useUserStore.getState().userInfo.isVerifiedPhonenumber).toBe(true)
  expect(mockBack).toHaveBeenCalled()
  expect(useUserStore.getState().phoneNumberVerificationStatus).toBeNull()
})

it('gửi lại mã lỗi: báo lỗi, không im lặng', async () => {
  mockResendSecs.value = 0
  pending()
  mockResend.mockImplementation(
    (_d: unknown, o: { onError: (e: unknown) => void }) => o.onError({}),
  )
  render(<VerifyPhoneScreen />)
  await act(async () => {
    fireEvent.press(screen.getByText('Gửi lại mã'))
  })
  expect(mockToast).toHaveBeenCalledWith(expect.any(String), 'error')
})

it('bước nhập mã: hướng dẫn 6 ký tự (chữ + số), gửi lại dạng dòng chữ', () => {
  pending()
  render(<VerifyPhoneScreen />)
  expect(screen.queryByText(/6 chữ số/)).toBeNull()
  expect(screen.getByText(/6 ký tự/)).toBeTruthy()
  expect(screen.getByText('Không nhận được mã?')).toBeTruthy()
  expect(screen.getByText('Gửi lại sau 45s')).toBeTruthy()
})

it('quay lại giữ mã đang chờ; gửi lại khi còn hạn → vào thẳng nhập mã', async () => {
  pending()
  render(<VerifyPhoneScreen />)
  fireEvent.press(screen.getByTestId('header-back'))
  expect(useUserStore.getState().phoneNumberVerificationStatus).not.toBeNull()
  await act(async () => {
    fireEvent.press(screen.getByText('Gửi mã xác minh'))
  })
  expect(mockSend).not.toHaveBeenCalled()
  expect(screen.getByTestId('otp')).toBeTruthy()
})

it('giao diện: header chuyển màu không blur, nút chân màn 48 bo tròn', () => {
  const src = read()
  expect(src).toMatch(/<FloatingHeader[^>]*disableBlur/)
  expect(src).toMatch(/className="h-12 rounded-full"/)
  expect(src).not.toMatch(/fontWeight/)
  expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
})
