import { vars } from 'nativewind'
import { memo, useMemo, type ReactNode } from 'react'
import { useColorScheme, View } from 'react-native'

import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

/**
 * View gốc đặt biến CSS `--primary` theo chủ đề lễ để các class NativeWind
 * (`bg-primary`, `text-primary`...) đổi màu theo. Ngoài mùa lễ không đặt
 * `--primary` (giữ màu từ CSS) nhưng vẫn đặt một biến giữ chỗ: css-interop chỉ
 * bọc VariableContext khi View có biến ngay lần render đầu, biến xuất hiện sau
 * đó làm remount cả cây con (khi chủ đề bật lúc app đang chạy).
 *
 * KHÔNG đặt `key` theo chủ đề ở đây: remount gốc làm mất vị trí điều hướng.
 */
export const SeasonalThemeRoot = memo(function SeasonalThemeRoot({
  children,
}: {
  children: ReactNode
}) {
  const themeId = useSeasonalThemeStore((s) => s.themeId)
  const isDark = useColorScheme() === 'dark'

  const themeVars = useMemo(() => {
    const palette = useSeasonalThemeStore.getState().theme?.primary
    if (!themeId || !palette) return vars({ '--seasonal-theme': 'none' })
    return vars({
      '--primary': isDark ? palette.darkHsl : palette.lightHsl,
    })
    // themeId quyết định palette; đọc palette qua getState để chỉ subscribe id.
  }, [themeId, isDark])

  return <View style={[{ flex: 1 }, themeVars]}>{children}</View>
})
