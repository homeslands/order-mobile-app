import { act, renderHook } from '@testing-library/react-native'

import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import { useSeasonalThemeKey } from '@/hooks/use-seasonal-theme-key'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

jest.mock('@/lib/auth/server-clock', () => ({
  serverNow: () => Date.parse('2026-06-01T00:00:00+07:00'),
}))

const setTheme = (id: 'noel' | 'tet' | null) =>
  act(() => {
    useSeasonalThemeStore.setState({
      themeId: id,
      theme: SEASONAL_THEMES.find((t) => t.id === id) ?? null,
    })
  })

describe('useSeasonalThemeKey', () => {
  afterEach(() => setTheme(null))

  it('không có chủ đề: "default"', () => {
    setTheme(null)
    const { result } = renderHook(() => useSeasonalThemeKey())
    expect(result.current).toBe('default')
  })

  it('đổi chủ đề thì key đổi theo', () => {
    setTheme(null)
    const { result } = renderHook(() => useSeasonalThemeKey())
    setTheme('noel')
    expect(result.current).toBe('noel')
    setTheme('tet')
    expect(result.current).toBe('tet')
  })
})
