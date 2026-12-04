// Bố cục màn Home (ngôn ngữ ZaloPay): banner tràn lên thanh trạng thái → lời
// chào → thẻ số dư → nút QR và Tiện ích → sản phẩm nổi bật.
// Thẻ số dư và lưới KHÔNG chờ `ready` (useRunAfterTransition): đó là lớp điều
// khiển dùng ở quầy, chờ transition xong mới hiện là mất ý nghĩa.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Dimensions, ScrollView, StyleSheet } from 'react-native'

import HomeScreen from '@/app/(tabs)/home'
import { QUERYKEY } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

let mockReady = true
const mockInvalidate = jest.fn((..._args: unknown[]) => Promise.resolve())
const mockRefetchBanners = jest.fn(() => Promise.resolve())

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    invalidateQueries: (...args: unknown[]) => mockInvalidate(...args),
  }),
}))

// Tải trước Menu có test riêng (lib/menu-queries); ở đây chỉ xét bố cục.
jest.mock('@/lib/menu-queries', () => ({ prefetchMenu: jest.fn() }))

jest.mock('@/components/home', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Pressable, Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  const marker = (label: string) => () => h(Text, null, label)
  return {
    // Thẻ ví và hoạt động ví nhận chung trạng thái ẩn số từ Trang chủ
    BalanceCard: (p: { hidden: boolean; onToggleHidden: () => void }) =>
      h(
        Pressable,
        { onPress: p.onToggleHidden },
        h(Text, null, p.hidden ? '[BALANCE hidden]' : '[BALANCE]'),
      ),
    HomeWalletActivity: (p: { hidden: boolean }) =>
      h(Text, null, p.hidden ? '[ACTIVITY hidden]' : '[ACTIVITY]'),
    HomeGreeting: marker('[GREETING]'),
    HomeActionGrid: marker('[GRID]'),
    SwiperBanner: marker('[BANNER]'),
    HighlightMenuCarousel: marker('[FEATURED]'),
    RecentOrders: marker('[RECENT]'),
  }
})

jest.mock('@/components/layout', () => ({
  TabScreenLayout: ({ children }: { children: React.ReactNode }) => children,
  TabHeader: () => null,
  useTabBarBottomPadding: () => 0,
}))

jest.mock('@/components/notification/notification-bell', () => ({
  NotificationBell: () => null,
}))

jest.mock('@/components/ui', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { Skeleton: () => h(Text, null, '[BANNER]') }
})

jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))

jest.mock('@/hooks', () => ({
  // Gọi trong useEffect như bản thật (bản thật bọc InteractionManager trong
  // useEffect), để setReady không chạy giữa lúc render.
  useRunAfterTransition: (cb: () => void) =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(() => {
      if (mockReady) cb()
    }, []),
}))

jest.mock('@/hooks/use-banner', () => ({
  useBanners: () => ({
    data: undefined,
    isLoading: false,
    refetch: () => mockRefetchBanners(),
  }),
}))

jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => '#f7a737',
}))

jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}))

/**
 * Chữ trong cây theo thứ tự xuất hiện. Chỉ đi theo `children` — không
 * JSON.stringify cả cây, vì prop `refreshControl` là một React element mang
 * tham chiếu fiber vòng.
 */
function textsInOrder(node: unknown): string[] {
  if (node == null) return []
  if (typeof node === 'string') return [node]
  if (Array.isArray(node)) return node.flatMap(textsInOrder)
  const children = (node as { children?: unknown }).children
  return children ? textsInOrder(children) : []
}

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe('Home layout', () => {
  // Bố cục ngoài mùa lễ: chủ đề lấy từ đồng hồ thật (hoặc override dev) nên
  // phải tắt, nếu không test hỏng trong 15–26/12 và 30/1–15/2.
  beforeEach(() => {
    useSeasonalThemeStore.setState({ theme: null, themeId: null })
  })

  it('H1 thứ tự: banner → lời chào → thẻ ví → lưới → hoạt động ví → đơn gần đây → sản phẩm nổi bật', () => {
    mockReady = true
    render(<HomeScreen />)
    const texts = textsInOrder(screen.toJSON())
    const order = [
      '[BANNER]',
      '[GREETING]',
      '[BALANCE]',
      '[GRID]',
      '[ACTIVITY]',
      '[RECENT]',
      '[FEATURED]',
    ].map((m) => texts.indexOf(m))
    order.forEach((i) => expect(i).toBeGreaterThan(-1))
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('H2 chưa ready: lời chào, số dư và lưới đã hiện, sản phẩm nổi bật chưa', () => {
    mockReady = false
    render(<HomeScreen />)
    expect(screen.getByText('[GREETING]')).toBeTruthy()
    expect(screen.getByText('[BALANCE]')).toBeTruthy()
    expect(screen.getByText('[GRID]')).toBeTruthy()
    expect(screen.queryByText('[FEATURED]')).toBeNull()
  })

  it('H3 kéo để làm mới: làm mới cả banner, số Xu, điểm tích luỹ và đơn gần đây', async () => {
    mockReady = true
    render(<HomeScreen />)
    const onRefresh = screen.UNSAFE_getByType(ScrollView).props.refreshControl
      .props.onRefresh as () => Promise<void>
    await act(async () => {
      await onRefresh()
    })
    expect(mockRefetchBanners).toHaveBeenCalledTimes(1)
    expect(mockInvalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.profile, 'balance'],
    })
    expect(mockInvalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.loyaltyPoints],
    })
    // Đơn hàng gần đây (chung cache trang đầu Lịch sử đơn)
    expect(mockInvalidate).toHaveBeenCalledWith({
      queryKey: ['orders', 'history'],
    })
    // Trang chủ gộp: giao dịch xu và đơn mua thẻ chờ thanh toán
    expect(mockInvalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.pointTransactions],
    })
    expect(mockInvalidate).toHaveBeenCalledWith({
      queryKey: [QUERYKEY.cardOrder],
    })
  })

  // Trang chủ dùng ở quầy: một nút mắt che cả số dư lẫn giao dịch gần đây
  it('H6 nút mắt ẩn cả thẻ ví và hoạt động ví', () => {
    mockReady = true
    render(<HomeScreen />)
    fireEvent.press(screen.getByText('[BALANCE]'))
    expect(screen.getByText('[BALANCE hidden]')).toBeTruthy()
    expect(screen.getByText('[ACTIVITY hidden]')).toBeTruthy()
  })

  it('H4 banner tràn lên thanh trạng thái, khung đúng tỉ lệ 16:9', () => {
    // Banner bắt đầu từ mép trên màn hình, chạy dưới giờ/pin. Khung theo tỉ
    // lệ ảnh admin (16:9, 1672×941) để ảnh hiện đủ, không bị lẹm.
    mockReady = true
    render(<HomeScreen />)
    expect(screen.queryByTestId('home-status-bar')).toBeNull()
    const frame = StyleSheet.flatten(
      screen.getByTestId('home-banner').props.style,
    )
    expect(frame.height).toBe(
      Math.round((Dimensions.get('window').width * 9) / 16),
    )
  })

  it('H5 có lớp nền sau thanh trạng thái để nội dung cuộn không đè giờ/pin', () => {
    mockReady = true
    render(<HomeScreen />)
    const scrim = StyleSheet.flatten(
      screen.getByTestId('home-status-scrim').props.style,
    )
    expect(scrim.height).toBe(STATIC_TOP_INSET)
    expect(scrim.position).toBe('absolute')
  })

  it('H6 vòng xoay kéo-làm-mới nằm dưới thanh trạng thái, cả iOS lẫn Android', () => {
    // ScrollView bắt đầu từ y=0 dưới giờ/pin; offset 0 thì trên iPhone vòng
    // xoay nằm sau tai thỏ / Dynamic Island và khách không thấy app đang làm
    // mới số dư. Jest chạy preset iOS.
    mockReady = true
    render(<HomeScreen />)
    const rc = screen.UNSAFE_getByType(ScrollView).props.refreshControl
    expect(rc.props.progressViewOffset).toBe(STATIC_TOP_INSET)
  })
})
