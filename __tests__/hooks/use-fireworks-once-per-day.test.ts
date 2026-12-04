let mockNow = 0

jest.mock('@/lib/auth/server-clock', () => ({
  serverNow: () => mockNow,
}))

import { act, renderHook } from '@testing-library/react-native'

import { useFireworksOncePerDay } from '@/hooks/use-fireworks-once-per-day'
import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'

const at = (iso: string) => Date.parse(iso)

describe('useFireworksOncePerDay', () => {
  beforeEach(() => {
    mockNow = at('2027-02-06T09:00:00+07:00')
    useSeasonalEffectsStore.setState({ lastFireworksDate: null })
  })

  it('chưa phát lần nào: shouldPlay', () => {
    const { result } = renderHook(() => useFireworksOncePerDay())
    expect(result.current.shouldPlay).toBe(true)
  })

  it('markPlayed lưu ngày Việt Nam và shouldPlay thành false', () => {
    const { result } = renderHook(() => useFireworksOncePerDay())
    act(() => result.current.markPlayed())
    expect(useSeasonalEffectsStore.getState().lastFireworksDate).toBe(
      '2027-02-06',
    )
    expect(result.current.shouldPlay).toBe(false)
  })

  it('sang ngày Việt Nam kế tiếp: shouldPlay lại true', () => {
    const { result, rerender } = renderHook(() => useFireworksOncePerDay())
    act(() => result.current.markPlayed())
    mockNow = at('2027-02-07T00:00:01+07:00')
    rerender({})
    expect(result.current.shouldPlay).toBe(true)
  })

  it('23:59 giờ Việt Nam vẫn cùng ngày (không theo UTC / múi giờ máy)', () => {
    // 16:59 UTC ngày 6 = 23:59 VN ngày 6; 17:00 UTC = 00:00 VN ngày 7
    mockNow = at('2027-02-06T16:59:00Z')
    const { result, rerender } = renderHook(() => useFireworksOncePerDay())
    act(() => result.current.markPlayed())
    expect(useSeasonalEffectsStore.getState().lastFireworksDate).toBe(
      '2027-02-06',
    )
    mockNow = at('2027-02-06T17:00:00Z')
    rerender({})
    expect(result.current.shouldPlay).toBe(true)
  })
})
