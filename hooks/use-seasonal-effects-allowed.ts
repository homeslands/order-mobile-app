import { useReducedMotion } from 'react-native-reanimated'

import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'

/** Hiệu ứng lễ hội chỉ chạy khi người dùng bật và không bật Giảm chuyển động. */
export function useSeasonalEffectsAllowed(): boolean {
  const effectsEnabled = useSeasonalEffectsStore((s) => s.effectsEnabled)
  const reducedMotion = useReducedMotion()
  return effectsEnabled && !reducedMotion
}
