/**
 * Android: khi sheet đang mở, nút Back đóng sheet (gọi `dismiss` — đóng có
 * hiệu ứng như vuốt xuống) và chặn Back đi tiếp. Không có thì Back rơi xuống
 * điều hướng — ở Trang chủ là "bấm lần nữa để thoát" trong khi sheet vẫn mở.
 *
 * Listener đăng ký sau được gọi trước (BackHandler của RN), nên sheet chặn
 * được trước useBackHandlerForExit ở gốc app. iOS không có nút Back cứng.
 *
 * `dismiss` cần ổn định (useCallback) để không đăng ký lại mỗi lần vẽ.
 */
import { useEffect } from 'react'
import { BackHandler, Platform } from 'react-native'

export function useAndroidBackDismiss(
  active: boolean,
  dismiss: () => void,
): void {
  useEffect(() => {
    if (Platform.OS !== 'android' || !active) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss()
      return true
    })
    return () => sub.remove()
  }, [active, dismiss])
}
