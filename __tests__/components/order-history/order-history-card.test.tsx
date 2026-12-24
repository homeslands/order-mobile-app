// Thẻ đơn gọn ở Lịch sử đơn: loại đơn + giờ, nhãn trạng thái đúng màu, dải
// ảnh món (tối đa 4, "+N"), tên món gộp một dòng, số món + tổng tiền. Bảng
// tính tiền chi tiết nằm ở màn chi tiết đơn.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { OrderHistoryCard } from '@/components/order-history/order-history-card'
import { colors } from '@/constants'
import type { IOrder } from '@/types'

const mockImages: string[] = []
jest.mock('@/components/menu/menu-item-image', () => ({
  MenuItemImage: (p: { id: string }) => {
    mockImages.push(p.id)
    return null
  },
}))
jest.mock('@/utils/product-image-url', () => ({
  IMAGE_PRESET: { THUMB: 384 },
  getProductImageUrl: (p?: string) => (p ? `https://cdn/${p}` : null),
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('lucide-react-native', () => ({
  ShoppingBag: () => null,
  Utensils: () => null,
  Truck: () => null,
}))

const item = (slug: string, name: string, quantity = 1) => ({
  slug,
  quantity,
  variant: { product: { name, image: `${slug}.jpg` } },
})

function order(over: Partial<IOrder> = {}): IOrder {
  return {
    slug: 'o1',
    createdAt: new Date(2026, 10, 26, 14, 32).toISOString(),
    type: 'take-out',
    status: 'paid',
    payment: { statusCode: 'completed' },
    subtotal: 126000,
    orderItems: [item('a', 'cà phê sữa', 2), item('b', 'bạc xỉu')],
    ...over,
  } as unknown as IOrder
}

const labels = {
  type: { 'at-table': 'Tại bàn', 'take-out': 'Mang về', delivery: 'Giao hàng' },
  status: {
    unpaid: 'Chưa thanh toán',
    paid: 'Đã thanh toán',
    completed: 'Hoàn tất',
    failed: 'Thất bại',
  },
  itemCount: (n: number) => `${n} món`,
  total: 'Tổng',
  servicePackage: 'Trả bằng gói',
  formatPrice: (n: number) => `${n}đ`,
}

function renderCard(o: IOrder, onPress = jest.fn()) {
  render(
    <OrderHistoryCard
      order={o}
      primaryColor="#F7A737"
      isDark={false}
      labels={labels}
      onPress={onPress}
    />,
  )
  return onPress
}

beforeEach(() => {
  mockImages.length = 0
})

it('OC1 loại đơn + giờ (ngày nằm ở tiêu đề nhóm), tổng tiền, số món theo số lượng', () => {
  renderCard(order())
  expect(screen.getByText('Mang về · 14:32')).toBeTruthy()
  expect(screen.getByText('126000đ')).toBeTruthy()
  expect(screen.getByText('3 món')).toBeTruthy()
})

it('OC2 tên món gộp một dòng, kèm số lượng khi >1', () => {
  renderCard(order())
  const names = screen.getByText('Cà phê sữa ×2, Bạc xỉu')
  expect(names.props.numberOfLines).toBe(1)
})

it('OC3 dải ảnh tối đa 4, phần còn lại ghi "+N"', () => {
  renderCard(
    order({
      orderItems: ['a', 'b', 'c', 'd', 'e', 'f'].map((s) =>
        item(s, s),
      ) as unknown as IOrder['orderItems'],
    }),
  )
  expect(mockImages).toHaveLength(4)
  expect(screen.getByText('+2')).toBeTruthy()
})

it('OC4 nhãn trạng thái theo trạng thái đơn: nền đặc tông tươi, chữ trắng', () => {
  renderCard(order({ status: 'failed' } as Partial<IOrder>))
  const text = screen.getByText('Thất bại')
  expect(StyleSheet.flatten(text.props.style).color).toBe(colors.white.light)
  const badge = StyleSheet.flatten(
    screen.getByTestId('order-status-badge').props.style,
  )
  expect(badge.backgroundColor).toBe(colors.destructive.light)
})

it('OC5 bấm thẻ mở đơn', () => {
  const onPress = renderCard(order())
  fireEvent.press(screen.getByText('Cà phê sữa ×2, Bạc xỉu'))
  expect(onPress).toHaveBeenCalledWith('o1')
})

// Bốn nhãn phải khác tông: trước đây "Chưa thanh toán" (vàng) và "Đã thanh
// toán" (cam thương hiệu) trông như nhau. Nền đặc tông tươi, chữ trắng đậm.
it('OC6 bốn trạng thái, bốn màu nền khác nhau, không trùng màu giá (cam)', () => {
  const bg = (status: string, pay?: string) => {
    renderCard(
      order({
        status,
        payment: pay ? { statusCode: pay } : undefined,
      } as Partial<IOrder>),
    )
    const c = StyleSheet.flatten(
      screen.getByTestId('order-status-badge').props.style,
    ).backgroundColor as string
    screen.unmount()
    return c
  }
  const all = [
    bg('pending'),
    bg('paid', 'completed'),
    bg('completed', 'completed'),
    bg('failed'),
  ]
  expect(all).toEqual([
    colors.warning.solid,
    colors.success.solid,
    colors.gray[500],
    colors.destructive.light,
  ])
  expect(new Set(all).size).toBe(4)
})

const byPackage = { paymentMethod: 'service-package', statusCode: 'completed' }

it('OC7 đơn đã trả bằng gói: 0đ + nhãn "Trả bằng gói", không hiện tổng BE ghi', () => {
  renderCard(order({ subtotal: 15800, payment: byPackage } as Partial<IOrder>))
  expect(screen.getByText('0đ')).toBeTruthy()
  expect(screen.getByText('Trả bằng gói')).toBeTruthy()
  expect(screen.queryByText('15800đ')).toBeNull()
  expect(screen.queryByText('Tổng')).toBeNull()
})

it('OC8 đơn chờ có phương thức gói (lần trả hỏng) hiện như thường', () => {
  renderCard(
    order({
      status: 'pending',
      subtotal: 58000,
      payment: { paymentMethod: 'service-package', statusCode: 'pending' },
    } as Partial<IOrder>),
  )
  expect(screen.getByText('58000đ')).toBeTruthy()
  expect(screen.getByText('Tổng')).toBeTruthy()
  expect(screen.queryByText('Trả bằng gói')).toBeNull()
})
