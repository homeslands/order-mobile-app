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
import type { IServicePackageOrder } from '@/types'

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

const SNAPSHOT_FIELDS = [
  'price',
  'unitPrice',
  'quantity',
  'durationDays',
  'dailyLimit',
] as const

/**
 * Gói mẫu của một đơn, để lấy mô tả và món áp dụng. BE không trả slug gói mẫu
 * trong đơn nên so tên và mọi thông số chụp lại; không khớp đúng một gói (đã
 * sửa, đã ngừng bán, trùng nhau) thì bỏ, thà thiếu còn hơn hiện nhầm món.
 */
export function useServicePackageOfOrder(
  order: IServicePackageOrder | undefined,
) {
  const { data } = useQuery({
    queryKey: [QUERYKEY.servicePackages, 'forSale'],
    queryFn: () =>
      getServicePackagesForSale({ page: 1, size: FOR_SALE_PAGE_SIZE }),
    enabled: order?.status === ServicePackageOrderStatus.PENDING,
    // Chỉ là phần thông tin thêm: lỗi thì ẩn, không báo
    meta: { skipGlobalError: true },
  })
  if (!order) return undefined
  const matches = data?.result.items.filter(
    (p) =>
      p.name === order.servicePackageName &&
      SNAPSHOT_FIELDS.every((field) => p[field] === order[field]),
  )
  return matches?.length === 1 ? matches[0] : undefined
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
