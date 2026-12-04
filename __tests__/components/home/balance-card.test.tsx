// Thẻ số dư trên Home: hai thẻ (Xu to, Điểm nhỏ) khi đã đăng nhập, một thẻ mời
// đăng nhập khi chưa. "Đã đăng nhập" quyết bằng userInfo (cùng tín hiệu với Profile), không
// bằng isAuthenticated() — hàm đó trả false suốt lúc refresh token đang bay.
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { colors } from '@/constants'
import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import { BalanceCard } from '@/components/home/balance-card'
import { setActivePalette } from '@/lib/seasonal-theme/active-palette'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'
import { formatPoints } from '@/utils'

const mockUserState: { userInfo: { slug: string } | null } = { userInfo: null }
let mockAuthed = true
const mockPush = jest.fn()
const mockNavigate = jest.fn()

jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: typeof mockUserState) => unknown) =>
    sel(mockUserState),
  useAuthStore: Object.assign(
    (sel: (s: { isAuthenticated: () => boolean }) => unknown) =>
      sel({ isAuthenticated: () => mockAuthed }),
    { getState: () => ({ isAuthenticated: () => mockAuthed }) },
  ),
}))

const mockCoin = {
  balance: 390600,
  hasData: true,
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
}
const mockPoints = {
  totalPoints: 1240,
  hasData: true,
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
}
jest.mock('@/hooks', () => ({
  useCoinBalance: () => mockCoin,
  useLoyaltyPoints: () => mockPoints,
}))

// Giữ lại callback để test tự giả lập "focus lần đầu" và "quay lại màn".
const mockFocusCallbacks: (() => void)[] = []
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void) => {
    mockFocusCallbacks.push(cb)
  },
}))

jest.mock('@/lib/navigation', () => ({
  // Bọc qua arrow: factory bị hoist lên trên `const mockPush`, nên gán thẳng
  // sẽ chụp giá trị lúc chưa khởi tạo.
  navigateNative: {
    push: (...args: unknown[]) => mockPush(...args),
    navigate: (...args: unknown[]) => mockNavigate(...args),
  },
}))

jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }))

jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)

jest.mock('@/components/ui', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { View } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { Skeleton: () => h(View, { testID: 'skeleton' }) }
})

jest.mock('expo-linear-gradient', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { View } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    LinearGradient: ({
      children,
      testID,
      colors,
    }: {
      children?: unknown
      testID?: string
      colors?: string[]
    }) => h(View, { testID, gradientColors: colors }, children),
  }
})

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string) =>
      key.split('.').reduce<unknown>(
        (acc, k) =>
          acc && typeof acc === 'object'
            ? (acc as Record<string, unknown>)[k]
            : undefined,
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('@/i18n/vi/home.json').home,
      ) ?? key,
    i18n: { language: 'vi' },
  }),
}))

jest.mock('@/components/home/wallet-info-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    WalletInfoSheet: ({ visible }: { visible: boolean }) =>
      visible ? h(Text, null, '[INFO SHEET]') : null,
  }
})

const LOGIN_CTA = 'Đăng nhập để xem Xu và điểm tích luỹ'

beforeEach(() => {
  jest.clearAllMocks()
  mockUserState.userInfo = null
  mockAuthed = true
  mockCoin.balance = 390600
  mockCoin.hasData = true
  mockCoin.isLoading = false
  mockCoin.isError = false
  mockPoints.totalPoints = 1240
  mockPoints.hasData = true
  mockPoints.isLoading = false
  mockPoints.isError = false
  mockFocusCallbacks.length = 0
})

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở — nếu để
  // tới lúc teardown thì nó require muộn và nổ "import a file outside of the
  // scope of the test code". Cùng cách point-confirm.test.tsx đang làm.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

// Trang chủ gộp (spec home-wallet-merge): một thẻ ví hai cột Xu | Điểm, mỗi
// cột có dòng tỉ lệ và "Lịch sử ›"; một nút mắt ẩn cả hai số — trạng thái ẩn
// do Trang chủ giữ (che luôn giao dịch gần đây), thẻ chỉ nhận props.
const props = (over: object = {}) => ({
  hidden: false,
  onToggleHidden: jest.fn(),
  ...over,
})

describe('BalanceCard', () => {
  it('B1 đã đăng nhập: một thẻ hai cột, nhãn, số, đơn vị, tỉ lệ', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    expect(screen.getByTestId('home-wallet-coin')).toBeTruthy()
    expect(screen.getByTestId('home-wallet-points')).toBeTruthy()
    expect(screen.getByText('Xu của bạn')).toBeTruthy()
    expect(screen.getByText('Điểm tích luỹ')).toBeTruthy()
    expect(screen.getByText(formatPoints(390600))).toBeTruthy()
    expect(screen.getByText(formatPoints(1240))).toBeTruthy()
    // Chạm cả cột đã mở lịch sử, dưới có "Xem tất cả" — bỏ "Lịch sử ›" trùng
    expect(screen.queryByText('Lịch sử')).toBeNull()
  })

  // Góp ý trên máy: cột chật — tỉ lệ gom một dòng ở chân thẻ, cột rộng đệm hơn
  it('B14 chân thẻ là lối mở chú thích xu / điểm; cột đệm rộng', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    expect(screen.queryByText('[INFO SHEET]')).toBeNull()
    fireEvent.press(screen.getByTestId('home-wallet-info'))
    expect(screen.getByText('[INFO SHEET]')).toBeTruthy()
    expect(screen.getByText('Xu và điểm là gì?')).toBeTruthy()
    // Mở chú thích không kéo theo điều hướng của cột
    expect(mockPush).not.toHaveBeenCalled()
    const body = StyleSheet.flatten(
      screen.getByTestId('home-wallet-coin-body').props.style,
    )
    expect(body.paddingHorizontal).toBe(20)
    expect(body.paddingTop).toBe(20)
    expect(body.paddingBottom).toBe(16)
  })

  // Góp ý trên máy: cam đậm không hợp tông app — giữ màu thương hiệu
  it('B15 thẻ dùng tông màu app (primary)', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    expect(screen.getByTestId('home-wallet-card').props.gradientColors).toEqual(
      [colors.primary.light, colors.primary.dark],
    )
  })

  // Chủ đề lễ (Noel/Tết) đổi màu chính: thẻ phải đọc màu lúc vẽ, kể cả khi
  // chủ đề bật lúc app đang mở — hằng số cấp module sẽ đóng băng màu cam.
  it('B18 thẻ theo màu chủ đề lễ, đổi ngay khi chủ đề bật lúc đang mở', () => {
    const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')!
    const before = {
      themeId: useSeasonalThemeStore.getState().themeId,
      theme: useSeasonalThemeStore.getState().theme,
    }
    act(() => {
      setActivePalette(null)
      useSeasonalThemeStore.setState({ themeId: null, theme: null })
    })
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    act(() => {
      setActivePalette(noel.primary)
      useSeasonalThemeStore.setState({ themeId: 'noel', theme: noel })
    })
    expect(screen.getByTestId('home-wallet-card').props.gradientColors).toEqual(
      [noel.primary.light, noel.primary.dark],
    )
    act(() => {
      setActivePalette(before.theme?.primary ?? null)
      useSeasonalThemeStore.setState(before)
    })
  })

  // Nút mắt che cả thẻ (và giao dịch bên dưới) — đặt ở góc thẻ, không nằm
  // trong cột Xu để khỏi hiểu nhầm là chỉ che xu
  it('B16 nút mắt ở cấp thẻ, ngoài hai cột', () => {
    mockUserState.userInfo = { slug: 'u1' }
    const onToggleHidden = jest.fn()
    render(<BalanceCard {...props({ onToggleHidden })} />)
    const eye = screen.getByTestId('home-wallet-eye')
    expect(
      within(screen.getByTestId('home-wallet-coin')).queryByTestId(
        'home-wallet-eye',
      ),
    ).toBeNull()
    fireEvent.press(eye)
    expect(onToggleHidden).toHaveBeenCalled()
    expect(mockPush).not.toHaveBeenCalled()
  })

  // Số dài thu nhỏ thì cả hai số cùng cỡ — không để hai cột lệch nhau
  it('B17 hai con số luôn cùng cỡ chữ', () => {
    mockUserState.userInfo = { slug: 'u1' }
    const size = (v: string) =>
      StyleSheet.flatten(screen.getByText(v).props.style).fontSize
    const { rerender } = render(<BalanceCard {...props()} />)
    expect(size(formatPoints(390600))).toBe(24)
    expect(size(formatPoints(1240))).toBe(24)
    mockPoints.totalPoints = 12345678
    rerender(<BalanceCard {...props()} />)
    expect(size(formatPoints(12345678))).toBe(18)
    expect(size(formatPoints(390600))).toBe(18)
  })

  it('B2 chạm cột mở lịch sử tương ứng', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    fireEvent.press(screen.getByText('Xu của bạn'))
    expect(mockPush).toHaveBeenLastCalledWith('/profile/coin-hub')
    fireEvent.press(screen.getByText('Điểm tích luỹ'))
    expect(mockPush).toHaveBeenLastCalledWith('/profile/loyalty-point-hub')
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('B3 chưa đăng nhập: chỉ dòng mời, chạm đi login', () => {
    render(<BalanceCard {...props()} />)
    expect(screen.queryByText('Xu của bạn')).toBeNull()
    expect(screen.queryByText(formatPoints(0))).toBeNull()
    fireEvent.press(screen.getByText(LOGIN_CTA))
    expect(mockPush).toHaveBeenLastCalledWith('/auth/login')
    fireEvent.press(screen.getByText('Đăng nhập'))
    expect(mockPush).toHaveBeenLastCalledWith('/auth/login')
  })

  it('B4 đang refresh token: vẫn hiện số, không nháy dòng mời', () => {
    mockUserState.userInfo = { slug: 'u1' }
    mockAuthed = false // isAuthenticated() trả false suốt lúc refresh
    render(<BalanceCard {...props()} />)
    expect(screen.getByText(formatPoints(390600))).toBeTruthy()
    expect(screen.queryByText(LOGIN_CTA)).toBeNull()
  })

  it('B5 đang tải: skeleton thay chỗ con số, không hiện 0 giả', () => {
    mockUserState.userInfo = { slug: 'u1' }
    mockCoin.balance = 0
    mockCoin.hasData = false
    mockCoin.isLoading = true
    mockPoints.totalPoints = 0
    mockPoints.hasData = false
    mockPoints.isLoading = true
    render(<BalanceCard {...props()} />)
    expect(screen.queryByText(formatPoints(0))).toBeNull()
    expect(screen.queryByText('—')).toBeNull()
    expect(screen.getAllByTestId('skeleton')).toHaveLength(2)
  })

  it('B6 lỗi một cột: cột đó "—" + Thử lại, cột kia vẫn có số', () => {
    mockUserState.userInfo = { slug: 'u1' }
    mockPoints.totalPoints = 0
    mockPoints.hasData = false
    mockPoints.isError = true
    render(<BalanceCard {...props()} />)
    expect(screen.getByText(formatPoints(390600))).toBeTruthy()
    expect(screen.getAllByText('—')).toHaveLength(1)
    fireEvent.press(screen.getByText('Thử lại'))
    expect(mockPoints.refetch).toHaveBeenCalled()
    expect(mockCoin.refetch).not.toHaveBeenCalled()
  })

  it('B7 quay lại Home: làm mới cả Xu và Điểm (bỏ lần focus đầu)', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    const focus = mockFocusCallbacks[mockFocusCallbacks.length - 1]
    act(() => focus())
    expect(mockCoin.refetch).not.toHaveBeenCalled()
    expect(mockPoints.refetch).not.toHaveBeenCalled()
    act(() => focus())
    expect(mockCoin.refetch).toHaveBeenCalledTimes(1)
    expect(mockPoints.refetch).toHaveBeenCalledTimes(1)
  })

  it('B8 làm mới nền bị lỗi: vẫn giữ số đã có, không đổi thành —', () => {
    mockUserState.userInfo = { slug: 'u1' }
    mockCoin.isError = true
    mockPoints.isError = true
    render(<BalanceCard {...props()} />)
    expect(screen.getByText(formatPoints(390600))).toBeTruthy()
    expect(screen.getByText(formatPoints(1240))).toBeTruthy()
    expect(screen.queryByText('—')).toBeNull()
  })

  it('B9 nút mắt gọi onToggleHidden; hidden thì che cả hai số', () => {
    mockUserState.userInfo = { slug: 'u1' }
    const p = props()
    const { rerender } = render(<BalanceCard {...p} />)
    fireEvent.press(screen.getByLabelText('Ẩn số dư'))
    expect(p.onToggleHidden).toHaveBeenCalledTimes(1)
    // Chạm mắt không kéo theo điều hướng của cột
    expect(mockPush).not.toHaveBeenCalled()
    rerender(<BalanceCard {...p} hidden />)
    expect(screen.queryByText(formatPoints(390600))).toBeNull()
    expect(screen.queryByText(formatPoints(1240))).toBeNull()
    expect(screen.getAllByText('••••••')).toHaveLength(2)
    expect(screen.getByLabelText('Hiện số dư')).toBeTruthy()
  })

  it('B11 nút mắt đủ vùng chạm 44pt dù icon chỉ 16pt', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    expect(
      screen.getByLabelText('Ẩn số dư').props.hitSlop,
    ).toBeGreaterThanOrEqual(14)
  })

  it('B12 trình đọc màn hình đọc được con số mỗi cột', () => {
    mockUserState.userInfo = { slug: 'u1' }
    render(<BalanceCard {...props()} />)
    expect(
      screen.getByLabelText(`Xu của bạn, ${formatPoints(390600)} xu`),
    ).toBeTruthy()
    expect(
      screen.getByLabelText(`Điểm tích luỹ, ${formatPoints(1240)} điểm`),
    ).toBeTruthy()
  })

  it('B13 ẩn số bằng thao tác trợ năng; khi ẩn thì không đọc số', () => {
    mockUserState.userInfo = { slug: 'u1' }
    const p = props()
    const { rerender } = render(<BalanceCard {...p} />)
    const col = screen.getByLabelText(`Xu của bạn, ${formatPoints(390600)} xu`)
    expect(
      (col.props.accessibilityActions as { name: string }[]).map((a) => a.name),
    ).toContain('toggleBalance')
    act(() => {
      fireEvent(col, 'accessibilityAction', {
        nativeEvent: { actionName: 'toggleBalance' },
      })
    })
    expect(p.onToggleHidden).toHaveBeenCalled()
    rerender(<BalanceCard {...p} hidden />)
    expect(screen.getByLabelText('Xu của bạn, Đã ẩn số dư')).toBeTruthy()
    expect(screen.getByLabelText('Điểm tích luỹ, Đã ẩn số dư')).toBeTruthy()
  })
})
