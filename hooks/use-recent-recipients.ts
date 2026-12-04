import { CardOrderStatus } from '@/constants/card-order.constant'
import { useCardOrders } from '@/hooks/use-card-order'

/**
 * Trang đầu các đơn đã trả của khách — nguồn cho "người nhận gần đây". Lọc
 * bằng pickRecentRecipients ở nơi dùng (danh sách loại trừ đổi theo người
 * nhận đang soạn).
 */
export function useRecentRecipients(
  customerSlug: string | undefined,
  enabled: boolean,
) {
  const { data } = useCardOrders(
    {
      customerSlug,
      status: CardOrderStatus.COMPLETED,
      page: 1,
      size: 20,
    },
    { enabled: enabled && !!customerSlug },
  )
  return { orders: data?.items }
}
