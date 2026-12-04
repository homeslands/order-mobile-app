// Palette chủ đề đang bật, đọc được từ mọi nơi (kể cả ngoài React) mà không
// import store. Chỉ import type để không tạo cạnh import lúc chạy.
import type { SeasonalPalette } from '@/constants/seasonal-theme.constant'

let activePalette: SeasonalPalette | null = null

export const setActivePalette = (palette: SeasonalPalette | null): void => {
  activePalette = palette
}

/** null = không có chủ đề, dùng màu chính mặc định. */
export const getActivePrimary = (mode: 'light' | 'dark'): string | null =>
  activePalette ? activePalette[mode] : null
