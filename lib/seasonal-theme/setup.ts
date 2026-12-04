// Side-effect: import một lần từ app/_layout.tsx. Giữ chủ đề đúng lịch khi app
// ở nền qua mùa, và đánh giá lại một lần khi có giờ server đầu tiên.
import { AppState } from 'react-native'

import { onServerTimeRecorded } from '@/lib/auth/server-clock'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

const refresh = () => useSeasonalThemeStore.getState().refresh()

// Idempotent nếu module được nạp lại: gỡ đăng ký cũ trước khi đăng ký mới.
const g = globalThis as { __seasonalThemeTeardown?: () => void }
g.__seasonalThemeTeardown?.()

const appStateSub = AppState.addEventListener('change', (state) => {
  if (state === 'active') refresh()
})

const offServerTime = onServerTimeRecorded(() => {
  offServerTime()
  refresh()
})

g.__seasonalThemeTeardown = () => {
  appStateSub.remove()
  offServerTime()
}
