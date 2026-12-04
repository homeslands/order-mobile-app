import { render } from '@testing-library/react-native'
import { FlashList } from '@shopify/flash-list'
import UpdateOrderMenus from '@/app/update-order/components/update-order-menus'

// ---------------------------------------------------------------------------
// Store mocks
// ---------------------------------------------------------------------------
jest.mock('@/stores', () => ({
  useOrderFlowStore: jest.fn(
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call
    (sel) => sel({ updatingData: { id: 'order-1' }, addDraftItem: jest.fn() }),
  ),
  useAuthStore: jest.fn(
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call
    (sel) => sel({ isAuthenticated: () => false }),
  ),
}))

// ---------------------------------------------------------------------------
// Hook mocks — return data immediately so we bypass loading states
// ---------------------------------------------------------------------------
jest.mock('@/hooks', () => ({
  useCatalog: jest.fn(() => ({
    data: {
      result: [
        { slug: 'drinks', name: 'Đồ uống' },
        { slug: 'food', name: 'Đồ ăn' },
      ],
    },
    isPending: false,
  })),
}))

// Component consumes per-catalog paging via useCatalogMenuPages — mock it at
// that boundary so the tests bypass React Query (no QueryClientProvider needed).
const MENU_ITEMS = [
  {
    slug: 'ca-phe-sua',
    isLocked: false,
    currentStock: 10,
    promotion: null,
    product: {
      slug: 'ca-phe-sua',
      name: 'Cà phê sữa',
      image: null,
      description: '',
      isLimit: false,
      isGift: false,
      catalog: { slug: 'drinks' },
      variants: [{ size: { name: 'M' }, price: 35000 }],
    },
  },
  {
    slug: 'tra-sua',
    isLocked: false,
    currentStock: 5,
    promotion: null,
    product: {
      slug: 'tra-sua',
      name: 'Trà sữa',
      image: null,
      description: '',
      isLimit: false,
      isGift: false,
      catalog: { slug: 'drinks' },
      variants: [{ size: { name: 'M' }, price: 40000 }],
    },
  },
  {
    slug: 'banh-mi',
    isLocked: false,
    currentStock: 8,
    promotion: null,
    product: {
      slug: 'banh-mi',
      name: 'Bánh mì',
      image: null,
      description: '',
      isLimit: false,
      isGift: false,
      catalog: { slug: 'food' },
      variants: [{ size: { name: 'M' }, price: 25000 }],
    },
  },
]

jest.mock('@/hooks/use-catalog-menu-pages', () => ({
  useCatalogMenuPages: jest.fn(() => ({
    menuItems: MENU_ITEMS,
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: jest.fn(),
  })),
}))

// ---------------------------------------------------------------------------
// Heavy child component mock — keeps the test fast
// ---------------------------------------------------------------------------
// Thẻ món dùng chung với màn Menu — mock cho nhanh, giữ phần còn lại thật
jest.mock('@/app/(tabs)/menu/menu-item-row', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
  const actual = jest.requireActual('@/app/(tabs)/menu/menu-item-row')
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
  const { View } = require('react-native')
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return {
    ...actual,
    MenuItemRow: function MockMenuItemRow() {
      return <View testID="menu-item" />
    },
  }
})

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
it('renders a single FlashList (flat list)', () => {
  const { UNSAFE_getAllByType } = render(
    <UpdateOrderMenus branchSlug="q1" primaryColor="#FF6B00" />,
  )
  const lists = UNSAFE_getAllByType(FlashList)
  expect(lists.length).toBe(1)
})

it('tiêu đề nhóm nằm trong danh sách, không ghim lại khi cuộn', () => {
  const { UNSAFE_getAllByType, getByText } = render(
    <UpdateOrderMenus branchSlug="q1" primaryColor="#FF6B00" />,
  )
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const list = UNSAFE_getAllByType(FlashList)[0]
  // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
  expect(list.props.stickyHeaderIndices).toBeUndefined()
  // Vẫn có dòng tiêu đề mỗi nhóm
  expect(getByText('Đồ uống')).toBeTruthy()
  expect(getByText('Đồ ăn')).toBeTruthy()
})

it('renders all menu items (2 drinks + 1 food = 3 total)', () => {
  const { getAllByTestId } = render(
    <UpdateOrderMenus branchSlug="q1" primaryColor="#FF6B00" />,
  )
  expect(getAllByTestId('menu-item').length).toBe(3)
})

// Global lười của Expo nạp lúc dọn test → lỗi "import outside scope"; chạm
// trước khi môi trường đóng
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})
