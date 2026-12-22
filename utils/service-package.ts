/** Gói của tôi — ngày dùng cuối, số ngày còn lại, nhãn món. */
import dayjs, { type Dayjs } from 'dayjs'

import type { IServicePackageItem } from '@/types'

/** Định dạng ngày hiển thị của gói. */
export const SERVICE_PACKAGE_DATE = 'DD/MM/YYYY'

/** BE: hết hạn *từ* endAt (00:00 ngày sau) ⇒ ngày dùng cuối là ngay trước đó. */
export function lastUsableDay(endAt: string): Dayjs {
  return dayjs(endAt).subtract(1, 'millisecond')
}

/** Số ngày còn dùng được, tính cả hôm nay; 0 khi đã qua ngày dùng cuối. */
export function daysLeft(endAt: string, now: Date = new Date()): number {
  const last = lastUsableDay(endAt).startOf('day')
  const diff = last.diff(dayjs(now).startOf('day'), 'day') + 1
  return Math.max(0, diff)
}

/** "Tên món · size" — phần nào thiếu thì bỏ. */
export function itemLabel(
  item: Pick<IServicePackageItem, 'product' | 'variant'>,
): string {
  return [item.product?.name, item.variant?.size?.name]
    .filter(Boolean)
    .join(' · ')
}
