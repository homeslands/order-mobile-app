import { useMemo } from 'react'

import {
  ServicePackageFeature,
  ServicePackageStatus,
  SystemLockFeatureGroup,
} from '@/constants'
import { useGetSystemFeatureFlagsByGroup } from '@/hooks/use-feature-lock'
import { useMyServicePackages } from '@/hooks/use-service-package'
import { useUserStore } from '@/stores/user.store'
import { IFeatureLock } from '@/types'

function findFlag(
  list: IFeatureLock[] | undefined,
  name: string,
): IFeatureLock | undefined {
  for (const f of list ?? []) {
    if (f.name === name) return f
    const child = findFlag(f.children, name)
    if (child) return child
  }
  return undefined
}

/**
 * Khách có dùng được gói ngay bây giờ không: đã đăng nhập, có gói đang dùng
 * và cờ SERVICE_PACKAGE/USE không khoá. Chưa tải được cờ ⇒ coi như không khoá
 * (giống cờ ORDER ở use-order-type-options); BE vẫn chặn bằng mã 1010040.
 */
export function useServicePackageUse() {
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const { data: packages } = useMyServicePackages(userSlug)
  const { data: flagsResponse } = useGetSystemFeatureFlagsByGroup(
    SystemLockFeatureGroup.SERVICE_PACKAGE,
    { enabled: !!userSlug },
  )

  const pkg = useMemo(
    () => packages?.find((p) => p.status === ServicePackageStatus.ACTIVE),
    [packages],
  )
  const useLocked =
    findFlag(flagsResponse?.result, ServicePackageFeature.USE)?.isLocked ===
    true

  return { pkg, enabled: !!userSlug && !!pkg && !useLocked, useLocked }
}

/**
 * Cờ SERVICE_PACKAGE/SALE khoá thì ẩn mục "Gói đang bán" và thẻ đơn chờ.
 * Chưa tải được cờ ⇒ coi như không khoá; BE vẫn chặn khi tạo đơn.
 */
export function useServicePackageSale(): { saleLocked: boolean } {
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const { data: flagsResponse } = useGetSystemFeatureFlagsByGroup(
    SystemLockFeatureGroup.SERVICE_PACKAGE,
    { enabled: !!userSlug },
  )
  return {
    saleLocked:
      findFlag(flagsResponse?.result, ServicePackageFeature.SALE)?.isLocked ===
      true,
  }
}
