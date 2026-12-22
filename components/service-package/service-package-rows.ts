/**
 * Gói của tôi → dòng danh sách dùng chung (RecentListRow): gói trước đây và
 * lịch sử dùng (mỗi đơn một dòng). Cùng kiểu dòng với Đơn hàng gần đây ở Home.
 */
import dayjs from 'dayjs'
import { CupSoda, Package } from 'lucide-react-native'

import type { RecentListRow } from '@/components/ui/recent-list-section'
import { colors } from '@/constants/colors.constant'
import { ServicePackageStatus } from '@/constants/service-package.constant'
import type { ICustomerServicePackage, IServicePackageUsage } from '@/types'
import { formatCurrency } from '@/utils/format'
import {
  itemLabel,
  lastUsableDay,
  SERVICE_PACKAGE_DATE as DATE,
} from '@/utils/service-package'

type T = (key: string, opts?: Record<string, unknown>) => string

/** Nhãn và màu trạng thái — đang dùng xanh, hết hạn / dùng hết xám. */
export function statusLook(status: ServicePackageStatus, isDark: boolean) {
  const muted = isDark ? colors.gray[400] : colors.gray[500]
  switch (status) {
    case ServicePackageStatus.ACTIVE:
      return {
        labelKey: 'profile.servicePackage.status.active',
        color: isDark ? colors.success.dark : colors.success.solid,
      }
    case ServicePackageStatus.USED_UP:
      return { labelKey: 'profile.servicePackage.status.usedUp', color: muted }
    default:
      return { labelKey: 'profile.servicePackage.status.expired', color: muted }
  }
}

/** Dòng "Gói trước đây": tên, khoảng ngày dùng, đã dùng / tổng, trạng thái. */
export function packageToRow(
  item: ICustomerServicePackage,
  opts: {
    isDark: boolean
    /** t của namespace profile. */
    t: T
    onPress: (item: ICustomerServicePackage) => void
  },
): RecentListRow {
  const { labelKey, color } = statusLook(item.status, opts.isDark)
  return {
    key: item.slug,
    Icon: Package,
    title: item.name,
    subtitle: `${dayjs(item.startAt).format(DATE)} – ${lastUsableDay(item.endAt).format(DATE)}`,
    value: opts.t('profile.servicePackage.usedOfTotal', {
      used: item.usedQuantity,
      total: item.quantity,
    }),
    valueColor: opts.isDark ? colors.foreground.dark : colors.foreground.light,
    caption: opts.t(labelKey),
    captionColor: color,
    onPress: () => opts.onPress(item),
  }
}

/** Các ly cùng một đơn (key = orderSlug; ly không gắn đơn đứng riêng). */
export interface ServicePackageUsageGroup {
  key: string
  orderSlug?: string
  /** Mới nhất trước, như BE trả. */
  usages: IServicePackageUsage[]
}

/** Gộp ly theo đơn, giữ thứ tự xuất hiện (mới nhất trước). */
export function groupUsagesByOrder(
  usages: IServicePackageUsage[],
): ServicePackageUsageGroup[] {
  const groups = new Map<string, ServicePackageUsageGroup>()
  for (const usage of usages) {
    const key = usage.orderSlug ?? usage.slug
    const group = groups.get(key)
    if (group) group.usages.push(usage)
    else groups.set(key, { key, orderSlug: usage.orderSlug, usages: [usage] })
  }
  return [...groups.values()]
}

const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/**
 * Dòng lịch sử, cùng dáng "Đơn hàng gần đây" ở Home: tên món gộp (×số
 * lượng), giờ · ngày · chi nhánh, tổng giá trị các ly và số ly "Ly x/N"
 * (nhiều ly: "Ly a–b/N"). Bấm mở đơn.
 */
export function usageGroupToRow(
  group: ServicePackageUsageGroup,
  opts: {
    /** Tổng số ly của gói (N). */
    quantity: number
    isDark: boolean
    t: T
    onPress: (orderSlug: string) => void
  },
): RecentListRow {
  const { usages } = group
  const latest = usages[0]
  const when = dayjs(latest.usedAt)
  const subtitle = [
    when.isValid() ? when.format(`HH:mm · ${DATE}`) : undefined,
    latest.branch?.name,
  ]
    .filter(Boolean)
    .join(' · ')

  // Đếm từng món theo thứ tự gặp: "Cà phê sữa · M ×2, Trà đào"
  const counts = new Map<string, number>()
  for (const usage of usages) {
    const label = capFirst(itemLabel(usage))
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const title = [...counts]
    .map(([label, n]) => (n > 1 ? `${label} ×${n}` : label))
    .join(', ')

  const numbers = usages.map((u) => u.usageNumber)
  const from = Math.min(...numbers)
  const to = Math.max(...numbers)
  const caption =
    from === to
      ? opts.t('profile.servicePackage.usageNumber', {
          number: from,
          total: opts.quantity,
        })
      : opts.t('profile.servicePackage.usageRange', {
          from,
          to,
          total: opts.quantity,
        })

  return {
    key: group.key,
    Icon: CupSoda,
    title: title || opts.t('profile.servicePackage.drink'),
    subtitle: subtitle || undefined,
    value: formatCurrency(usages.reduce((sum, u) => sum + u.unitPrice, 0)),
    valueColor: opts.isDark ? colors.foreground.dark : colors.foreground.light,
    caption,
    captionColor: opts.isDark ? colors.gray[400] : colors.gray[500],
    onPress: () => {
      if (group.orderSlug) opts.onPress(group.orderSlug)
    },
  }
}
