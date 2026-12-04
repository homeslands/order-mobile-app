const NOEL_MS = Date.parse('2026-12-15T00:00:00+07:00')
const AFTER_NOEL_MS = Date.parse('2026-12-27T00:00:00+07:00')

const mockServerNow = jest.fn<number, []>()

jest.mock('@/lib/auth/server-clock', () => ({
  serverNow: () => mockServerNow(),
}))

type StoreModule = typeof import('@/stores/seasonal-theme.store')
type PaletteModule = typeof import('@/lib/seasonal-theme/active-palette')
type EffectsModule = typeof import('@/stores/seasonal-effects.store')

// Nạp lại cả ba module trong cùng một lần cô lập; `before` chạy sau khi nạp
// store công tắc nhưng trước store chủ đề (giả lập lựa chọn đã lưu trên máy).
const loadWithSwitch = (
  before?: (effects: EffectsModule) => void,
): { store: StoreModule; palette: PaletteModule; effects: EffectsModule } => {
  let store!: StoreModule
  let palette!: PaletteModule
  let effects!: EffectsModule
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    effects = require('@/stores/seasonal-effects.store') as EffectsModule
    before?.(effects)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    store = require('@/stores/seasonal-theme.store') as StoreModule
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    palette = require('@/lib/seasonal-theme/active-palette') as PaletteModule
  })
  return { store, palette, effects }
}

const load = (): { store: StoreModule; palette: PaletteModule } => {
  let store!: StoreModule
  let palette!: PaletteModule
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    store = require('@/stores/seasonal-theme.store') as StoreModule
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    palette = require('@/lib/seasonal-theme/active-palette') as PaletteModule
  })
  return { store, palette }
}

describe('seasonal-theme store', () => {
  const originalOverride = process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE
  const originalAllow = process.env.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE

  beforeEach(() => {
    mockServerNow.mockReset()
    delete process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE
    delete process.env.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE
  })

  afterAll(() => {
    if (originalOverride === undefined) {
      delete process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE
    } else {
      process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE = originalOverride
    }
    if (originalAllow === undefined) {
      delete process.env.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE
    } else {
      process.env.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE = originalAllow
    }
  })

  it('tính chủ đề đồng bộ ngay khi import store', () => {
    mockServerNow.mockReturnValue(NOEL_MS)
    const { store, palette } = load()
    const state = store.useSeasonalThemeStore.getState()
    expect(state.themeId).toBe('noel')
    expect(state.theme?.id).toBe('noel')
    expect(palette.getActivePrimary('light')).toBe('#D92D3A')
    expect(palette.getActivePrimary('dark')).toBe('#E5484D')
  })

  it('ngoài mùa lễ: không có chủ đề, getActivePrimary trả null', () => {
    mockServerNow.mockReturnValue(AFTER_NOEL_MS)
    const { store, palette } = load()
    expect(store.useSeasonalThemeStore.getState().themeId).toBeNull()
    expect(palette.getActivePrimary('light')).toBeNull()
  })

  it('refresh() khi giờ qua hết mùa → bỏ chủ đề và xoá palette', () => {
    mockServerNow.mockReturnValue(NOEL_MS)
    const { store, palette } = load()
    mockServerNow.mockReturnValue(AFTER_NOEL_MS)
    store.useSeasonalThemeStore.getState().refresh()
    expect(store.useSeasonalThemeStore.getState().themeId).toBeNull()
    expect(store.useSeasonalThemeStore.getState().theme).toBeNull()
    expect(palette.getActivePrimary('light')).toBeNull()
  })

  it('refresh() không set state khi chủ đề không đổi', () => {
    mockServerNow.mockReturnValue(NOEL_MS)
    const { store } = load()
    const subscriber = jest.fn()
    const unsubscribe = store.useSeasonalThemeStore.subscribe(subscriber)
    store.useSeasonalThemeStore.getState().refresh()
    expect(subscriber).not.toHaveBeenCalled()
    unsubscribe()
  })

  it('__DEV__ override "tet" thay cho lịch', () => {
    process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE = 'tet'
    mockServerNow.mockReturnValue(AFTER_NOEL_MS)
    const { store, palette } = load()
    expect(store.useSeasonalThemeStore.getState().themeId).toBe('tet')
    expect(palette.getActivePrimary('light')).toBe('#C8102E')
  })

  it('__DEV__ override "none" tắt chủ đề dù đang trong mùa', () => {
    process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE = 'none'
    mockServerNow.mockReturnValue(NOEL_MS)
    const { store } = load()
    expect(store.useSeasonalThemeStore.getState().themeId).toBeNull()
  })

  it('bản phát hành không có cờ cho phép: bỏ qua override', () => {
    const g = globalThis as { __DEV__?: boolean }
    const prev = g.__DEV__
    g.__DEV__ = false
    try {
      process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE = 'tet'
      mockServerNow.mockReturnValue(NOEL_MS)
      const { store } = load()
      expect(store.useSeasonalThemeStore.getState().themeId).toBe('noel')
    } finally {
      g.__DEV__ = prev
    }
  })

  it('bản phát hành có EXPO_PUBLIC_ALLOW_THEME_OVERRIDE=1: theo override', () => {
    const g = globalThis as { __DEV__?: boolean }
    const prev = g.__DEV__
    g.__DEV__ = false
    try {
      process.env.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE = '1'
      process.env.EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE = 'tet'
      mockServerNow.mockReturnValue(AFTER_NOEL_MS)
      const { store } = load()
      expect(store.useSeasonalThemeStore.getState().themeId).toBe('tet')
    } finally {
      g.__DEV__ = prev
    }
  })

  // Góp ý trên máy: công tắc "Hiệu ứng lễ hội" tắt mà màu đỏ + cảnh Noel vẫn
  // còn. Công tắc tắt cả giao diện lễ hội; store vẫn nhớ mùa đang có để Cài
  // đặt còn hiện công tắc mà bật lại.
  it('tắt công tắc: bỏ chủ đề + màu lễ ngay, vẫn biết đang trong mùa; bật lại thì về', () => {
    mockServerNow.mockReturnValue(NOEL_MS)
    const { store, palette, effects } = loadWithSwitch()
    effects.useSeasonalEffectsStore.getState().setEffectsEnabled(false)
    let st = store.useSeasonalThemeStore.getState()
    expect(st.themeId).toBeNull()
    expect(st.theme).toBeNull()
    expect(st.seasonThemeId).toBe('noel')
    expect(palette.getActivePrimary('light')).toBeNull()
    effects.useSeasonalEffectsStore.getState().setEffectsEnabled(true)
    st = store.useSeasonalThemeStore.getState()
    expect(st.themeId).toBe('noel')
    expect(palette.getActivePrimary('light')).toBe('#D92D3A')
  })

  it('đã tắt từ trước khi mở app: không có chủ đề ngay từ đầu (không nháy)', () => {
    mockServerNow.mockReturnValue(NOEL_MS)
    const { store, palette } = loadWithSwitch((e) =>
      e.useSeasonalEffectsStore.setState({ effectsEnabled: false }),
    )
    expect(store.useSeasonalThemeStore.getState().themeId).toBeNull()
    expect(store.useSeasonalThemeStore.getState().seasonThemeId).toBe('noel')
    expect(palette.getActivePrimary('light')).toBeNull()
  })
})
