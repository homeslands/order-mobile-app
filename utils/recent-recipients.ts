/**
 * Người nhận gần đây cho sheet thêm người nhận (spec 5.3): lấy từ người nhận
 * của các đơn tặng (GIFT) đã trả, mới trước, bỏ trùng theo số, bỏ người đã có
 * trong danh sách đang soạn.
 */
import { GiftCardType } from '@/constants/gift-card.constant'
import type { ICardOrderResponse } from '@/types'
import {
  cleanPersonName,
  normalizeCardOrderStatus,
} from '@/utils/card-order-display'
import { normalizePhone } from '@/utils/recipient-display'

export interface RecentRecipient {
  recipientSlug: string
  name: string
  phone: string
}

type OrderLike = Pick<
  ICardOrderResponse,
  'type' | 'status' | 'paymentStatus' | 'receipients'
>

export function pickRecentRecipients(
  orders: readonly OrderLike[],
  excludePhones: readonly string[],
  max = 5,
): RecentRecipient[] {
  const seen = new Set(excludePhones.map(normalizePhone))
  const out: RecentRecipient[] = []
  for (const order of orders) {
    if (order.type !== GiftCardType.GIFT) continue
    if (
      normalizeCardOrderStatus(order.status || order.paymentStatus) !==
      'COMPLETED'
    ) {
      continue
    }
    for (const r of order.receipients ?? []) {
      const phone = normalizePhone(r.phone ?? '')
      if (!r.recipientSlug || !phone || seen.has(phone)) continue
      seen.add(phone)
      out.push({
        recipientSlug: r.recipientSlug,
        name: cleanPersonName(r.name),
        phone,
      })
      if (out.length >= max) return out
    }
  }
  return out
}
