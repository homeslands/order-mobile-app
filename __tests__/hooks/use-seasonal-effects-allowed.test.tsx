let mockReduced = false

jest.mock('react-native-reanimated', () => ({
  useReducedMotion: () => mockReduced,
}))

import { renderHook } from '@testing-library/react-native'

import { useSeasonalEffectsAllowed } from '@/hooks/use-seasonal-effects-allowed'
import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'

describe('useSeasonalEffectsAllowed', () => {
  beforeEach(() => {
    mockReduced = false
    useSeasonalEffectsStore.setState({ effectsEnabled: true })
  })

  it('bật và không giảm chuyển động: cho phép', () => {
    expect(renderHook(() => useSeasonalEffectsAllowed()).result.current).toBe(
      true,
    )
  })

  it('bật Giảm chuyển động: không cho phép', () => {
    mockReduced = true
    expect(renderHook(() => useSeasonalEffectsAllowed()).result.current).toBe(
      false,
    )
  })

  it('người dùng tắt công tắc: không cho phép', () => {
    useSeasonalEffectsStore.setState({ effectsEnabled: false })
    expect(renderHook(() => useSeasonalEffectsAllowed()).result.current).toBe(
      false,
    )
  })
})
