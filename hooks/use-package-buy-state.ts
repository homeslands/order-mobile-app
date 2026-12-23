import { useFocusEffect } from '@react-navigation/native'
import { focusManager } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef } from 'react'

import { ServicePackageStatus } from '@/constants'
import { useMyServicePackages } from '@/hooks/use-service-package'
import { usePendingServicePackageOrder } from '@/hooks/use-service-package-buy'
import { useServicePackageSale } from '@/hooks/use-service-package-use'
import { useUserStore } from '@/stores'

/**
 * Khách có mua gói được không, và đơn mua đang chờ. Dùng ở "Gói của tôi" và
 * màn "Mua gói". Chỉ được mua khi đã có danh sách gói, không có gói đang dùng
 * (BE 161103) và cờ SALE không khoá.
 */
export function usePackageBuyState(ready: boolean) {
  const userSlug = useUserStore((s) => s.userInfo?.slug)
  const {
    data: packages,
    isPending,
    isError,
    refetch,
  } = useMyServicePackages(ready ? userSlug : undefined)
  // BE: mỗi khách tối đa một gói đang dùng
  const active = useMemo(
    () => packages?.find((p) => p.status === ServicePackageStatus.ACTIVE),
    [packages],
  )

  const { saleLocked } = useServicePackageSale()
  const canBuy = ready && !!packages && !active && !saleLocked
  const {
    data: pending,
    isFetched: pendingFetched,
    refetch: refetchPending,
  } = usePendingServicePackageOrder(canBuy)
  const pendingOrder = canBuy ? pending : undefined

  // refetch() chạy cả truy vấn đang tắt, nên chỉ gọi khi được phép
  const refresh = useCallback(
    () => Promise.all([refetch(), canBuy ? refetchPending() : undefined]),
    [refetch, canBuy, refetchPending],
  )

  // Quay về từ màn mua / màn đơn: đơn QR mới tạo không làm mới truy vấn nào,
  // và đơn có thể đã hoàn tất — tải lại đơn chờ cùng danh sách gói. App trở
  // lại từ nền (vd. từ app ngân hàng) lúc màn đang mở cũng vậy
  const refocusRef = useRef<() => void>(() => {})
  useEffect(() => {
    refocusRef.current = () => {
      if (canBuy) void refresh()
    }
  }, [canBuy, refresh])
  const focusedOnceRef = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (focusedOnceRef.current) refocusRef.current()
      focusedOnceRef.current = true
      return focusManager.subscribe((focused) => {
        if (focused) refocusRef.current()
      })
    }, []),
  )

  return {
    packages,
    active,
    isLoading: !ready || (isPending && !isError),
    isError,
    saleLocked,
    canBuy,
    pendingOrder,
    /** Đã tra xong đơn chờ. Tải lại sau lỗi vẫn là true. */
    pendingFetched,
    refresh,
  }
}
