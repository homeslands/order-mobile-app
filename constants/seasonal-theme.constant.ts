export type SeasonalThemeId = 'noel' | 'tet'

export type SeasonalEffect = 'snow' | 'fireworks'

export interface SeasonalPalette {
  light: string
  dark: string
  lightHsl: string
  darkHsl: string
}

export interface SeasonalTheme {
  id: SeasonalThemeId
  startMs: number
  endMs: number
  primary: SeasonalPalette
  effect: SeasonalEffect
}

export const SEASONAL_HERO_HEIGHT = 280

export const SEASONAL_THEMES: readonly SeasonalTheme[] = [
  {
    id: 'noel',
    startMs: Date.parse('2026-12-15T00:00:00+07:00'),
    endMs: Date.parse('2026-12-26T23:59:59.999+07:00'),
    primary: {
      light: '#D92D3A',
      dark: '#E5484D',
      lightHsl: '355 69.4% 51.4%',
      darkHsl: '358 75.1% 59%',
    },
    effect: 'snow',
  },
  {
    id: 'tet',
    startMs: Date.parse('2027-01-30T00:00:00+07:00'),
    endMs: Date.parse('2027-02-15T23:59:59.999+07:00'),
    primary: {
      light: '#C8102E',
      dark: '#E5484D',
      lightHsl: '350 85.2% 42.4%',
      darkHsl: '358 75.1% 59%',
    },
    effect: 'fireworks',
  },
]

/** Màu cảnh minh hoạ ở Home — port từ bản mẫu, không dùng hex ngoài file này. */
export const SEASONAL_SCENE_COLORS = {
  shared: {
    white: '#FFFFFF',
    cartBody: '#7C2D12',
    cartTop: '#92400E',
    cartLabel: '#FFE9A8',
    cartPole: '#57534E',
    cartCup: '#FDE68A',
    cartWheel: '#3F3F46',
    cartWheelHub: '#A1A1AA',
  },
  noel: {
    skyTop: '#D9303D',
    skyMiddle: '#EF5A64',
    skyBottom: '#F8848B',
    glow: '#FFE4E1',
    moonHalo: '#FFF1EE',
    moonDisc: '#FFF7F3',
    white: '#FFFFFF',
    sparkGold: '#FFE9A8',
    gold: '#FFD978',
    farHill: '#F29AA2',
    farPine: '#D9707A',
    wheelInnerRing: '#FFD0D3',
    gondolaGreen: '#1F7A4D',
    gondolaBlue: '#60A5FA',
    beam: '#FFF3C4',
    red: '#C9252F',
    darkRed: '#B3202B',
    deepRed: '#7F1D1D',
    midHill: '#FBC6CB',
    wallLight: '#FFF1F2',
    wallShade: '#FADADD',
    wallPinkShade: '#F4C2C7',
    churchRoof: '#9F1239',
    churchBellFace: '#FFF8E1',
    green: '#1F7A4D',
    treeGreen: '#2F855A',
    treeGreenShade: '#276749',
    ornamentRed: '#E5484D',
    ornamentBlue: '#60A5FA',
    ornamentPink: '#F0ABFC',
    star: '#FFD54A',
    trunk: '#7C2D12',
    lampPost: '#3F3F46',
    snowmanShadow: '#F6CDD1',
    snowmanInk: '#1F2937',
    carrot: '#F97316',
    blush: '#FCA5A5',
    foreground: '#FDECEE',
  },
  tet: {
    skyTop: '#9E0E1A',
    skyBottom: '#D8262F',
    farStreet: '#B81A26',
    midGround: '#CC2E36',
    nearGround: '#A3111D',
    glow: '#FFC928',
    sun: '#FFD27A',
    gold: '#FFC928',
    burstGold: '#FFD54A',
    burstPink: '#FF9AA2',
    burstTeal: '#7DE3D6',
    burstCream: '#FFF1B8',
    shopWall: '#C42733',
    windowWarm: '#FFD978',
    windowPale: '#FFE9A8',
    gateWall: '#FFE3A3',
    gateBand: '#E9B949',
    darkRed: '#8F0E19',
    doorLine: '#5C0A10',
    red: '#C8102E',
    gateRoofBase: '#B3121F',
    lanternRed: '#E5484D',
    lanternLight: '#FF6B6B',
    lanternString: '#FFD54A',
    white: '#FFFFFF',
    counterBody: '#7C2D12',
    counterPole: '#57534E',
    pot: '#B45309',
    flowerPink: '#FFB3C1',
    flowerCore: '#F59E0B',
    blossomCore: '#F43F5E',
    branch: '#5B3416',
    leaf: '#3F7D3A',
    kumquatLeaf: '#2F855A',
    kumquatLeafLight: '#38A169',
    goatShadow: '#000000',
    goatLeg: '#57534E',
    goatFace: '#FDF2E9',
    goatInk: '#1F2937',
    goatCheek: '#FCA5A5',
    chungString: '#E6D3A3',
  },
} as const

/** Màu hạt hiệu ứng — port từ bản mẫu (`snow()` / `fire()`). */
export const SEASONAL_EFFECT_COLORS = {
  snow: '#FFFFFF',
  fireworks: ['#FFD54A', '#FF8A8A', '#FFB300', '#FFF1B8', '#7DE3D6'],
} as const
