/**
 * Giới hạn mua xu theo chính sách MAX_BALANCE của BE (GET /coin-policy) —
 * thay trần 5.000.000đ viết cứng. BE chặn khi số xu hiện có + xu mới vượt
 * giá trị chính sách (chính sách có thể đang tắt); app chặn trước để khách
 * không tạo đơn rồi mới bị từ chối.
 */
import { CoinPolicyConstants } from '@/constants/coin-policy.constant'
import type { ICoinPolicy } from '@/types'

/** Trần bộ đếm khi không có giới hạn — chống gõ nhầm, không phải luật BE. */
export const QTY_HARD_CAP = 99

/** Số dư tối đa đang áp dụng; null = không giới hạn (tắt / không có / hỏng). */
export function maxBalanceFromPolicies(
  policies: Pick<ICoinPolicy, 'key' | 'value' | 'isActive'>[] | undefined,
): number | null {
  const p = policies?.find((x) => x.key === CoinPolicyConstants.MAX_BALANCE)
  if (!p?.isActive) return null
  const n = Number(p.value)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Số thẻ tối đa khi nạp cho mình: số dư + xu mua ≤ trần. */
export function maxSelfQuantity(
  cardPoint: number,
  balance: number | undefined,
  maxBalance: number | null,
  hardCap = QTY_HARD_CAP,
): number {
  if (maxBalance === null || balance === undefined || cardPoint <= 0) {
    return hardCap
  }
  const room = Math.floor((maxBalance - balance) / cardPoint)
  return Math.max(0, Math.min(hardCap, room))
}
