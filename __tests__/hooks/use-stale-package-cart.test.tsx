// Giỏ gói lưu từ trước có thể không còn dùng được: gói hết hạn, hết ly, không
// còn trong danh sách, hoặc hôm nay đã dùng đủ ly. Mở giỏ ⇒ dọn giỏ + báo lý
// do. Chỉ xét khi danh sách gói đã tải xong — mạng chậm / lỗi không được xoá
// giỏ của khách.
import { renderHook } from '@testing-library/react-native'

import { ServicePackageStatus } from '@/constants/service-package.constant'
import { useStalePackageCart } from '@/hooks/use-stale-package-cart'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import type { IOrderItem, IProductVariant } from '@/types'

type Pkg = { slug: string; status: string; remainingToday: number }
let mockQuery: { data?: Pkg[]; isSuccess: boolean; isFetching: boolean }

jest.mock('@/hooks/use-service-package', () => ({
  useMyServicePackages: () => mockQuery,
}))
const mockToast = jest.fn()
jest.mock('@/utils/toast', () => ({
  showToast: (m: string, type?: string) => mockToast(m, type),
}))

const item = (slug: string, quantity = 1): IOrderItem =>
  ({
    id: slug,
    slug,
    name: slug,
    quantity,
    size: 'S',
    variant: { slug: `${slug}-s`, price: 30000 } as IProductVariant,
    originalPrice: 30000,
  }) as IOrderItem

const store = () => useOrderFlowStore.getState()

function packageCart(slug = 'pk1') {
  store().startCartKind('package', slug)
  store().addOrderingItem(item('tra', 2))
}

const loaded = (data: Pkg[]) => ({ data, isSuccess: true, isFetching: false })
const active = (remainingToday = 2): Pkg => ({
  slug: 'pk1',
  status: ServicePackageStatus.ACTIVE,
  remainingToday,
})

beforeEach(() => {
  mockToast.mockClear()
  store().clearOrderingData()
  mockQuery = loaded([active()])
})

describe('useStalePackageCart', () => {
  it('gói hết hạn ⇒ giỏ trống + báo hết hạn', () => {
    packageCart()
    mockQuery = loaded([{ ...active(), status: ServicePackageStatus.EXPIRED }])
    renderHook(() => useStalePackageCart())
    expect(store().orderingData).toBeNull()
    expect(mockToast).toHaveBeenCalledTimes(1)
    expect(mockToast).toHaveBeenCalledWith(
      'toast.servicePackage.expired',
      'warning',
    )
  })

  it('gói hết ly ⇒ giỏ trống + báo hết ly', () => {
    packageCart()
    mockQuery = loaded([{ ...active(), status: ServicePackageStatus.USED_UP }])
    renderHook(() => useStalePackageCart())
    expect(store().orderingData).toBeNull()
    expect(mockToast).toHaveBeenCalledWith(
      'toast.servicePackage.outOfQuantity',
      'warning',
    )
  })

  it('remainingToday 0 ⇒ giỏ trống + báo đã dùng đủ ly hôm nay', () => {
    packageCart()
    mockQuery = loaded([active(0)])
    renderHook(() => useStalePackageCart())
    expect(store().orderingData).toBeNull()
    expect(mockToast).toHaveBeenCalledWith(
      'toast.servicePackage.dailyLimitReached',
      'warning',
    )
  })

  it('gói không còn trong danh sách ⇒ giỏ trống + báo không tìm thấy', () => {
    packageCart('pk-old')
    renderHook(() => useStalePackageCart())
    expect(store().orderingData).toBeNull()
    expect(mockToast).toHaveBeenCalledWith(
      'toast.servicePackageNotFound',
      'warning',
    )
  })

  it('gói hợp lệ ⇒ giữ nguyên giỏ, không báo', () => {
    packageCart()
    renderHook(() => useStalePackageCart())
    expect(store().orderingData?.orderItems).toHaveLength(1)
    expect(mockToast).not.toHaveBeenCalled()
  })

  it('đang tải / lỗi / đang tải lại ⇒ không đụng giỏ', () => {
    packageCart()
    mockQuery = { data: undefined, isSuccess: false, isFetching: true }
    const { rerender } = renderHook(() => useStalePackageCart())
    mockQuery = { data: undefined, isSuccess: false, isFetching: false }
    rerender({})
    // Dữ liệu cũ trong cache đang được tải lại: chờ bản mới.
    mockQuery = { data: [active(0)], isSuccess: true, isFetching: true }
    rerender({})
    expect(store().orderingData?.orderItems).toHaveLength(1)
    expect(mockToast).not.toHaveBeenCalled()
  })

  it('giỏ thường ⇒ không đụng tới', () => {
    store().addOrderingItem(item('cafe'))
    mockQuery = loaded([])
    renderHook(() => useStalePackageCart())
    expect(store().orderingData?.orderItems).toHaveLength(1)
    expect(mockToast).not.toHaveBeenCalled()
  })

  it('báo một lần, không lặp khi danh sách tải lại', () => {
    packageCart()
    mockQuery = loaded([active(0)])
    const { rerender } = renderHook(() => useStalePackageCart())
    mockQuery = loaded([active(0)])
    rerender({})
    expect(mockToast).toHaveBeenCalledTimes(1)
  })
})
