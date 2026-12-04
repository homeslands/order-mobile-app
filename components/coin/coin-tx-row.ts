/**
 * Giao dịch xu → một dòng danh sách dùng chung (RecentListRow): chấm icon
 * xanh / đỏ theo nhận / dùng, nhãn theo loại (mô tả BE khi loại lạ), giờ ·
 * ngày, số xu có dấu. Dùng ở "Giao dịch gần đây" (tab ví) và ví xu đầy đủ.
 */
import dayjs from 'dayjs'
import { TrendingDown, TrendingUp } from 'lucide-react-native'

import type { RecentListRow } from '@/components/ui/recent-list-section'
import { colors } from '@/constants'
import { PointTransactionType } from '@/constants/transaction.constant'
import type { IPointTransaction } from '@/types'
import { coinTxLabelKey } from '@/utils/coin-transaction-label'
import { formatPoints } from '@/utils/format'

/** Icon, dấu, màu theo nhận / dùng xu — dòng danh sách và sheet chi tiết. */
export function coinTxLook(type: string, isDark: boolean) {
  const isIn = type === PointTransactionType.IN
  return {
    Icon: isIn ? TrendingUp : TrendingDown,
    sign: isIn ? '+' : '−',
    color: isIn
      ? isDark
        ? colors.success.dark
        : colors.success.solid
      : isDark
        ? colors.destructive.dark
        : colors.destructive.light,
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
  const { Icon, sign, color } = coinTxLook(item.type, opts.isDark)
  const key = coinTxLabelKey(item)
  const when = item.createdAt ? dayjs(item.createdAt) : null
  return {
    key: item.slug,
    Icon,
    iconColor: color,
    title: key ? opts.t(key) : item.desc,
    subtitle: when?.isValid() ? when.format('HH:mm · DD/MM/YYYY') : undefined,
    value: `${sign}${formatPoints(Math.abs(item.points))}`,
    valueColor: color,
    onPress: () => opts.onPress(item),
  }
}
