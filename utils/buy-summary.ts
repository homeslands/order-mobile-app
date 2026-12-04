/**
 * Tóm tắt đơn đang soạn ở màn Nạp xu / Tặng xu — chân màn và sheet xác nhận
 * dùng chung (spec 5.3).
 */
export type BuyIntent = 'self' | 'gift'
export type GiftMethod = 'wallet' | 'code'

export interface BuySummary {
  key: 'self' | 'wallet' | 'code'
  total: number
  cards: number
  /** Xu vào ví khi nạp cho mình. */
  coins?: number
  /** Số người nhận khi tặng vào ví. */
  people?: number
}

export function buySummary(input: {
  intent: BuyIntent
  method: GiftMethod
  card?: { price: number; point: number }
  qty: number
  recipients: { quantity: number }[]
}): BuySummary {
  const price = input.card?.price ?? 0
  if (input.intent === 'self') {
    return {
      key: 'self',
      total: price * input.qty,
      cards: input.qty,
      coins: (input.card?.point ?? 0) * input.qty,
    }
  }
  if (input.method === 'wallet') {
    const cards = input.recipients.reduce((sum, r) => sum + r.quantity, 0)
    return {
      key: 'wallet',
      total: price * cards,
      cards,
      people: input.recipients.length,
    }
  }
  return { key: 'code', total: price * input.qty, cards: input.qty }
}
