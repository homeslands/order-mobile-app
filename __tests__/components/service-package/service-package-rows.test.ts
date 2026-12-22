// Gói của tôi → dòng danh sách: gói trước đây, từng ly đã dùng.
import {
  packageToRow,
  groupUsagesByOrder,
  statusLook,
  usageGroupToRow,
} from '@/components/service-package/service-package-rows'
import { colors } from '@/constants/colors.constant'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import type { ICustomerServicePackage, IServicePackageUsage } from '@/types'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

// Dựng Date theo giờ máy nên test không phụ thuộc múi giờ của máy chạy.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString()

const t = (key: string, opts?: Record<string, unknown>) =>
  opts ? `${key}${JSON.stringify(opts)}` : key

const pkg = (over: Partial<ICustomerServicePackage> = {}) =>
  ({
    slug: 'pk1',
    name: 'Gói 39 ngày',
    price: 299000,
    unitPrice: 7000,
    quantity: 43,
    packageFee: 0,
    durationDays: 39,
    dailyLimit: 2,
    startAt: local(2026, 12, 1),
    endAt: local(2027, 1, 9),
    remainingQuantity: 30,
    usedQuantity: 13,
    status: ServicePackageStatus.ACTIVE,
    usedToday: 1,
    remainingToday: 1,
    items: [],
    ...over,
  }) as ICustomerServicePackage

describe('statusLook', () => {
  it('đang dùng màu thành công, còn lại xám', () => {
    expect(statusLook(ServicePackageStatus.ACTIVE, false).color).toBe(
      colors.success.solid,
    )
    expect(statusLook(ServicePackageStatus.EXPIRED, false).color).toBe(
      colors.gray[500],
    )
    expect(statusLook(ServicePackageStatus.USED_UP, true).color).toBe(
      colors.gray[400],
    )
  })

  it('trạng thái lạ ⇒ không văng, dùng nhãn hết hạn', () => {
    expect(statusLook('foo' as ServicePackageStatus, false).labelKey).toBe(
      'profile.servicePackage.status.expired',
    )
  })
})

describe('packageToRow', () => {
  it('tên, khoảng ngày, đã dùng / tổng, nhãn trạng thái; bấm trả gói', () => {
    const onPress = jest.fn()
    const p = pkg({ status: ServicePackageStatus.EXPIRED })
    const row = packageToRow(p, { isDark: false, t, onPress })
    expect(row.key).toBe('pk1')
    expect(row.title).toBe('Gói 39 ngày')
    expect(row.subtitle).toBe('01/12/2026 – 08/01/2027')
    expect(row.value).toBe(
      'profile.servicePackage.usedOfTotal{"used":13,"total":43}',
    )
    expect(row.caption).toBe('profile.servicePackage.status.expired')
    expect(row.captionColor).toBe(colors.gray[500])
    row.onPress()
    expect(onPress).toHaveBeenCalledWith(p)
  })
})

describe('groupUsagesByOrder / usageGroupToRow', () => {
  const usage = (
    over: Partial<IServicePackageUsage> = {},
  ): IServicePackageUsage => ({
    slug: 'u1',
    usageNumber: 5,
    unitPrice: 7000,
    originalAmount: 35000,
    usedAt: local(2026, 12, 20, 9, 5),
    orderSlug: 'ord-1',
    product: { slug: 'p', name: 'Cà phê sữa' },
    variant: { slug: 'v', size: { name: 'M' } },
    branch: { slug: 'b', name: 'Trend Q1' },
    ...over,
  })

  it('gộp các ly cùng đơn thành một dòng, giữ thứ tự mới nhất trước', () => {
    const groups = groupUsagesByOrder([
      usage({ slug: 'u6', usageNumber: 6 }),
      usage({ slug: 'u5', usageNumber: 5 }),
      usage({ slug: 'u4', usageNumber: 4, orderSlug: 'ord-0' }),
      usage({ slug: 'u3', usageNumber: 3, orderSlug: undefined }),
    ])
    expect(groups.map((g) => g.usages.map((u) => u.slug))).toEqual([
      ['u6', 'u5'],
      ['u4'],
      ['u3'],
    ])
    expect(groups.map((g) => g.key)).toEqual(['ord-1', 'ord-0', 'u3'])
  })

  it('dòng như Đơn hàng gần đây: tên món gộp ×số lượng, giờ · ngày · chi nhánh, tổng, "Ly a–b/N"', () => {
    const onPress = jest.fn()
    const [group] = groupUsagesByOrder([
      usage({ slug: 'u6', usageNumber: 6 }),
      usage({ slug: 'u5', usageNumber: 5 }),
      usage({
        slug: 'u4',
        usageNumber: 4,
        product: { slug: 'q', name: 'trà đào' },
        variant: undefined,
      }),
    ])
    const row = usageGroupToRow(group, {
      quantity: 43,
      isDark: false,
      t,
      onPress,
    })
    expect(row.key).toBe('ord-1')
    expect(row.title).toBe('Cà phê sữa · M ×2, Trà đào')
    expect(row.subtitle).toBe('09:05 · 20/12/2026 · Trend Q1')
    expect(row.value).toBe('21.000 đ')
    expect(row.caption).toBe(
      'profile.servicePackage.usageRange{"from":4,"to":6,"total":43}',
    )
    row.onPress()
    expect(onPress).toHaveBeenCalledWith('ord-1')
  })

  it('một ly: "Ly x/N"; thiếu tên món ⇒ nhãn chung; thiếu chi nhánh ⇒ giờ · ngày', () => {
    const [group] = groupUsagesByOrder([
      usage({ product: undefined, variant: undefined, branch: undefined }),
    ])
    const row = usageGroupToRow(group, {
      quantity: 43,
      isDark: false,
      t,
      onPress: jest.fn(),
    })
    expect(row.title).toBe('profile.servicePackage.drink')
    expect(row.subtitle).toBe('09:05 · 20/12/2026')
    expect(row.caption).toBe(
      'profile.servicePackage.usageNumber{"number":5,"total":43}',
    )
  })

  it('ly không gắn đơn: bấm không mở gì', () => {
    const onPress = jest.fn()
    const [group] = groupUsagesByOrder([usage({ orderSlug: undefined })])
    usageGroupToRow(group, {
      quantity: 43,
      isDark: false,
      t,
      onPress,
    }).onPress()
    expect(onPress).not.toHaveBeenCalled()
  })
})
