import {
  SEASONAL_THEMES,
  type SeasonalTheme,
} from '@/constants/seasonal-theme.constant'

const VN_OFFSET_MS = 7 * 60 * 60 * 1000

export function resolveSeasonalTheme(
  nowMs: number,
  themes: readonly SeasonalTheme[] = SEASONAL_THEMES,
): SeasonalTheme | null {
  return themes.find((t) => nowMs >= t.startMs && nowMs <= t.endMs) ?? null
}

/** 'YYYY-MM-DD' theo giờ Việt Nam (UTC+7), không phụ thuộc múi giờ máy. */
export function vnDateKey(ms: number): string {
  const d = new Date(ms + VN_OFFSET_MS)
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${d.getUTCFullYear()}-${mm}-${dd}`
}
