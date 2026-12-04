/**
 * Giao dịch điểm tích luỹ → một dòng danh sách dùng chung (RecentListRow),
 * cùng kiểu với giao dịch xu: chấm icon theo loại (tích luỹ xanh, sử dụng đỏ,
 * tạm giữ xám, hoàn lại vàng), nhãn loại, giờ · ngày, số điểm có dấu; đang
 * chờ xử lý thì ghi chú dưới số điểm.
 */
import dayjs from 'dayjs'
import { Clock, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react-native'

import type { RecentListRow } from '@/components/ui/recent-list-section'
import { colors } from '@/constants'
import {
  LoyaltyPointHistoryType,
  LoyaltyPointTransactionStatus,
} from '@/constants/loyalty-point.constant'
import type { ILoyaltyPointHistory } from '@/types'
import { formatPoints } from '@/utils/format'

const LABEL_KEY: Record<string, string> = {
  [LoyaltyPointHistoryType.ADD]: 'profile.points.add',
  [LoyaltyPointHistoryType.USE]: 'profile.points.use',
  [LoyaltyPointHistoryType.RESERVE]: 'profile.points.reserve',
  [LoyaltyPointHistoryType.REFUND]: 'profile.points.refund',
}

/** Icon, dấu, màu theo loại giao dịch điểm — dòng danh sách và sheet chi tiết. */
export function loyaltyTxLook(type: string, isDark: boolean) {
  switch (type) {
    case LoyaltyPointHistoryType.USE:
      return {
        Icon: TrendingDown,
        sign: '−',
        color: isDark ? colors.destructive.dark : colors.destructive.light,
      }
    case LoyaltyPointHistoryType.RESERVE:
      return {
        Icon: Clock,
        sign: '−',
        color: isDark ? colors.gray[400] : colors.gray[500],
      }
    case LoyaltyPointHistoryType.REFUND:
      return {
        Icon: RefreshCw,
        sign: '+',
        color: isDark ? colors.warning.dark : colors.warning.solid,
      }
    default:
      return {
        Icon: TrendingUp,
        sign: '+',
        color: isDark ? colors.success.dark : colors.success.solid,
      }
  }
}

export function loyaltyTxToRow(
  item: ILoyaltyPointHistory,
  opts: {
    isDark: boolean
    /** t của namespace profile. */
    t: (key: string) => string
    onPress: (item: ILoyaltyPointHistory) => void
  },
): RecentListRow {
  const { Icon, sign, color } = loyaltyTxLook(item.type, opts.isDark)
  const key = LABEL_KEY[item.type]
  const when = item.date ? dayjs(item.date) : null
  return {
    key: item.slug ?? item.id,
    Icon,
    iconColor: color,
    title: key ? opts.t(key) : item.type,
    subtitle: when?.isValid() ? when.format('HH:mm · DD/MM/YYYY') : undefined,
    value: `${sign}${formatPoints(Math.abs(item.points))}`,
    valueColor: color,
    caption:
      item.status === LoyaltyPointTransactionStatus.PENDING
        ? opts.t('profile.points.pendingStatus')
        : undefined,
    onPress: () => opts.onPress(item),
  }
}
