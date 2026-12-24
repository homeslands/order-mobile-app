import { usePreventRemove } from '@react-navigation/native'

import { showToast } from '@/utils/toast'

/**
 * Giữ khách ở lại màn khi đang trả tiền: chặn nút back, vuốt back (iOS) và back
 * Android. Bấm thì được nhắc chờ, không im lặng.
 */
export function useHoldWhilePaying(isPaying: boolean) {
  usePreventRemove(isPaying, () => {
    showToast('toast.servicePackageBuy.paying', 'info')
  })
}
