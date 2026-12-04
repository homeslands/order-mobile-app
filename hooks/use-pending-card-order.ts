/**
 * Đơn mua thẻ đang chờ thanh toán (đơn hết hạn sớm nhất + số đơn chờ) — dùng
 * chung tab Thẻ quà và Trang chủ.
 *
 * Mốc giờ = max(mốc đặt lúc vào màn / làm mới / hết giờ, lúc dữ liệu về) —
 * không đọc giờ trong lúc render, và không đếm dư quá độ cũ của dữ liệu.
 */
import { useCallback, useMemo, useState } from 'react'

import { CardOrderStatus } from '@/constants/card-order.constant'
import { useCardOrders } from '@/hooks/use-card-order'
import { pickPendingOrder } from '@/utils/wallet-tab'

export function usePendingCardOrder(
  customerSlug: string | undefined,
  enabled: boolean,
) {
  const query = useCardOrders(
    {
      customerSlug,
      status: CardOrderStatus.PENDING,
      page: 1,
      size: 10,
    },
    { enabled },
  )
  const [clock, setClock] = useState(() => Date.now())
  const now = Math.max(clock, query.dataUpdatedAt ?? 0)
  const items = query.data?.items
  const pick = useMemo(() => pickPendingOrder(items ?? [], now), [items, now])

  const { refetch } = query
  /** Đặt lại mốc giờ — gọi khi vào lại màn / kéo làm mới. */
  const markNow = useCallback(() => setClock(Date.now()), [])
  /** Đơn đang hiện vừa hết giờ — đặt lại mốc và tải lại danh sách. */
  const handleExpire = useCallback(() => {
    setClock(Date.now())
    void refetch()
  }, [refetch])

  return {
    pick,
    pendingCount: pick ? pick.others + 1 : 0,
    isError: query.isError,
    hasData: !!query.data,
    refetch,
    markNow,
    handleExpire,
  }
}
