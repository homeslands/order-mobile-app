/**
 * Key theo chủ đề lễ để đặt lên navigator tab: chủ đề đổi lúc app đang mở thì
 * tab bar và các tab dựng lại và nhận màu chính mới. Không đặt ở View gốc —
 * remount gốc sẽ làm mất vị trí điều hướng của khách.
 */
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

export function useSeasonalThemeKey(): string {
  return useSeasonalThemeStore((s) => s.themeId) ?? 'default'
}
