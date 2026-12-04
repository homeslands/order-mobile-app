// Luồng xác minh email (góp ý trên máy: đồng bộ UI, tìm logic sai):
// - Header nền đặc như Lịch sử đơn / Thông tin cá nhân.
// - Bước nhập mã hiện email đã gửi mã tới (app tự nhớ — BE không trả).
// - BE báo đã có mã (119017): "gửi lại" của BE gửi tới email CŨ — không được
//   âm thầm gửi lại rồi để khách chờ mã ở email mới.
// - Còn mã cho đúng email đang nhập → vào bước nhập mã, không gửi lại.
// - Xác minh xong: thông tin cá nhân hiện "Đã xác minh" ngay, rồi quay lại.
import { act, fireEvent, render, screen } from '@testing-library/react-native'

import i18n from '@/i18n'

import VerifyEmailScreen from '@/app/profile/verify-email'

jest.mock('cart-price-calc', () => ({}))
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
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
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
jest.mock('@/components/form', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { TextInput } = require('react-native')
  const { createElement: h } = require('react')
  const { Controller } = require('react-hook-form')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    FormInput: ({ control, name }: { control: unknown; name: string }) =>
      h(Controller, {
        control,
        name,
        render: ({
          field,
        }: {
          field: { value: string; onChange: (v: string) => void }
        }) =>
          h(TextInput, {
            testID: 'email-input',
            value: field.value,
            onChangeText: field.onChange,
          }),
      }),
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
const mockVerify = jest.fn()
const mockResend = jest.fn()
const mockConfirm = jest.fn()
jest.mock('@/hooks', () => ({
  useAnimatedCountdown: () => ({ value: 100 }),
  // Lần gọi cho mốc gửi lại (RESEND_AT) trả mockResendSecs; mốc hết hạn mã
  // trả 100s
  useCountdown: ({ expiresAt }: { expiresAt: string }) =>
    expiresAt === new Date(0).toISOString() ? mockResendSecs.value : 100,
  useResendCooldown: () => ({
    resendAvailableAt: new Date(0).toISOString(),
    restartResendCooldown: jest.fn(),
  }),
  useScreenTransition: () => ({ isTransitionComplete: true }),
  useProfile: () => ({ refetch: () => Promise.resolve({ data: null }) }),
  useVerifyEmail: () => ({ mutate: mockVerify, isPending: false }),
  useResendEmailVerification: () => ({ mutate: mockResend, isPending: false }),
  useConfirmEmailVerification: () => ({
    mutate: mockConfirm,
    isPending: false,
  }),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useZodForm: require('@/hooks/use-zod-form').useZodForm,
}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))

type Status = { expiresAt: string; email?: string } | null
jest.mock('@/stores', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { create } = require('zustand')
  /* eslint-enable @typescript-eslint/no-require-imports */
  const useUserStore = create((set: (p: object) => void) => ({
    userInfo: {
      slug: 'u1',
      email: 'old@gmail.com',
      isVerifiedEmail: false,
    },
    emailVerificationStatus: null as Status,
    setEmailVerificationStatus: (s: Status) =>
      set({ emailVerificationStatus: s }),
    setUserInfo: (u: object) => set({ userInfo: u }),
  }))
  const useAuthStore = create(() => ({ token: 'tok' }))
  return { useUserStore, useAuthStore }
})
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { useUserStore } = require('@/stores')

const inFuture = () => new Date(Date.now() + 5 * 60_000).toISOString()

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  jest.clearAllMocks()
  mockResendSecs.value = 45
  useUserStore.setState({
    userInfo: { slug: 'u1', email: 'old@gmail.com', isVerifiedEmail: false },
    emailVerificationStatus: null,
  })
})

const typeEmail = (v: string) =>
  fireEvent.changeText(screen.getByTestId('email-input'), v)
const send = async () => {
  await act(async () => {
    fireEvent.press(screen.getByText('Gửi mã xác minh'))
  })
}

it('header nền đặc với tiêu đề bước', () => {
  render(<VerifyEmailScreen />)
  expect(screen.getByText('Xác minh email')).toBeTruthy()
})

it('gửi mã: nhớ email đã gửi tới và hiện ở bước nhập mã', async () => {
  mockVerify.mockImplementation(
    (_d: unknown, o: { onSuccess: (r: unknown) => void }) =>
      o.onSuccess({ result: { expiresAt: inFuture() } }),
  )
  render(<VerifyEmailScreen />)
  typeEmail('new@gmail.com')
  await send()
  expect(mockVerify).toHaveBeenCalledWith(
    { email: 'new@gmail.com', accessToken: 'tok' },
    expect.anything(),
  )
  expect(useUserStore.getState().emailVerificationStatus.email).toBe(
    'new@gmail.com',
  )
  expect(screen.getByText('new@gmail.com')).toBeTruthy()
})

it('119017 + nhớ email cũ: KHÔNG gửi lại, báo dùng mã đã gửi tới email cũ', async () => {
  useUserStore.setState({
    emailVerificationStatus: { expiresAt: inFuture(), email: 'a@gmail.com' },
  })
  mockVerify.mockImplementation(
    (_d: unknown, o: { onError: (e: unknown) => void }) =>
      o.onError({ response: { data: { statusCode: 119017 } } }),
  )
  render(<VerifyEmailScreen />)
  // đang ở bước nhập mã (mã còn hạn) → quay lại nhập email khác
  fireEvent.press(screen.getByText('Đổi'))
  typeEmail('b@gmail.com')
  await send()
  expect(mockResend).not.toHaveBeenCalled()
  expect(mockToast).toHaveBeenCalledWith(
    expect.stringContaining('a@gmail.com'),
    'warning',
  )
  expect(screen.getByText('a@gmail.com')).toBeTruthy()
})

it('119017 + không nhớ email: gửi lại và nói rõ là gửi tới email lần trước', async () => {
  mockVerify.mockImplementation(
    (_d: unknown, o: { onError: (e: unknown) => void }) =>
      o.onError({ response: { data: { statusCode: 119017 } } }),
  )
  mockResend.mockImplementation(
    (_d: unknown, o: { onSuccess: (r: unknown) => void }) =>
      o.onSuccess({ result: { expiresAt: inFuture() } }),
  )
  render(<VerifyEmailScreen />)
  typeEmail('b@gmail.com')
  await send()
  expect(mockResend).toHaveBeenCalled()
  expect(
    screen.getByText('Mã đã được gửi lại tới email bạn nhập lần trước'),
  ).toBeTruthy()
})

it('còn mã cho đúng email đang nhập: vào bước nhập mã, không gửi lại', async () => {
  useUserStore.setState({
    emailVerificationStatus: { expiresAt: inFuture(), email: 'a@gmail.com' },
  })
  render(<VerifyEmailScreen />)
  fireEvent.press(screen.getByText('Đổi'))
  typeEmail('A@gmail.com')
  await send()
  expect(mockVerify).not.toHaveBeenCalled()
  expect(screen.getByText('a@gmail.com')).toBeTruthy()
})

it('"Đổi" email giữ mã đang chờ (không xoá trạng thái)', () => {
  useUserStore.setState({
    emailVerificationStatus: { expiresAt: inFuture(), email: 'a@gmail.com' },
  })
  render(<VerifyEmailScreen />)
  fireEvent.press(screen.getByText('Đổi'))
  expect(useUserStore.getState().emailVerificationStatus?.email).toBe(
    'a@gmail.com',
  )
})

it('xác minh xong: hiện "Đã xác minh" ngay (email mới), rồi quay lại', async () => {
  useUserStore.setState({
    emailVerificationStatus: { expiresAt: inFuture(), email: 'new@gmail.com' },
  })
  mockConfirm.mockImplementation((_c: unknown, o: { onSuccess: () => void }) =>
    o.onSuccess(),
  )
  render(<VerifyEmailScreen />)
  fireEvent.changeText(screen.getByTestId('otp'), 'abc123')
  await act(async () => {
    fireEvent.press(screen.getByText('Xác minh'))
  })
  expect(mockConfirm).toHaveBeenCalledWith('ABC123', expect.anything())
  expect(useUserStore.getState().userInfo).toEqual(
    expect.objectContaining({ email: 'new@gmail.com', isVerifiedEmail: true }),
  )
  expect(mockBack).toHaveBeenCalled()
  expect(useUserStore.getState().emailVerificationStatus).toBeNull()
})

it('header chuyển màu như tab Tài khoản (không blur), nội dung dưới header', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path')
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/profile/verify-email.tsx'),
    'utf-8',
  )
  expect(src).toMatch(/<FloatingHeader[^>]*disableBlur/)
  expect(src).not.toMatch(/SolidHeader/)
})

describe('giao diện mới', () => {
  it('bước email: tiêu đề lớn + ghi chú hạn mã / hộp thư rác', () => {
    render(<VerifyEmailScreen />)
    expect(screen.getByText('Xác minh email của bạn')).toBeTruthy()
    expect(
      screen.getByText(
        'Mã có hiệu lực 10 phút. Kiểm tra cả hộp thư rác nếu không thấy.',
      ),
    ).toBeTruthy()
  })

  it('bước mã: "Kiểm tra email", email nhận mã + "Đổi"', () => {
    useUserStore.setState({
      emailVerificationStatus: { expiresAt: inFuture(), email: 'a@gmail.com' },
    })
    render(<VerifyEmailScreen />)
    expect(screen.getByText('Kiểm tra email')).toBeTruthy()
    expect(screen.getByText('a@gmail.com')).toBeTruthy()
    expect(screen.getByText('Đổi')).toBeTruthy()
    expect(screen.queryByText('Nhập lại email')).toBeNull()
  })

  it('gửi lại: đang chờ thì dòng chữ đếm giây, không bấm được', () => {
    useUserStore.setState({
      emailVerificationStatus: { expiresAt: inFuture(), email: 'a@gmail.com' },
    })
    render(<VerifyEmailScreen />)
    expect(screen.getByText('Không nhận được mã?')).toBeTruthy()
    expect(screen.getByText('Gửi lại sau 45s')).toBeTruthy()
    expect(screen.queryByText('Gửi lại mã')).toBeNull()
  })

  it('gửi lại: hết thời gian chờ thì link "Gửi lại mã"', async () => {
    mockResendSecs.value = 0
    useUserStore.setState({
      emailVerificationStatus: { expiresAt: inFuture(), email: 'a@gmail.com' },
    })
    render(<VerifyEmailScreen />)
    await act(async () => {
      fireEvent.press(screen.getByText('Gửi lại mã'))
    })
    expect(mockResend).toHaveBeenCalled()
  })

  it('nút chân màn cao 48, bo tròn như các chân màn khác', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs')
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as typeof import('path')
    const src = fs.readFileSync(
      path.resolve(__dirname, '../../app/profile/verify-email.tsx'),
      'utf-8',
    )
    expect(src).toMatch(/className="h-12 rounded-full"/)
    expect(src).not.toMatch(/rounded-xl|rounded-lg/)
  })
})
