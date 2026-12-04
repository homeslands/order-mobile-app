import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import {
  resolveSeasonalTheme,
  vnDateKey,
} from '@/lib/seasonal-theme/resolve-seasonal-theme'

const at = (iso: string) => Date.parse(iso)

describe('resolveSeasonalTheme', () => {
  it('Noel: đúng hai đầu mốc giờ Việt Nam', () => {
    expect(resolveSeasonalTheme(at('2026-12-14T23:59:59.999+07:00'))).toBeNull()
    expect(resolveSeasonalTheme(at('2026-12-15T00:00:00+07:00'))?.id).toBe(
      'noel',
    )
    expect(resolveSeasonalTheme(at('2026-12-26T23:59:59.999+07:00'))?.id).toBe(
      'noel',
    )
    expect(resolveSeasonalTheme(at('2026-12-27T00:00:00+07:00'))).toBeNull()
  })

  it('Tết: đúng hai đầu mốc', () => {
    expect(resolveSeasonalTheme(at('2027-01-29T23:59:59.999+07:00'))).toBeNull()
    expect(resolveSeasonalTheme(at('2027-01-30T00:00:00+07:00'))?.id).toBe(
      'tet',
    )
    expect(resolveSeasonalTheme(at('2027-02-15T23:59:59.999+07:00'))?.id).toBe(
      'tet',
    )
    expect(resolveSeasonalTheme(at('2027-02-16T00:00:00+07:00'))).toBeNull()
  })

  it('nhận danh sách chủ đề tự truyền vào', () => {
    expect(resolveSeasonalTheme(at('2026-12-20T00:00:00+07:00'), [])).toBeNull()
  })
})

describe('vnDateKey', () => {
  it('theo UTC+7 bất kể múi giờ máy', () => {
    expect(vnDateKey(at('2026-12-15T16:59:59Z'))).toBe('2026-12-15')
    expect(vnDateKey(at('2026-12-15T17:00:00Z'))).toBe('2026-12-16')
  })
})

describe('SEASONAL_THEMES', () => {
  it('palette đúng hex và HSL', () => {
    const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')
    const tet = SEASONAL_THEMES.find((t) => t.id === 'tet')
    expect(noel?.primary).toEqual({
      light: '#D92D3A',
      dark: '#E5484D',
      lightHsl: '355 69.4% 51.4%',
      darkHsl: '358 75.1% 59%',
    })
    expect(tet?.primary).toEqual({
      light: '#C8102E',
      dark: '#E5484D',
      lightHsl: '350 85.2% 42.4%',
      darkHsl: '358 75.1% 59%',
    })
    expect(noel?.effect).toBe('snow')
    expect(tet?.effect).toBe('fireworks')
  })
})
