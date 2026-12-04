/** @jsxImportSource nativewind */
import { act, render } from '@testing-library/react-native'
import { useUnstableNativeVariable } from 'nativewind'
import { useEffect } from 'react'
import { useColorScheme, View } from 'react-native'

import { SeasonalThemeRoot } from '@/components/layout/seasonal-theme-root'
import { SEASONAL_THEMES } from '@/constants/seasonal-theme.constant'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

// Dùng react-native-css-interop THẬT (không giả nativewind): chỉ interop thật
// mới remount cây con khi biến CSS xuất hiện sau lần render đầu. Nạp nó chạm
// mọi export của react-native nên tắt cảnh báo SafeAreaView cũ lúc nạp.
const silenceWarn = jest.spyOn(console, 'warn').mockImplementation(() => {})
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('react-native-css-interop/dist/runtime/components')
silenceWarn.mockRestore()

jest.mock('@/lib/auth/server-clock', () => ({
  serverNow: () => Date.parse('2026-06-01T00:00:00+07:00'),
}))
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: jest.fn(),
}))

const mockScheme = useColorScheme as jest.Mock
const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')!

let mounts = 0
let seenPrimary: unknown

function Probe() {
  const primary = useUnstableNativeVariable('--primary')
  useEffect(() => {
    seenPrimary = primary
  })
  useEffect(() => {
    mounts += 1
  }, [])
  return null
}

const setTheme = (on: boolean) =>
  act(() => {
    useSeasonalThemeStore.setState({
      themeId: on ? 'noel' : null,
      theme: on ? noel : null,
    })
  })

const renderRoot = () =>
  render(
    <SeasonalThemeRoot>
      <View>
        <Probe />
      </View>
    </SeasonalThemeRoot>,
  )

describe('SeasonalThemeRoot', () => {
  beforeEach(() => {
    mounts = 0
    seenPrimary = undefined
    mockScheme.mockReturnValue('light')
  })

  afterEach(() => setTheme(false))

  it('Noel + sáng: con đọc được --primary theo lightHsl', () => {
    setTheme(true)
    renderRoot()
    expect(seenPrimary).toBe(noel.primary.lightHsl)
  })

  it('Noel + tối: con đọc được --primary theo darkHsl', () => {
    mockScheme.mockReturnValue('dark')
    setTheme(true)
    renderRoot()
    expect(seenPrimary).toBe(noel.primary.darkHsl)
  })

  it('không có chủ đề: không đặt --primary (giữ màu từ CSS)', () => {
    setTheme(false)
    renderRoot()
    expect(seenPrimary).toBeUndefined()
  })

  it('chủ đề bật khi đang chạy (null → noel) không remount cây con', () => {
    setTheme(false)
    renderRoot()
    expect(mounts).toBe(1)
    setTheme(true)
    expect(seenPrimary).toBe(noel.primary.lightHsl)
    expect(mounts).toBe(1)
  })

  it('chủ đề tắt khi đang chạy (noel → null) không remount cây con', () => {
    setTheme(true)
    renderRoot()
    expect(mounts).toBe(1)
    setTheme(false)
    expect(mounts).toBe(1)
  })
})
