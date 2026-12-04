import { useCallback } from 'react'

import { serverNow } from '@/lib/auth/server-clock'
import { vnDateKey } from '@/lib/seasonal-theme/resolve-seasonal-theme'
import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'

/** Pháo hoa chỉ phát một lần mỗi ngày giờ Việt Nam (theo đồng hồ server). */
export function useFireworksOncePerDay(): {
  shouldPlay: boolean
  markPlayed: () => void
} {
  const lastFireworksDate = useSeasonalEffectsStore((s) => s.lastFireworksDate)
  const setLastFireworksDate = useSeasonalEffectsStore(
    (s) => s.setLastFireworksDate,
  )

  const markPlayed = useCallback(() => {
    setLastFireworksDate(vnDateKey(serverNow()))
  }, [setLastFireworksDate])

  return {
    shouldPlay: lastFireworksDate !== vnDateKey(serverNow()),
    markPlayed,
  }
}
