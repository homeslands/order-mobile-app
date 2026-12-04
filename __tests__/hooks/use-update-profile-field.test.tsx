// Lưu một trường hồ sơ (spec profile-info-merge 4.2): chỉ gửi trường được
// truyền, cập nhật userInfo từ response, tách lỗi mạng / lỗi server, chặn
// gọi chồng khi đang lưu.
import { act, renderHook } from '@testing-library/react-native'

import { useUpdateProfileField } from '@/hooks/use-update-profile-field'

const mockUpdate = jest.fn()
jest.mock('@/api/profile', () => ({
  updateProfile: (p: unknown) => mockUpdate(p),
}))
const mockSetUserInfo = jest.fn()
const mockCurrent: { userInfo: Record<string, unknown> | null } = {
  userInfo: null,
}
jest.mock('@/stores', () => ({
  useUserStore: Object.assign(
    (sel: (s: unknown) => unknown) => sel({ setUserInfo: mockSetUserInfo }),
    { getState: () => mockCurrent },
  ),
}))
const mockToast = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (...a: unknown[]) => mockToast(...a),
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockCurrent.userInfo = null
})

it('gửi đúng payload, cập nhật userInfo, toast thành công, trả true', async () => {
  const user = { slug: 'u1', dob: '14/08/1996' }
  mockUpdate.mockResolvedValue({ result: user })
  const { result } = renderHook(() => useUpdateProfileField())
  let ok = false
  await act(async () => {
    ok = await result.current.save({ dob: '14/08/1996' })
  })
  expect(ok).toBe(true)
  expect(mockUpdate).toHaveBeenCalledWith({ dob: '14/08/1996' })
  expect(mockSetUserInfo).toHaveBeenCalledWith(
    expect.objectContaining({ dob: '14/08/1996' }),
  )
  expect(mockToast).toHaveBeenCalledWith('toast.updateProfileSuccess')
})

it('mất mạng: toast lỗi mạng, không đổi userInfo, trả false', async () => {
  mockUpdate.mockRejectedValue({ isAxiosError: true })
  const { result } = renderHook(() => useUpdateProfileField())
  let ok = true
  await act(async () => {
    ok = await result.current.save({ firstName: 'An' })
  })
  expect(ok).toBe(false)
  expect(mockSetUserInfo).not.toHaveBeenCalled()
  expect(mockToast).toHaveBeenCalledWith('toast.updateProfileNetwork', 'error')
})

it('lỗi server: toast chung, trả false', async () => {
  mockUpdate.mockRejectedValue({
    isAxiosError: true,
    response: { status: 400 },
  })
  const { result } = renderHook(() => useUpdateProfileField())
  let ok = true
  await act(async () => {
    ok = await result.current.save({ address: null })
  })
  expect(ok).toBe(false)
  expect(mockToast).toHaveBeenCalledWith('toast.updateProfileFailed', 'error')
})

it('đang lưu thì lần gọi thứ hai trả false, không gọi API lần nữa', async () => {
  let resolve: (v: unknown) => void = () => {}
  mockUpdate.mockReturnValue(new Promise((r) => (resolve = r)))
  const { result } = renderHook(() => useUpdateProfileField())
  let first: Promise<boolean> = Promise.resolve(false)
  let second = true
  await act(async () => {
    first = result.current.save({ firstName: 'An' })
    second = await result.current.save({ firstName: 'Bình' })
  })
  expect(second).toBe(false)
  expect(mockUpdate).toHaveBeenCalledTimes(1)
  expect(result.current.saving).toBe(true)
  await act(async () => {
    resolve({ result: { slug: 'u1' } })
    await first
  })
  expect(result.current.saving).toBe(false)
})

// BE updateProfile nạp user KHÔNG kèm quan hệ (branch, role…) — ghi đè cả
// object làm mất chi nhánh / vai trò cho tới lần getProfile sau
it('chỉ gộp các trường vừa gửi, giữ chi nhánh / vai trò hiện có', async () => {
  mockCurrent.userInfo = {
    slug: 'u1',
    firstName: 'An',
    lastName: 'Nguyễn',
    branch: { slug: 'b1', name: 'Trend Lê Lợi' },
    role: { name: 'customer' },
  }
  mockUpdate.mockResolvedValue({
    result: { slug: 'u1', firstName: 'Bình', lastName: 'Nguyễn' },
  })
  const { result } = renderHook(() => useUpdateProfileField())
  await act(async () => {
    await result.current.save({ firstName: 'Bình' })
  })
  expect(mockSetUserInfo).toHaveBeenCalledWith({
    slug: 'u1',
    firstName: 'Bình',
    lastName: 'Nguyễn',
    branch: { slug: 'b1', name: 'Trend Lê Lợi' },
    role: { name: 'customer' },
  })
})
