// Ép chủ đề lễ chỉ dành cho bản preview (QA đo 60fps trước mùa lễ). Bản
// production không bao giờ được đặt cờ cho phép hay giá trị ép.
import eas from '@/eas.json'

type Profile = { env?: Record<string, string> }
const profiles = eas.build as Record<string, Profile>

describe('eas.json: ép chủ đề lễ', () => {
  it('production không đặt biến ép chủ đề', () => {
    const env = profiles.production.env ?? {}
    expect(env).not.toHaveProperty('EXPO_PUBLIC_ALLOW_THEME_OVERRIDE')
    expect(env).not.toHaveProperty('EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE')
  })

  it('preview cho phép ép, giá trị ép truyền lúc build', () => {
    expect(profiles.preview.env?.EXPO_PUBLIC_ALLOW_THEME_OVERRIDE).toBe('1')
    expect(profiles.preview.env).not.toHaveProperty(
      'EXPO_PUBLIC_SEASONAL_THEME_OVERRIDE',
    )
  })
})
