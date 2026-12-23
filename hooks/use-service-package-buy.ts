import { useQuery } from '@tanstack/react-query'

import {
  getMyServicePackageOrder,
  getMyServicePackageOrders,
  getServicePackagesForSale,
  getServicePackageTemplate,
} from '@/api'
import { QUERYKEY } from '@/constants'
import { useUserStore } from '@/stores/user.store'
import { ServicePackageOrderStatus } from '@/types'

const FOR_SALE_PAGE_SIZE = 20

/** Gói mẫu không còn / đã ngừng bán. */
export const TEMPLATE_GONE_CODES = [161001, 161007]

/** Gói mẫu đang bán. Chỉ tải khi `enabled` và khách đã đăng nhập. */
export function useServicePackagesForSale(enabled: boolean) {
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  return useQuery({
    queryKey: [QUERYKEY.servicePackages, 'forSale'],
    queryFn: () =>
      getServicePackagesForSale({ page: 1, size: FOR_SALE_PAGE_SIZE }),
    select: (data) => data.result.items,
    enabled: enabled && !!userSlug,
  })
}

export function useServicePackageTemplate(slug: string | undefined) {
  return useQuery({
    queryKey: [QUERYKEY.servicePackages, 'template', slug],
    queryFn: () => getServicePackageTemplate(slug!),
    select: (data) => data.result,
    enabled: !!slug,
    // Gói không còn bán: màn mua tự báo rồi quay lại, để chỉ có một toast
    meta: { skipGlobalErrorCodes: TEMPLATE_GONE_CODES },
  })
}

/** Đơn mua gói đang chờ thanh toán của khách (nếu có). Key gắn tài khoản. */
export function usePendingServicePackageOrder(enabled: boolean) {
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  return useQuery({
    queryKey: [QUERYKEY.servicePackages, 'orders', 'pending', userSlug],
    queryFn: () =>
      getMyServicePackageOrders({
        status: ServicePackageOrderStatus.PENDING,
        page: 1,
        size: 1,
      }),
    select: (data) => data.result.items[0] ?? null,
    enabled: enabled && !!userSlug,
  })
}

/** Một đơn mua gói; trả cả query để nơi gọi dùng `refetch`. */
export function useServicePackageOrder(slug: string | undefined) {
  return useQuery({
    queryKey: [QUERYKEY.servicePackages, 'order', slug],
    queryFn: () => getMyServicePackageOrder(slug!),
    select: (data) => data.result,
    enabled: !!slug,
    // Về từ app ngân hàng: hỏi lại ngay, không chờ nhịp kiểm tra định kỳ
    refetchOnWindowFocus: 'always',
  })
}
