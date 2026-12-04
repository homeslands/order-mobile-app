// Test host-level: mục "Hiệu ứng lễ hội" ở app/profile/settings.tsx hiện khi
// đang trong mùa lễ (kể cả khi đã tắt — để bật lại), là một Switch tắt / bật
// cả giao diện lễ hội.

let mockSeasonThemeId: string | null = 'noel'

// t() trả về key để test bám theo key i18n, không phụ thuộc chuỗi dịch.
// Lõi đăng xuất (xoá tài khoản) có test riêng — ở đây chỉ xét công tắc
jest.mock('@/lib/end-session', () => ({ endSession: jest.fn() }))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}))

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ removeQueries: jest.fn() }),
}))

jest.mock('@/components/navigation', () => ({ FloatingHeader: () => null }))

jest.mock('@/components/profile', () => {
  const { Pressable, Text } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react-native') as typeof import('react-native')
  return {
    ProfileMenuItem: ({
      title,
      value,
      onPress,
      accessory,
    }: {
      title: string
      value?: string
      onPress?: () => void
      accessory?: React.ReactNode
    }) => (
      <Pressable onPress={onPress}>
        <Text>{title}</Text>
        {value ? <Text>{value}</Text> : null}
        {accessory}
      </Pressable>
    ),
    DeleteAccountSheet: () => null,
    FontSizeSheet: () => null,
    LanguageSheet: () => null,
    ThemeSheet: () => null,
    profileCardStyles: { card: {}, divider: {} },
  }
})

jest.mock('@/lib/biometric-login', () => ({
  biometricLabelKey: () => 'biometric.faceId',
  disableBiometricLogin: jest.fn(),
  getBiometricType: () => Promise.resolve(null),
  getEnabledPhone: () => Promise.resolve(null),
}))

jest.mock('@/stores', () => ({
  useAuthStore: (selector: (s: unknown) => unknown) =>
    selector({ setLogout: jest.fn() }),
  useUserStore: Object.assign(
    (selector: (s: unknown) => unknown) =>
      selector({ userInfo: null, removeUserInfo: jest.fn() }),
    { getState: () => ({ deviceToken: undefined }) },
  ),
}))

jest.mock('@/stores/seasonal-theme.store', () => ({
  useSeasonalThemeStore: (selector: (s: unknown) => unknown) =>
    // Đã tắt công tắc thì themeId null nhưng vẫn trong mùa
    selector({ themeId: null, seasonThemeId: mockSeasonThemeId }),
}))

jest.mock('@/stores/notification.store', () => ({
  useNotificationStore: { getState: () => ({ clearAll: jest.fn() }) },
}))

jest.mock('@/utils/http', () => ({ resetHttpState: jest.fn() }))

import { fireEvent, render, waitFor } from '@testing-library/react-native'

import SettingsScreen from '@/app/profile/settings'
import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'

describe('app/profile/settings.tsx — Hiệu ứng lễ hội', () => {
  beforeEach(() => {
    useSeasonalEffectsStore.setState({ effectsEnabled: true })
  })

  it('trong mùa: Switch bật; gạt tắt thì lưu vào store, Switch về tắt', async () => {
    mockSeasonThemeId = 'noel'
    const { getByTestId, getByText } = render(<SettingsScreen />)

    const sw = getByTestId('seasonal-effects-switch')
    expect(sw.props.value).toBe(true)
    fireEvent(sw, 'valueChange', false)
    expect(useSeasonalEffectsStore.getState().effectsEnabled).toBe(false)
    expect(getByTestId('seasonal-effects-switch').props.value).toBe(false)
    await waitFor(() => expect(getByText('profile.fontSize.title')))
  })

  it('đã tắt (không còn chủ đề áp dụng) vẫn hiện mục để bật lại; bấm dòng cũng bật', async () => {
    mockSeasonThemeId = 'noel'
    useSeasonalEffectsStore.setState({ effectsEnabled: false })
    const { getByText, getByTestId } = render(<SettingsScreen />)

    fireEvent.press(getByText('profile.seasonalEffects.title'))
    expect(useSeasonalEffectsStore.getState().effectsEnabled).toBe(true)
    expect(getByTestId('seasonal-effects-switch').props.value).toBe(true)
    await waitFor(() => expect(getByText('profile.fontSize.title')))
  })

  it('ngoài mùa: không hiện mục', async () => {
    mockSeasonThemeId = null
    const { queryByText, getByText } = render(<SettingsScreen />)

    expect(queryByText('profile.seasonalEffects.title')).toBeNull()
    await waitFor(() => expect(getByText('profile.fontSize.title')))
  })
})

// Android: núm Switch mặc định màu nhấn của hệ thống (xanh ngọc) lệch tông
// rãnh màu chính — núm trắng. iOS giữ núm mặc định.
it('Switch lễ hội: núm trắng trên Android, mặc định trên iOS', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path')
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/profile/settings.tsx'),
    'utf-8',
  )
  expect(src).toMatch(
    /thumbColor=\{\s*Platform\.OS === 'android' \? colors\.white\.light : undefined\s*\}/,
  )
})
