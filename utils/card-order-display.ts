/**
 * Hiển thị đơn mua thẻ quà — gom về một chỗ vì BE trả trạng thái lẫn hoa /
 * thường ("pending", "PENDING", "fail") và tên có thể đã lưu "null …".
 */
import type { TFunction } from 'i18next'

import { GiftCardType } from '@/constants'
import type { ICardOrderResponse } from '@/types'

import { formatPoints } from './formatCurrency'

export type CardOrderStatusKind =
  | 'PENDING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'UNKNOWN'

export function normalizeCardOrderStatus(
  status: string | null | undefined,
): CardOrderStatusKind {
  switch ((status ?? '').toUpperCase()) {
    case 'PENDING':
      return 'PENDING'
    case 'COMPLETED':
    case 'PAID':
      return 'COMPLETED'
    case 'FAIL':
    case 'FAILED':
      return 'FAILED'
    case 'CANCELLED':
      return 'CANCELLED'
    default:
      return 'UNKNOWN'
  }
}

export const isCardOrderPending = (status: string | null | undefined) =>
  normalizeCardOrderStatus(status) === 'PENDING'

/** Huỷ / thất bại — tiền chưa bị trừ. */
export function isCardOrderUncharged(status: string | null | undefined) {
  const s = normalizeCardOrderStatus(status)
  return s === 'FAILED' || s === 'CANCELLED'
}

/** Dấu trừ chỉ khi đã trả — đơn chờ / huỷ / thất bại chưa trừ tiền. */
export const cardOrderAmountSign = (status: string | null | undefined) =>
  normalizeCardOrderStatus(status) === 'COMPLETED' ? '-' : ''

/** Đơn tặng đã trả — xu đã vào ví người nhận nên mới báo. */
export function canNotifyRecipients(
  order: Pick<ICardOrderResponse, 'type' | 'paymentStatus'>,
): boolean {
  return (
    (order.type ?? '').toUpperCase() === GiftCardType.GIFT &&
    normalizeCardOrderStatus(order.paymentStatus) === 'COMPLETED'
  )
}

/** Bỏ token "null" / "undefined" (ghép tên thiếu họ / tên ở BE hoặc form). */
export function cleanPersonName(name: string | null | undefined): string {
  return (name ?? '')
    .split(/\s+/)
    .filter((w) => w && w !== 'null' && w !== 'undefined')
    .join(' ')
}

/** Tên để hiện / đưa vào tin nhắn — tên trống ("null null") thì dùng số điện thoại. */
export function personLabel(
  name: string | null | undefined,
  phone: string | null | undefined,
): string {
  return cleanPersonName(name) || (phone ?? '').trim()
}

/** Tin nhắn soạn sẵn để người tặng tự báo người nhận (BE không gửi SMS). */
export function buildGiftNotifyMessage(
  p: { senderName: string; coins: number; message?: string | null },
  t: TFunction,
): string {
  const base = t('orderDetail.notifyMessage', {
    sender: p.senderName,
    coins: formatPoints(p.coins),
  })
  const note = p.message?.trim()
  return note
    ? `${base}\n${t('orderDetail.notifyMessageNote', { message: note })}`
    : base
}
