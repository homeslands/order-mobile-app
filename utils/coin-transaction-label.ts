/**
 * Nhãn ngắn của giao dịch xu theo loại — dùng chung cho thẻ giao dịch (ví xu)
 * và khối giao dịch gần đây ở tab. Mô tả của BE (luôn tiếng Việt, số kiểu
 * "88,000", lặp đúng số xu ngay dưới) chỉ hiện ở sheet chi tiết.
 */
import {
  PointTransactionObjectType,
  PointTransactionType,
} from '@/constants/transaction.constant'
import type { IPointTransaction } from '@/types'

const TX_LABEL_KEY: Record<string, string> = {
  [`${PointTransactionType.OUT}:${PointTransactionObjectType.ORDER}`]:
    'profile.coin.txLabel.orderPayment',
  [`${PointTransactionType.IN}:${PointTransactionObjectType.GIFT_CARD}`]:
    'profile.coin.txLabel.giftCardRedeem',
  [`${PointTransactionType.IN}:${PointTransactionObjectType.CARD_ORDER}`]:
    'profile.coin.txLabel.cardOrderTopUp',
  [`${PointTransactionType.IN}:${PointTransactionObjectType.CAMPAIGN}`]:
    'profile.coin.txLabel.campaign',
}

/** Key i18n (namespace profile) theo loại giao dịch; null = loại lạ. */
export function coinTxLabelKey(
  item: Pick<IPointTransaction, 'type' | 'objectType'>,
): string | null {
  return TX_LABEL_KEY[`${item.type}:${item.objectType}`] ?? null
}
