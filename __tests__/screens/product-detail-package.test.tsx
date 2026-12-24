// Chi tiết món mở từ nguồn Gói (pkg=1): chỉ hiện và chọn các size gói bao
// phủ, giá thay bằng nhãn "Trong gói", thêm vào giỏ đi qua addWithCartKind
// với kind 'package'. Không có pkg ⇒ đủ size như cũ.
import * as fs from 'fs'
import * as path from 'path'

import { act, fireEvent, render, screen } from '@testing-library/react-native'

import '@/i18n'
import ProductDetailPage from '@/app/product/[id]'
import { useProductDetailSelectionStore } from '@/stores/product-detail-selection.store'

jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)
let mockUserInfo: unknown
jest.mock('@/stores', () => ({
  useOrderFlowStore: {
    getState: () => ({
      isHydrated: true,
      currentStep: 'ordering',
      orderingData: { owner: 'u1' },
      setCurrentStep: jest.fn(),
      initializeOrdering: jest.fn(),
    }),
  },
  useUserStore: {
    getState: () => ({ userInfo: mockUserInfo }),
  },
}))
jest.mock('@/stores/notification.store', () => ({
  useNotificationStore: Object.assign(jest.fn(), { getState: () => ({}) }),
}))
jest.mock('@/utils', () => ({
  computeProductDetailTotal: (p: { price: number; quantity: number } | null) =>
    p ? p.price * p.quantity : 0,
  formatCurrency: (n: number) => `${n}đ`,
  showToast: jest.fn(),
  showErrorToastMessage: jest.fn(),
}))
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (n: number) => `${n}đ`,
}))
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
}))

let mockParams: Record<string, string> = {}
jest.mock('expo-router', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { View } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    Stack: { Screen: () => null },
    useLocalSearchParams: () => mockParams,
    useRouter: () => ({
      back: jest.fn(),
      push: jest.fn(),
      dismissTo: jest.fn(),
    }),
    Link: ({ children }: { children: unknown }) => h(View, null, children),
  }
})

const v = (slug: string, size: string, price: number) => ({
  slug,
  price,
  size: { name: size, description: '', slug: size },
  product: { slug: 'am' },
})
const mockMenuItem = {
  isLocked: false,
  currentStock: 10,
  defaultStock: 10,
  promotion: null,
  product: {
    slug: 'am',
    name: 'Americano',
    image: '',
    description: '',
    isLimit: false,
    isGift: false,
    variants: [v('am-s', 'S', 20000), v('am-m', 'M', 25000)],
  },
}
jest.mock('@/hooks', () => ({
  useSpecificMenuItem: () => ({
    data: { result: mockMenuItem },
    isError: false,
    refetch: jest.fn(),
  }),
}))

let mockPkg: unknown
jest.mock('@/hooks/use-service-package-use', () => ({
  useServicePackageUse: () => ({
    pkg: mockPkg,
    enabled: !!mockPkg,
    useLocked: false,
  }),
}))

const mockAddWithCartKind = jest.fn()
jest.mock('@/lib/cart-kind-guard', () => ({
  addWithCartKind: (args: unknown) => mockAddWithCartKind(args),
}))

jest.mock('@/components/product/product-hero-image', () => ({
  ProductHeroImage: () => null,
}))
jest.mock('@/components/product/product-detail-header', () => ({
  ProductDetailHeaderAnimated: () => null,
  ProductDetailHeaderSimple: () => null,
}))
jest.mock('@/components/menu/slider-related-products', () => () => null)
jest.mock('@/components/button/non-prop-quantity-selector', () => () => null)
jest.mock('@/components/ui/glass-surface', () => ({
  GlassSurface: () => null,
}))
jest.mock('@/hooks/use-primary-color', () => ({
  usePrimaryColor: () => '#000000',
}))
const packageWith = (variantSlug: string | null) => ({
  slug: 'pkg-1',
  remainingToday: 3,
  items: [
    {
      slug: 'i1',
      product: { slug: 'am' },
      variant: variantSlug ? { slug: variantSlug } : undefined,
    },
  ],
})

const openScreen = async () => {
  render(<ProductDetailPage />)
  // DeferredOptionsSection mounts children after one animation frame.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50))
  })
}

describe('ProductDetail — nguồn Gói', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useProductDetailSelectionStore.getState().resetForProduct('am')
    mockUserInfo = { slug: 'u1' }
    mockParams = { id: 'am', pkg: '1' }
    mockPkg = packageWith('am-m')
  })

  it('gói chỉ có size M ⇒ chỉ hiện và chọn size M, không S', async () => {
    await openScreen()
    expect(screen.queryByText('S')).toBeNull()
    expect(screen.getAllByText('M').length).toBeGreaterThan(0)
    const sv = useProductDetailSelectionStore.getState().selectedVariant
    expect(sv?.slug).toBe('am-m')
  })

  it('hiện nhãn "Trong gói" thay cho giá', async () => {
    await openScreen()
    expect(screen.getAllByText(/In package/).length).toBeGreaterThan(0)
    expect(screen.queryByText('20000đ')).toBeNull()
  })

  it('bấm thêm gọi addWithCartKind kind package với size M', async () => {
    await openScreen()
    fireEvent.press(screen.getByRole('button'))
    expect(mockAddWithCartKind).toHaveBeenCalledTimes(1)
    expect(mockAddWithCartKind.mock.calls[0][0]).toMatchObject({
      kind: 'package',
      packageSlug: 'pkg-1',
      remainingToday: 3,
    })
  })

  it('món không thuộc gói ⇒ nút thêm không thêm gì', async () => {
    mockPkg = {
      slug: 'pkg-1',
      remainingToday: 3,
      items: [{ slug: 'i1', product: { slug: 'other' } }],
    }
    await openScreen()
    fireEvent.press(screen.getByRole('button'))
    expect(mockAddWithCartKind).not.toHaveBeenCalled()
  })

  it('không có pkg ⇒ đủ size, chọn size rẻ nhất, kind regular', async () => {
    mockParams = { id: 'am' }
    await openScreen()
    expect(screen.getAllByText('S').length).toBeGreaterThan(0)
    expect(screen.getAllByText('M').length).toBeGreaterThan(0)
    expect(
      useProductDetailSelectionStore.getState().selectedVariant?.slug,
    ).toBe('am-s')
    expect(screen.queryByText(/In package/)).toBeNull()
    fireEvent.press(screen.getByRole('button'))
    expect(mockAddWithCartKind.mock.calls[0][0]).toMatchObject({
      kind: 'regular',
    })
  })

  it('không có pkg, hai size cùng giá ⇒ chọn size sau như cũ', async () => {
    mockParams = { id: 'am' }
    const original = mockMenuItem.product.variants
    mockMenuItem.product.variants = [
      v('am-s', 'S', 20000),
      v('am-m', 'M', 20000),
    ]
    try {
      await openScreen()
      expect(
        useProductDetailSelectionStore.getState().selectedVariant?.slug,
      ).toBe('am-m')
    } finally {
      mockMenuItem.product.variants = original
    }
  })
})

it('Menu mở chi tiết kèm pkg=1 khi nguồn là Gói (đọc lúc bấm)', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/(tabs)/menu/index.tsx'),
    'utf-8',
  )
  expect(src).toMatch(
    /useMenuSourceStore\.getState\(\)\.source === 'package'\s*\? \{ pkg: '1' \}/,
  )
})
