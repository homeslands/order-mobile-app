/**
 * Ví xu (tab "Thẻ quà"): chọn đơn mua thẻ đang chờ thanh toán để nổi banner.
 * Thời hạn 15 phút tính từ orderDate — như màn thanh toán và BE.
 */
import type { ICardOrderResponse } from '@/types'
import { isCardOrderPending } from '@/utils/card-order-display'

export const CARD_ORDER_PAY_WINDOW_MS = 15 * 60_000

type PendingCandidate = Pick<
  ICardOrderResponse,
  | 'slug'
  | 'status'
  | 'paymentStatus'
  | 'orderDate'
  | 'cardTitle'
  | 'cardPoint'
  | 'cardImage'
>

export interface PendingOrderPick<
  T extends PendingCandidate = PendingCandidate,
> {
  order: T
  remainingMs: number
  /** Số đơn chờ còn hạn khác — "và N đơn khác". */
  others: number
}

/**
 * Đơn chờ còn hạn hết hạn sớm nhất. Bỏ đơn quá 15 phút dù BE chưa đổi trạng
 * thái — không mời khách trả đơn đã chết. Trạng thái của đơn nằm ở `status`;
 * `paymentStatus` (của lần thanh toán) dùng khi `status` trống.
 */
export function pickPendingOrder<T extends PendingCandidate>(
  orders: readonly T[],
  now: number,
): PendingOrderPick<T> | null {
  const alive: { order: T; remainingMs: number }[] = []
  for (const order of orders) {
    if (!isCardOrderPending(order.status || order.paymentStatus)) continue
    const start = Date.parse(order.orderDate)
    if (Number.isNaN(start)) continue
    const remainingMs = start + CARD_ORDER_PAY_WINDOW_MS - now
    if (remainingMs > 0) alive.push({ order, remainingMs })
  }
  if (alive.length === 0) return null
  alive.sort((a, b) => a.remainingMs - b.remainingMs)
  return { ...alive[0], others: alive.length - 1 }
}

/** Thời gian còn lại dạng m:ss, làm tròn lên giây; hết giờ → 0:00. */
export function formatRemaining(ms: number): string {
  const sec = ms > 0 ? Math.ceil(ms / 1000) : 0
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}
