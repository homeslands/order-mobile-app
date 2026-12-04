// Home trong mùa lễ: đầu trang là cảnh lễ hội (SeasonalHero), banner chuyển
// xuống thành thẻ sau BalanceCard, chuông nằm trong hero. Ngoài mùa Home y như
// cũ.
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import HomeScreen from '@/app/(tabs)/home'
import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

let mockBanners: unknown[] | undefined
let mockBannerLoading = false
const mockGreetingProps: Record<string, unknown>[] = []
const mockCardProps: Record<string, unknown>[] = []

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))

jest.mock('@/lib/menu-queries', () => ({ prefetchMenu: jest.fn() }))

jest.mock('@/components/home', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  const marker = (label: string) => () => h(Text, null, label)
  return {
    BalanceCard: marker('[BALANCE]'),
    HomeGreeting: (p: Record<string, unknown>) => {
      mockGreetingProps.push(p)
      return h(Text, null, '[GREETING]')
    },
    // Phản chiếu chỗ cắm thật: afterQr nằm giữa tấm QR và mục Tiện ích
    HomeActionGrid: (p: { afterQr?: React.ReactNode }) =>
      h(Text, null, [
        h(Text, { key: 'q' }, '[GRID-QR]'),
        h(Text, { key: 's' }, p.afterQr ?? null),
        h(Text, { key: 'u' }, '[GRID-UTIL]'),
      ]),
    SwiperBanner: marker('[BANNER]'),
    HighlightMenuCarousel: marker('[FEATURED]'),
    HomeWalletActivity: marker('[ACTIVITY]'),
    RecentOrders: marker('[RECENT]'),
    // Phản chiếu quy tắc của thẻ thật (đã có test riêng): rỗng + không tải = ẩn.
    HomeBannerCard: (p: { banners: unknown[]; loading: boolean }) => {
      mockCardProps.push(p)
      return !p.loading && p.banners.length === 0
        ? null
        : h(Text, { testID: 'home-banner-card' }, '[CARD]')
    },
  }
})

jest.mock('@/components/seasonal/seasonal-hero', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    SeasonalHero: () => h(Text, { testID: 'seasonal-hero' }, '[HERO]'),
  }
})

jest.mock('@/components/layout', () => ({
  TabScreenLayout: ({ children }: { children: React.ReactNode }) => children,
  TabHeader: () => null,
  useTabBarBottomPadding: () => 0,
}))

jest.mock('@/components/ui', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { Skeleton: () => h(Text, null, '[SKELETON]') }
})

jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))

jest.mock('@/hooks', () => ({
  useRunAfterTransition: (cb: () => void) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(() => {
      cb()
    }, []),
}))

jest.mock('@/hooks/use-banner', () => ({
  useBanners: () => ({
    data: mockBanners ? { result: mockBanners } : undefined,
    isLoading: mockBannerLoading,
    refetch: jest.fn(),
  }),
}))

jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => '#f7a737',
}))

jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual<object>('@react-navigation/native'),
  useIsFocused: () => true,
}))

jest.mock('expo-status-bar', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { createElement: h } = require('react')
  const { View } = require('react-native')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    StatusBar: ({ style }: { style: string }) =>
      h(View, { testID: 'status-bar', accessibilityHint: style }),
  }
})

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}))

const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')!

function setTheme(theme: typeof noel | null) {
  useSeasonalThemeStore.setState({ theme, themeId: theme?.id ?? null })
}

function textsInOrder(node: unknown): string[] {
  if (node == null) return []
  if (typeof node === 'string') return [node]
  if (Array.isArray(node)) return node.flatMap(textsInOrder)
  const children = (node as { children?: unknown }).children
  return children ? textsInOrder(children) : []
}

beforeEach(() => {
  mockBanners = [{ slug: 'b1' }]
  mockBannerLoading = false
  mockGreetingProps.length = 0
  mockCardProps.length = 0
})

afterEach(() => {
  setTheme(null)
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe('Home ngoài mùa', () => {
  it('HS1 banner tràn đầu như cũ, không hero, không thẻ, chuông còn', () => {
    setTheme(null)
    render(<HomeScreen />)
    expect(screen.getByTestId('home-banner')).toBeTruthy()
    expect(screen.queryByTestId('seasonal-hero')).toBeNull()
    expect(screen.queryByTestId('home-banner-card')).toBeNull()
    expect(mockGreetingProps.at(-1)?.showBell).not.toBe(false)
  })

  it('HS7 Home không ghi đè thanh trạng thái (giữ kiểu chung của app)', () => {
    setTheme(null)
    render(<HomeScreen />)
    expect(screen.queryByTestId('status-bar')).toBeNull()
  })
})

describe('Home trong mùa Noel', () => {
  beforeEach(() => setTheme(noel))

  // Góp ý trên máy: banner chen giữa thẻ ví và tấm QR đẩy các nút trả / quét
  // (việc khách mở app để làm ở quầy) xuống dưới — banner nằm sau tấm QR.
  it('HS2 hero ở đầu, không có home-banner, thẻ banner ngay sau tấm QR', () => {
    render(<HomeScreen />)
    expect(screen.getByTestId('seasonal-hero')).toBeTruthy()
    expect(screen.queryByTestId('home-banner')).toBeNull()
    const texts = textsInOrder(screen.toJSON())
    const order = [
      '[HERO]',
      '[GREETING]',
      '[BALANCE]',
      '[GRID-QR]',
      '[CARD]',
      '[GRID-UTIL]',
    ].map((m) => texts.indexOf(m))
    order.forEach((i) => expect(i).toBeGreaterThan(-1))
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('HS3 HomeGreeting không có chuông (chuông nằm trong hero)', () => {
    render(<HomeScreen />)
    expect(mockGreetingProps.at(-1)?.showBell).toBe(false)
  })

  it('HS4 banner rỗng, không loading: không thẻ, vẫn có hero', () => {
    mockBanners = []
    render(<HomeScreen />)
    expect(screen.queryByTestId('home-banner-card')).toBeNull()
    expect(screen.getByTestId('seasonal-hero')).toBeTruthy()
    // Không nhét banner dự phòng vào thẻ.
    expect(mockCardProps.at(-1)).toMatchObject({ banners: [], loading: false })
  })

  it('HS5 đang tải banner: vẫn dựng thẻ (skeleton nằm trong thẻ)', () => {
    mockBanners = undefined
    mockBannerLoading = true
    render(<HomeScreen />)
    expect(screen.getByTestId('home-banner-card')).toBeTruthy()
  })

  it('HS6 lớp nền thanh trạng thái vẫn có', () => {
    render(<HomeScreen />)
    const scrim = StyleSheet.flatten(
      screen.getByTestId('home-status-scrim').props.style,
    )
    expect(scrim.position).toBe('absolute')
  })

  it('HS8 ở đầu trang: thanh trạng thái chữ sáng trên cảnh', () => {
    render(<HomeScreen />)
    expect(screen.getByTestId('status-bar').props.accessibilityHint).toBe(
      'light',
    )
  })
})
