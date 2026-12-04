/**
 * Đăng xuất dùng chung cho màn (tab Tài khoản, màn đăng ký): lõi `endSession`
 * (chờ gỡ FCM tối đa 3s) rồi về Trang chủ + toast.
 */
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouter } from 'expo-router'

import { endSession } from '@/lib/end-session'
import { showToast } from '@/utils'

export function useLogout() {
  const router = useRouter()
  const { t: tToast } = useTranslation('toast')

  return useCallback(async () => {
    await endSession({ awaitFcm: true })
    router.replace('/(tabs)/home' as never)
    showToast(tToast('logoutSuccess', 'Đăng xuất thành công'))
  }, [router, tToast])
}
