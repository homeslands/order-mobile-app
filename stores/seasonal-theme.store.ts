import { create } from 'zustand'

import { serverNow } from '@/lib/auth/server-clock'
import { setActivePalette } from '@/lib/seasonal-theme/active-palette'
import { resolveSeasonalTheme } from '@/lib/seasonal-theme/resolve-seasonal-theme'
import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'
import {
  SEASONAL_THEMES,
  type SeasonalTheme,
  type SeasonalThemeId,
} from '@/constants/seasonal-theme.constant'

interface SeasonalThemeState {
  /** Chủ đề đang áp dụng — null khi ngoài mùa hoặc khách tắt công tắc. */
  themeId: SeasonalThemeId | null
  theme: SeasonalTheme | null
  /** Mùa đang có theo lịch (bỏ qua công tắc) — Cài đặt dựa vào để hiện công tắc. */
  seasonThemeId: SeasonalThemeId | null
  refresh: () => void
}

// Ép chủ đề để thử trước ngày: trong dev, hoặc bản preview QA (eas.json đặt
// EXPO_PUBLIC_ALLOW_THEME_OVERRIDE=1). Bản production bỏ qua.
const resolveSeason = (): SeasonalTheme | null => {
  if (__DEV__ || process.env.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE === '1') {
    const override = process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE
    if (override === 'none') return null
    if (override === 'noel' || override === 'tet') {
      return SEASONAL_THEMES.find((t) => t.id === override) ?? null
    }
  }
  return resolveSeasonalTheme(serverNow())
}

// Công tắc "Hiệu ứng lễ hội" (Cài đặt) tắt cả giao diện lễ: màu chính, cảnh
// đầu Home, hiệu ứng. Store công tắc lưu bằng MMKV (đọc đồng bộ) nên lựa chọn
// đã lưu có ngay lúc mở app — không nháy màu lễ.
const applied = (season: SeasonalTheme | null): SeasonalTheme | null =>
  season && useSeasonalEffectsStore.getState().effectsEnabled ? season : null

const initialSeason = resolveSeason()
const initialTheme = applied(initialSeason)
setActivePalette(initialTheme?.primary ?? null)

export const useSeasonalThemeStore = create<SeasonalThemeState>((set, get) => ({
  themeId: initialTheme?.id ?? null,
  theme: initialTheme,
  seasonThemeId: initialSeason?.id ?? null,
  refresh: () => {
    const season = resolveSeason()
    const next = applied(season)
    const seasonThemeId = season?.id ?? null
    const themeId = next?.id ?? null
    const st = get()
    if (themeId === st.themeId && seasonThemeId === st.seasonThemeId) return
    setActivePalette(next?.primary ?? null)
    set({ themeId, theme: next, seasonThemeId })
  },
}))

// Gạt công tắc lúc đang mở app: áp dụng ngay
useSeasonalEffectsStore.subscribe((s, prev) => {
  if (s.effectsEnabled !== prev.effectsEnabled) {
    useSeasonalThemeStore.getState().refresh()
  }
})
