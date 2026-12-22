/**
 * Giỏ gói lưu từ trước có thể không còn dùng được: gói không còn, hết hạn, hết
 * ly, hoặc hôm nay đã dùng đủ ly. Mở giỏ ⇒ dọn giỏ và báo lý do.
 *
 * Chỉ xét khi danh sách gói đã tải xong và không đang tải lại (dữ liệu cache cũ
 * có thể sai, vd. remainingToday của hôm qua): mạng chậm / lỗi không được xoá
 * giỏ của khách. Cờ USE khoá không dọn giỏ — chỉ chặn trả bằng gói.
 */
import { useEffect } from 'react'

import { ServicePackageStatus } from '@/constants/service-package.constant'
import { useMyServicePackages } from '@/hooks/use-service-package'
import { currentCartKind } from '@/lib/cart-kind-guard'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import { useUserStore } from '@/stores/user.store'
import type { ICustomerServicePackage } from '@/types/service-package.type'
import { showToast } from '@/utils/toast'

/** Khoá toast vì sao giỏ gói không dùng được nữa; `null` = vẫn dùng được. */
function staleReason(
  packages: ICustomerServicePackage[] | undefined,
  slug: string,
): string | null {
  const pkg = packages?.find((p) => p.slug === slug)
  if (!pkg) return 'toast.servicePackageNotFound'
  if (pkg.status === ServicePackageStatus.EXPIRED)
    return 'toast.servicePackage.expired'
  if (pkg.status !== ServicePackageStatus.ACTIVE)
    return 'toast.servicePackage.outOfQuantity'
  if (pkg.remainingToday === 0) return 'toast.servicePackage.dailyLimitReached'
  return null
}

export function useStalePackageCart(): void {
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const cartPackageSlug = useOrderFlowStore((s) =>
    currentCartKind(s.orderingData) === 'package'
      ? s.orderingData?.servicePackageSlug
      : undefined,
  )
  const {
    data: packages,
    isSuccess,
    isFetching,
  } = useMyServicePackages(userSlug)

  useEffect(() => {
    if (!cartPackageSlug || !isSuccess || isFetching) return
    const reason = staleReason(packages, cartPackageSlug)
    if (!reason) return
    // Dọn giỏ ⇒ cartPackageSlug về undefined ⇒ lần chạy sau dừng ngay: mỗi
    // giỏ cũ chỉ báo một lần.
    useOrderFlowStore.getState().clearOrderingData()
    showToast(reason, 'warning')
  }, [cartPackageSlug, isSuccess, isFetching, packages])
}
