/**
 * Gói của tôi → dòng danh sách dùng chung (RecentListRow): gói trước đây và
 * từng ly đã dùng. Cùng kiểu dòng với giao dịch xu / điểm.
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

/** Dòng lịch sử: món · size, giờ · ngày · chi nhánh, giá gói và "Ly x/N". */
export function usageToRow(
  item: IServicePackageUsage,
  opts: {
    /** Tổng số ly của gói (N). */
    quantity: number
    isDark: boolean
    t: T
    onPress: (item: IServicePackageUsage) => void
  },
): RecentListRow {
  const when = dayjs(item.usedAt)
  const subtitle = [
    when.isValid() ? when.format(`HH:mm · ${DATE}`) : undefined,
    item.branch?.name,
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    key: item.slug,
    Icon: CupSoda,
    title: itemLabel(item) || opts.t('profile.servicePackage.drink'),
    subtitle: subtitle || undefined,
    value: formatCurrency(item.unitPrice),
    valueColor: opts.isDark ? colors.foreground.dark : colors.foreground.light,
    caption: opts.t('profile.servicePackage.usageNumber', {
      number: item.usageNumber,
      total: opts.quantity,
    }),
    captionColor: opts.isDark ? colors.gray[400] : colors.gray[500],
    onPress: () => opts.onPress(item),
  }
}
