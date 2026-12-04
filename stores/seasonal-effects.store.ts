import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { createSafeStorage } from '@/utils/storage'

interface SeasonalEffectsState {
  effectsEnabled: boolean
  setEffectsEnabled: (value: boolean) => void
  lastFireworksDate: string | null
  setLastFireworksDate: (date: string) => void
}

export const useSeasonalEffectsStore = create<SeasonalEffectsState>()(
  persist(
    (set) => ({
      effectsEnabled: true,
      setEffectsEnabled: (value) => set({ effectsEnabled: value }),
      lastFireworksDate: null,
      setLastFireworksDate: (date) => set({ lastFireworksDate: date }),
    }),
    {
      name: 'seasonal-effects-storage',
      storage: createJSONStorage(() => createSafeStorage()),
    },
  ),
)
