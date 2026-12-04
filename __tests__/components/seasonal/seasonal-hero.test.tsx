// Khối đầu trang lễ hội: chọn cảnh + hiệu ứng theo chủ đề, tôn trọng quyền
// chạy hiệu ứng, pháo hoa một lần mỗi ngày, lớp hiệu ứng không chặn chạm.
let mockAllowed = true
let mockShouldPlay = true
let mockActive = true
const mockMarkPlayed = jest.fn()
const mockPush = jest.fn()
let mockUnread = 0

jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)

jest.mock('@/hooks/use-effect-active', () => ({
  useEffectActive: () => mockActive,
}))

jest.mock('@/hooks/use-seasonal-effects-allowed', () => ({
  useSeasonalEffectsAllowed: () => mockAllowed,
}))

jest.mock('@/hooks/use-fireworks-once-per-day', () => ({
  useFireworksOncePerDay: () => ({
    shouldPlay: mockShouldPlay,
    markPlayed: mockMarkPlayed,
  }),
}))

jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: (...args: unknown[]) => mockPush(...args) },
}))

jest.mock('@/stores/notification.store', () => ({
  useNotificationStore: (sel: (s: { unreadCount: number }) => unknown) =>
    sel({ unreadCount: mockUnread }),
}))

import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, processColor } from 'react-native'

import { Images } from '@/assets/images'
import { SeasonalHero } from '@/components/seasonal/seasonal-hero'
import {
  SEASONAL_SCENE_COLORS,
  SEASONAL_THEMES,
  type SeasonalTheme,
} from '@/constants/seasonal-theme.constant'

const noel = SEASONAL_THEMES.find((t) => t.id === 'noel') as SeasonalTheme
const tet = SEASONAL_THEMES.find((t) => t.id === 'tet') as SeasonalTheme

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe('SeasonalHero', () => {
  beforeEach(() => {
    mockAllowed = true
    mockShouldPlay = true
    mockActive = true
    mockMarkPlayed.mockReset()
    // như hook thật: sau khi đánh dấu thì hôm nay không phát nữa
    mockMarkPlayed.mockImplementation(() => {
      mockShouldPlay = false
    })
    mockPush.mockClear()
    mockUnread = 0
  })

  it('Noel + được phép: có tuyết, không có pháo hoa', () => {
    render(<SeasonalHero theme={noel} />)
    expect(screen.getByTestId('seasonal-hero')).toBeTruthy()
    expect(screen.getByTestId('snow-effect')).toBeTruthy()
    expect(screen.queryByTestId('fireworks-effect')).toBeNull()
  })

  it('Noel + không được phép: không có lớp hiệu ứng nào', () => {
    mockAllowed = false
    render(<SeasonalHero theme={noel} />)
    expect(screen.queryByTestId('snow-effect')).toBeNull()
    expect(screen.queryByTestId('fireworks-effect')).toBeNull()
  })

  it('Tết + được phép + shouldPlay: có pháo hoa và đánh dấu đã phát', () => {
    render(<SeasonalHero theme={tet} />)
    expect(screen.getByTestId('fireworks-effect')).toBeTruthy()
    expect(screen.queryByTestId('snow-effect')).toBeNull()
    expect(mockMarkPlayed).toHaveBeenCalledTimes(1)
  })

  it('pháo hoa tự gỡ sau khi kết thúc (~3 giây)', () => {
    jest.useFakeTimers()
    try {
      render(<SeasonalHero theme={tet} />)
      expect(screen.getByTestId('fireworks-effect')).toBeTruthy()
      act(() => {
        jest.advanceTimersByTime(3000)
      })
      expect(screen.queryByTestId('fireworks-effect')).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })

  it('chưa active lúc mount: không markPlayed; active xong mới bắt đầu', () => {
    mockActive = false
    const { rerender } = render(<SeasonalHero theme={tet} />)
    expect(screen.queryByTestId('fireworks-effect')).toBeNull()
    expect(mockMarkPlayed).not.toHaveBeenCalled()
    mockActive = true
    rerender(<SeasonalHero theme={{ ...tet }} />)
    expect(screen.getByTestId('fireworks-effect')).toBeTruthy()
    expect(mockMarkPlayed).toHaveBeenCalledTimes(1)
  })

  it('sang ngày mới rồi focus lại: phát lại', () => {
    jest.useFakeTimers()
    try {
      const { rerender } = render(<SeasonalHero theme={tet} />)
      act(() => {
        jest.advanceTimersByTime(3000)
      })
      expect(screen.queryByTestId('fireworks-effect')).toBeNull()
      expect(mockMarkPlayed).toHaveBeenCalledTimes(1)
      mockActive = false
      rerender(<SeasonalHero theme={{ ...tet }} />)
      mockShouldPlay = true // ngày VN kế tiếp
      mockActive = true
      rerender(<SeasonalHero theme={{ ...tet }} />)
      expect(screen.getByTestId('fireworks-effect')).toBeTruthy()
      expect(mockMarkPlayed).toHaveBeenCalledTimes(2)
    } finally {
      jest.useRealTimers()
    }
  })

  it('Tết + shouldPlay false: không có pháo hoa, không đánh dấu', () => {
    mockShouldPlay = false
    render(<SeasonalHero theme={tet} />)
    expect(screen.queryByTestId('fireworks-effect')).toBeNull()
    expect(mockMarkPlayed).not.toHaveBeenCalled()
  })

  it('Tết + không được phép: không pháo hoa và không đánh dấu đã phát', () => {
    mockAllowed = false
    render(<SeasonalHero theme={tet} />)
    expect(screen.queryByTestId('fireworks-effect')).toBeNull()
    expect(mockMarkPlayed).not.toHaveBeenCalled()
  })

  it('lớp hiệu ứng có pointerEvents="none"', () => {
    render(<SeasonalHero theme={noel} />)
    expect(screen.getByTestId('snow-effect').props.pointerEvents).toBe('none')
    screen.unmount()
    render(<SeasonalHero theme={tet} />)
    expect(screen.getByTestId('fireworks-effect').props.pointerEvents).toBe(
      'none',
    )
  })

  it('bấm chuông trong hero vẫn điều hướng tới /notification', () => {
    const { UNSAFE_root } = render(<SeasonalHero theme={noel} />)
    const [bell] = UNSAFE_root.findAll(
      (n: { props: { onPress?: unknown } }) =>
        typeof n.props.onPress === 'function',
    )
    fireEvent.press(bell)
    expect(mockPush).toHaveBeenCalledWith('/notification')
  })

  it('badge chuông trong hero có viền trắng để nổi trên nền trời Noel', () => {
    mockUnread = 3
    render(<SeasonalHero theme={noel} />)
    const badge = StyleSheet.flatten(
      screen.getByTestId('notification-badge').props.style,
    ) as { borderColor?: string; borderWidth?: number }
    expect(badge.borderColor).toBe(SEASONAL_SCENE_COLORS.shared.white)
    expect(badge.borderWidth).toBeGreaterThan(0)
  })

  // Góp ý trên máy: logo góc trên trái là chữ "TREND" tự viết, thiếu chữ
  // "Coffee" so với logo thật — dùng ảnh logo bản trắng (nền cảnh tối).
  it('logo góc trên trái là ảnh logo thương hiệu bản trắng, không chữ tự viết', () => {
    render(<SeasonalHero theme={noel} />)
    expect(screen.queryByText('TREND')).toBeNull()
    const logo = screen.getByTestId('seasonal-hero-logo')
    // expo-image chuẩn hoá source thành mảng
    expect([logo.props.source].flat()).toContainEqual(Images.Brand.LogoWhite)
  })

  // Góp ý trên máy: chữ TREND cam trên nền đỏ, pháo hoa nổ sau lưng thì không
  // đọc được — trên cảnh lễ tô trắng cả logo.
  it('logo trên cảnh lễ tô trắng toàn bộ', () => {
    render(<SeasonalHero theme={tet} />)
    // expo-image đổi màu sang dạng số của native
    expect(screen.getByTestId('seasonal-hero-logo').props.tintColor).toBe(
      processColor(SEASONAL_SCENE_COLORS.shared.white),
    )
  })
})
