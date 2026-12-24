import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { getMyServicePackages, getMyServicePackageUsages } from '@/api'
import { QUERYKEY } from '@/constants'

/**
 * Danh sách gói tải một lần: mỗi lúc khách chỉ có một gói đang dùng, gói kéo
 * dài cả tháng ⇒ vài gói mỗi năm. Màn chi tiết đọc gói từ cùng query này.
 */
export const SERVICE_PACKAGE_LIST_SIZE = 100
const USAGE_PAGE_SIZE = 20

/** Các gói khách đã mua, mới nhất trước. Key gắn tài khoản (dọn khi đăng xuất). */
export function useMyServicePackages(userSlug: string | undefined) {
  return useQuery({
    queryKey: [QUERYKEY.servicePackages, 'mine', userSlug],
    queryFn: () =>
      getMyServicePackages({ page: 1, size: SERVICE_PACKAGE_LIST_SIZE }),
    select: (data) => data.result.items,
    enabled: !!userSlug,
  })
}

/** Từng ly đã dùng của một gói, 20 dòng mỗi trang. */
export function useServicePackageUsagesInfinite(
  userSlug: string | undefined,
  packageSlug: string | undefined,
) {
  return useInfiniteQuery({
    queryKey: [QUERYKEY.servicePackages, 'usages', userSlug, packageSlug],
    queryFn: ({ pageParam }) =>
      getMyServicePackageUsages({
        slug: packageSlug!,
        page: pageParam,
        size: USAGE_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.result.hasNext ? allPages.length + 1 : undefined,
    enabled: !!userSlug && !!packageSlug,
  })
}
