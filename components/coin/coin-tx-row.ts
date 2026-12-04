/**
 * Giao dịch xu → một dòng danh sách dùng chung (RecentListRow): icon theo
 * nguồn (đơn hàng, thẻ quà, đơn mua thẻ, khuyến mãi), nhãn theo loại (mô tả BE
 * khi loại lạ), giờ · ngày, số xu có dấu — chỉ tiền vào màu xanh, tiền ra màu
 * chữ thường (kiểu ví / ngân hàng; đỏ để dành cho lỗi). Dùng ở "Giao dịch gần
 * đây" (Trang chủ, tab ví), ví xu đầy đủ và sheet chi tiết.
 */
import dayjs from 'dayjs'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coffee,
  Gift,
  Sparkles,
  Wallet,
} from 'lucide-react-native'

import type { RecentListRow } from '@/components/ui/recent-list-section'
import { colors } from '@/constants'
import {
  PointTransactionObjectType,
  PointTransactionType,
} from '@/constants/transaction.constant'
import type { IPointTransaction } from '@/types'
import { coinTxLabelKey } from '@/utils/coin-transaction-label'
import { formatPoints } from '@/utils/format'

const SOURCE_ICON: Record<string, RecentListRow['Icon']> = {
  [PointTransactionObjectType.ORDER]: Coffee,
  [PointTransactionObjectType.GIFT_CARD]: Gift,
  [PointTransactionObjectType.CARD_ORDER]: Wallet,
  [PointTransactionObjectType.CAMPAIGN]: Sparkles,
}

/** Icon (theo nguồn), dấu, màu số — dòng danh sách và sheet chi tiết. */
export function coinTxLook(
  tx: { type: string; objectType?: string },
  isDark: boolean,
) {
  const isIn = tx.type === PointTransactionType.IN
  return {
    Icon:
      (tx.objectType && SOURCE_ICON[tx.objectType]) ||
      (isIn ? ArrowDownLeft : ArrowUpRight),
    sign: isIn ? '+' : '−',
    color: isIn
      ? isDark
        ? colors.success.dark
        : colors.success.solid
      : isDark
        ? colors.foreground.dark
        : colors.foreground.light,
  }
}

export function coinTxToRow(
  item: IPointTransaction,
  opts: {
    isDark: boolean
    /** t của namespace profile. */
    t: (key: string) => string
    onPress: (item: IPointTransaction) => void
  },
): RecentListRow {
  const { Icon, sign, color } = coinTxLook(item, opts.isDark)
  const key = coinTxLabelKey(item)
  const when = item.createdAt ? dayjs(item.createdAt) : null
  return {
    key: item.slug,
    Icon,
    title: key ? opts.t(key) : item.desc,
    subtitle: when?.isValid() ? when.format('HH:mm · DD/MM/YYYY') : undefined,
    value: `${sign}${formatPoints(Math.abs(item.points))}`,
    valueColor: color,
    onPress: () => opts.onPress(item),
  }
}
