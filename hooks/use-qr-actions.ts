/**
 * Ba lối vào QR (Mã định danh, Trả bằng xu, Quét trả) ở tấm nút quầy Trang
 * chủ. (Sheet chọn QR ở tab Tài khoản đã bỏ — Trang chủ có sẵn ba lối.)
 *
 * `useAuthStore` import từ `@/stores` (không phải `@/stores/auth.store`) vì
 * test `__tests__/screens/point-qr/entry-and-dialog.test.tsx` mock đường đó.
 */
import { useRouter } from 'expo-router'
import { useCallback, useRef } from 'react'

import { scheduleTransitionTask } from '@/lib/navigation'
import { useAuthStore } from '@/stores'
import { useScanSheetStore } from '@/stores/scan-sheet.store'

/**
 * Bỏ qua cú chạm thứ hai trong khoảng này.
 *
 * Ba hàm dưới dùng `router.push` trần, không đi qua navigation lock của
 * `lib/navigation` (lock chỉ nằm trong `navigateNative`/`navigateWhenUnlocked`).
 * Trong sheet rủi ro thấp vì sheet tự đóng sau cú chạm; trên Home ba tile vẫn
 * nằm đó, nên chạm nhanh hai tile đẩy hai màn chồng nhau. 600ms dài hơn
 * `MOTION.nativeStack.durationMs` (360) nhưng ngắn hơn khoảng nghỉ giữa hai cú
 * chạm có ý thức.
 */
const TAP_GUARD_MS = 600

/**
 * Có phiên đăng nhập dùng được hay không.
 *
 * `isAuthenticated()` một mình là SAI ở đây: khi access token hết hạn mà
 * refresh token còn hạn, nó trả `!isRefreshing` (`stores/auth.store.ts:41`),
 * tức false trong suốt thời gian interceptor đang refresh
 * (`utils/http.ts:127`). Khách mở app ở quầy sáng hôm sau vẫn ĐANG đăng nhập,
 * nhưng sẽ bị đẩy sang màn login rồi redirect ngược về Home — đúng vào lúc
 * tính năng này cần nhanh nhất. `isTokenValid()` cùng logic nhưng không đọc
 * `isRefreshing`, nên hai vế cộng lại mới là "phiên còn dùng được".
 */
export function hasUsableSession(): boolean {
  const auth = useAuthStore.getState()
  return auth.isAuthenticated() || auth.isTokenValid()
}

export function useQrActions(): {
  openMemberId: () => void
  openCoinPayment: () => void
  openScanPay: () => void
} {
  const router = useRouter()
  const openScanSheet = useScanSheetStore((s) => s.open)
  const closeScanSheet = useScanSheetStore((s) => s.close)
  // Một ref dùng chung cho cả ba hàm: "chạm tile 1 rồi tile 2" cũng phải chặn.
  // Per-instance, không module-level — Home và sheet không chặn lẫn nhau.
  const lastTapRef = useRef(0)

  /** true nếu nhận cú chạm này; false nếu là chạm trùng trong TAP_GUARD_MS. */
  const claimTap = useCallback(() => {
    const now = Date.now()
    const elapsed = now - lastTapRef.current
    // `elapsed >= 0` không phải phòng xa: khi NTP hoặc người dùng kéo đồng hồ
    // LÙI, hiệu ra số âm và cũng < TAP_GUARD_MS, nên nếu thiếu vế này thì cả
    // ba tile im lặng không làm gì cho tới khi đồng hồ chạy vượt mốc cũ — và
    // vì return sớm, ref không bao giờ tự chữa.
    if (elapsed >= 0 && elapsed < TAP_GUARD_MS) return false
    lastTapRef.current = now
    return true
  }, [])

  const pushLogin = useCallback(() => {
    scheduleTransitionTask(() => router.push('/auth/login'))
    // router intentionally omitted — push destination is a string literal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openMemberId = useCallback(() => {
    if (!claimTap()) return
    if (!hasUsableSession()) {
      // KHÔNG gọi openScanSheet ở nhánh này: ScanSheetPortal mount toàn cục
      // nên nó sẽ bật lên chồng trên màn login với ô QR rỗng.
      pushLogin()
      return
    }
    openScanSheet()
  }, [claimTap, pushLogin, openScanSheet])

  const openCoinPayment = useCallback(() => {
    if (!claimTap()) return
    closeScanSheet()
    if (!hasUsableSession()) {
      pushLogin()
      return
    }
    scheduleTransitionTask(() => router.push('/payment/qr-generate'))
    // router intentionally omitted — push destination is a string literal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimTap, pushLogin, closeScanSheet])

  const openScanPay = useCallback(() => {
    if (!claimTap()) return
    closeScanSheet()
    // Chưa đăng nhập thì sang login trước, để khỏi mở camera rồi nhận 401.
    if (!hasUsableSession()) {
      pushLogin()
      return
    }
    scheduleTransitionTask(() => router.push('/payment/scan-point'))
    // router intentionally omitted — same reason as openCoinPayment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimTap, pushLogin, closeScanSheet])

  return { openMemberId, openCoinPayment, openScanPay }
}
