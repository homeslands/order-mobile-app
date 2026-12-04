// Ảnh đại diện dùng chung (spec profile-info-merge 4.3): tab Tài khoản và
// màn Thông tin cá nhân cùng một luồng; Android cũng cắt vuông; ảnh > 5MB
// bị từ chối; tải xong cập nhật userInfo.
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { Platform } from 'react-native'

import { useAvatarPicker } from '@/hooks/use-avatar-picker'

const mockLibrary = jest.fn()
const mockCamera = jest.fn()
const mockPerm = jest.fn()
jest.mock('expo-image-picker', () => ({
  MediaTypeOptions: { Images: 'Images' },
  launchImageLibraryAsync: (o: unknown) => mockLibrary(o),
  launchCameraAsync: (o: unknown) => mockCamera(o),
  requestCameraPermissionsAsync: () => mockPerm(),
}))
// Chỉ mutateAsync: callback truyền vào mutate() bị TanStack bỏ khi màn đã
// unmount (rời Thông tin cá nhân lúc đang tải) — ảnh mới không vào store
const mockMutate = jest.fn()
jest.mock('@/hooks/use-auth', () => ({
  useUploadAvatar: () => ({
    mutate: jest.fn(),
    mutateAsync: (f: unknown) => mockMutate(f),
    isPending: false,
  }),
}))
const mockSetUserInfo = jest.fn()
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ setUserInfo: mockSetUserInfo }),
}))
const mockToast = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (...a: unknown[]) => mockToast(...a),
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

const asset = (fileSize = 1000) => ({
  canceled: false,
  assets: [{ uri: 'file://a.jpg', fileSize, mimeType: 'image/jpeg' }],
})

// FormData toàn cục trong jest là bản RN bị lớp vá "winter" của Expo đè —
// thỉnh thoảng `_parts` chưa có ("reading 'push'"), test chập chờn khi chạy
// cả suite. Dùng bản giả ổn định; trên máy thật vẫn là FormData của RN.
class MockFormData {
  parts: unknown[] = []
  append(key: string, value: unknown) {
    this.parts.push([key, value])
  }
}
const realFormData = global.FormData
beforeAll(() => {
  global.FormData = MockFormData as unknown as typeof FormData
})
afterAll(() => {
  global.FormData = realFormData
})

// Hộp thoại hệ thống chỉ mở khi sheet báo đã đóng (onClose ← onDismiss của
// sheet) — không hẹn giờ cố định
beforeEach(() => {
  jest.clearAllMocks()
  mockPerm.mockResolvedValue({ status: 'granted' })
  mockMutate.mockResolvedValue({ result: null })
})
const WAIT = { timeout: 3000 }

/** Chọn nguồn rồi sheet đóng xong (gorhom gọi onDismiss → onClose). */
const pick = async (
  r: { current: ReturnType<typeof useAvatarPicker> },
  src: 'onLibrary' | 'onCamera',
) => {
  await act(async () => {
    r.current.sheetProps[src]()
  })
  await act(async () => {
    r.current.sheetProps.onClose()
  })
}

it.each(['ios', 'android'])(
  '%s: thư viện / camera đều cắt vuông',
  async (os) => {
    const prev = Platform.OS
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
    mockLibrary.mockResolvedValue(asset())
    mockCamera.mockResolvedValue(asset())
    const { result } = renderHook(() => useAvatarPicker())
    await pick(result, 'onLibrary')
    await pick(result, 'onCamera')
    const want = expect.objectContaining({
      allowsEditing: true,
      aspect: [1, 1],
    })
    await waitFor(() => expect(mockLibrary).toHaveBeenCalledWith(want), WAIT)
    await waitFor(() => expect(mockCamera).toHaveBeenCalledWith(want), WAIT)
    Object.defineProperty(Platform, 'OS', { value: prev, configurable: true })
  },
)

it('mở / đóng sheet; chọn xong sheet đóng', async () => {
  mockLibrary.mockResolvedValue({ canceled: true })
  const { result } = renderHook(() => useAvatarPicker())
  act(() => result.current.open())
  expect(result.current.sheetProps.visible).toBe(true)
  await pick(result, 'onLibrary')
  expect(result.current.sheetProps.visible).toBe(false)
  // chờ hẹn giờ mở thư viện chạy xong — không để nổ sang test sau
  await waitFor(() => expect(mockLibrary).toHaveBeenCalled(), WAIT)
})

it('ảnh > 5MB: toast, không tải', async () => {
  mockLibrary.mockResolvedValue(asset(6 * 1024 * 1024))
  const { result } = renderHook(() => useAvatarPicker())
  await pick(result, 'onLibrary')
  await waitFor(
    () => expect(mockToast).toHaveBeenCalledWith('profile.avatarTooLarge'),
    WAIT,
  )
  expect(mockMutate).not.toHaveBeenCalled()
})

it('không cho quyền camera: toast, không mở camera', async () => {
  mockPerm.mockResolvedValue({ status: 'denied' })
  const { result } = renderHook(() => useAvatarPicker())
  await pick(result, 'onCamera')
  await waitFor(
    () =>
      expect(mockToast).toHaveBeenCalledWith(
        'profile.cameraPermissionRequired',
      ),
    WAIT,
  )
  expect(mockCamera).not.toHaveBeenCalled()
})

it('tải xong: setUserInfo(result), toast avatarUpdated', async () => {
  mockLibrary.mockResolvedValue(asset())
  mockMutate.mockResolvedValue({ result: { slug: 'u1', image: 'a.jpg' } })
  const { result } = renderHook(() => useAvatarPicker())
  await pick(result, 'onLibrary')
  await waitFor(
    () =>
      expect(mockSetUserInfo).toHaveBeenCalledWith({
        slug: 'u1',
        image: 'a.jpg',
      }),
    WAIT,
  )
  expect(mockToast).toHaveBeenCalledWith('profile.avatarUpdated')
})

it('vuốt đóng sheet không chọn gì: không mở hộp thoại', async () => {
  const { result } = renderHook(() => useAvatarPicker())
  act(() => result.current.open())
  await act(async () => {
    result.current.sheetProps.onClose()
  })
  expect(mockLibrary).not.toHaveBeenCalled()
  expect(mockCamera).not.toHaveBeenCalled()
})

it('chọn nguồn: chưa mở hộp thoại cho tới khi sheet đóng xong', async () => {
  mockLibrary.mockResolvedValue({ canceled: true })
  const { result } = renderHook(() => useAvatarPicker())
  await act(async () => {
    result.current.sheetProps.onLibrary()
  })
  expect(result.current.sheetProps.visible).toBe(false)
  // quá cả độ trễ cũ (350ms) mà sheet chưa báo đóng → vẫn chưa mở
  await act(() => new Promise((r) => setTimeout(r, 400)))
  expect(mockLibrary).not.toHaveBeenCalled()
  // sheet báo đóng → mở ngay
  await act(async () => {
    result.current.sheetProps.onClose()
  })
  expect(mockLibrary).toHaveBeenCalled()
})

it('tải lỗi: toast avatarUpdateFailed', async () => {
  mockLibrary.mockResolvedValue(asset())
  mockMutate.mockRejectedValue(new Error('x'))
  const { result } = renderHook(() => useAvatarPicker())
  await pick(result, 'onLibrary')
  await waitFor(
    () =>
      expect(mockToast).toHaveBeenCalledWith(
        'profile.avatarUpdateFailed',
        'error',
      ),
    WAIT,
  )
})
