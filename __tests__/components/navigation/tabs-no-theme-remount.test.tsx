// Gạt "Hiệu ứng lễ hội" từng dựng lại thanh điều hướng tab (key theo chủ đề).
// Nếu trước đó đã vào tab qua đường dẫn có tham số `screen` (vd. ô "Đặt món"
// → Thực đơn), React Navigation coi tham số đã dùng, stack con của tab không
// còn trạng thái để khôi phục → "Cannot read property 'stale' of undefined",
// app hiện "Đã có lỗi xảy ra" (Android bản release trên máy thật). Không dựng
// lại navigator; màu chính đổi bằng cách vẽ lại.
import * as fs from 'fs'
import * as path from 'path'

import { act, renderHook } from '@testing-library/react-native'

import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { setActivePalette } from '@/lib/seasonal-theme/active-palette'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

const read = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../../..', rel), 'utf-8')

it('thanh tab (gốc lẫn tự vẽ) không còn dựng lại theo key chủ đề', () => {
  const src = read('app/(tabs)/_layout.tsx')
  expect(src).not.toMatch(/<CustomTabsNavigator key=/)
  expect(src).not.toMatch(/<NativeTabs\s+key=/)
})

it('thanh tab tự vẽ tính lại màu khi chủ đề đổi', () => {
  const src = read('components/navigation/custom-tabs-navigator.tsx')
  expect(src).toMatch(/useSeasonalThemeKey\(\)/)
  expect(src).toMatch(
    /getThemeColor\(isDark\),[\s\S]{0,120}\[isDark, themeKey\]/,
  )
})

it('usePrimaryColor vẽ lại theo chủ đề đang bật', () => {
  const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')!
  const before = useSeasonalThemeStore.getState()
  act(() => {
    setActivePalette(null)
    useSeasonalThemeStore.setState({ themeId: null, theme: null })
  })
  const { result } = renderHook(() => usePrimaryColor())
  const plain = result.current
  act(() => {
    setActivePalette(noel.primary)
    useSeasonalThemeStore.setState({ themeId: 'noel', theme: noel })
  })
  expect(result.current).not.toBe(plain)
  expect(result.current).toBe(noel.primary.light)
  act(() => {
    setActivePalette(before.theme?.primary ?? null)
    useSeasonalThemeStore.setState({
      themeId: before.themeId,
      theme: before.theme,
    })
  })
})
