/**
 * Cài đặt — gom các tuỳ chọn của app về một chỗ.
 *
 * Trước đây bốn mục này nằm thẳng trong màn Tài khoản (nhóm cuối, ngay trên
 * nút Đăng xuất), làm màn đó dài và trộn lẫn dữ liệu tài khoản với tuỳ chọn
 * app. Giờ màn Tài khoản chỉ còn một dòng "Cài đặt" dẫn vào đây.
 *
 * Không có mục "Độ trong của kính": iOS 26 đã có sẵn núm đó ở Cài đặt hệ
 * thống (Clear ↔ Tinted) và app bám theo lựa chọn ấy — xem hooks/use-glass.ts.
 */
import { useRouter } from 'expo-router'
import {
  Fingerprint,
  KeyRound,
  Languages,
  ScanFace,
  Sparkles,
  SunMoon,
  Trash2,
  Type,
} from 'lucide-react-native'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Platform,
  ScrollView,
  Switch,
  View,
  useColorScheme,
} from 'react-native'

import { FloatingHeader } from '@/components/navigation'
import {
  DeleteAccountSheet,
  FontSizeSheet,
  LanguageSheet,
  ProfileMenuItem,
  ThemeSheet,
  profileCardStyles,
} from '@/components/profile'
import { colors } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  biometricLabelKey,
  disableBiometricLogin,
  getBiometricType,
  getEnabledPhone,
  type BiometricType,
} from '@/lib/biometric-login'
import { endSession } from '@/lib/end-session'
import { useUserStore } from '@/stores'
import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'
import { useSeasonalThemeStore } from '@/stores/seasonal-theme.store'

/** Màu chip icon — giữ đúng màu từng mục đã dùng ở màn Tài khoản. */
const ICON_COLORS = {
  teal: '#14b8a6',
  indigo: '#6366f1',
  red: '#ef4444',
} as const

export default function SettingsScreen() {
  const { t } = useTranslation('profile')
  const router = useRouter()
  const isDark = useColorScheme() === 'dark'
  const userPhone = useUserStore((s) => s.userInfo?.phonenumber)
  const isLoggedIn = useUserStore((s) => !!s.userInfo)
  const { t: tAuth } = useTranslation('auth')
  // Trong mùa lễ thì luôn hiện công tắc (kể cả khi đã tắt — để bật lại)
  const hasSeasonalTheme = useSeasonalThemeStore(
    (s) => s.seasonThemeId !== null,
  )
  const effectsEnabled = useSeasonalEffectsStore((s) => s.effectsEnabled)
  const toggleEffects = useCallback(() => {
    const { effectsEnabled: current, setEffectsEnabled } =
      useSeasonalEffectsStore.getState()
    setEffectsEnabled(!current)
  }, [])
  const setEffects = useCallback((on: boolean) => {
    useSeasonalEffectsStore.getState().setEffectsEnabled(on)
  }, [])

  // Đăng nhập bằng Face ID/vân tay: chỉ hiện khi đang bật cho ĐÚNG tài khoản
  // này. Bật ở lời mời sau khi đăng nhập bằng mật khẩu, ở đây chỉ để tắt.
  const [bioType, setBioType] = useState<BiometricType | null>(null)
  useEffect(() => {
    let alive = true
    void Promise.all([getBiometricType(), getEnabledPhone()]).then(
      ([type, phone]) => {
        if (alive)
          setBioType(type && phone && phone === userPhone ? type : null)
      },
    )
    return () => {
      alive = false
    }
  }, [userPhone])
  const bioMethod = bioType ? tAuth(biometricLabelKey(bioType)) : ''
  const handleBiometricPress = useCallback(() => {
    Alert.alert(
      tAuth('biometric.disableTitle', { method: bioMethod }),
      tAuth('biometric.disableMessage'),
      [
        { text: tAuth('biometric.cancel'), style: 'cancel' },
        {
          text: tAuth('biometric.disable'),
          style: 'destructive',
          onPress: () => {
            void disableBiometricLogin()
            setBioType(null)
          },
        },
      ],
    )
  }, [tAuth, bioMethod])

  const theme = useMemo(
    () => ({
      bg: isDark ? colors.background.dark : colors.background.light,
      card: isDark ? colors.card.dark : colors.white.light,
      text: isDark ? colors.gray[50] : colors.gray[900],
      textMuted: isDark ? colors.gray[400] : colors.gray[500],
      divider: isDark ? colors.gray[800] : colors.gray[200],
    }),
    [isDark],
  )

  const [isLangSheetOpen, setIsLangSheetOpen] = useState(false)
  const openLangSheet = useCallback(() => setIsLangSheetOpen(true), [])
  const closeLangSheet = useCallback(() => setIsLangSheetOpen(false), [])

  const [isThemeSheetOpen, setIsThemeSheetOpen] = useState(false)
  const openThemeSheet = useCallback(() => setIsThemeSheetOpen(true), [])
  const closeThemeSheet = useCallback(() => setIsThemeSheetOpen(false), [])

  const [isFontSizeSheetOpen, setIsFontSizeSheetOpen] = useState(false)
  const openFontSizeSheet = useCallback(() => setIsFontSizeSheetOpen(true), [])
  const closeFontSizeSheet = useCallback(
    () => setIsFontSizeSheetOpen(false),
    [],
  )

  const [showDeleteSheet, setShowDeleteSheet] = useState(false)
  const closeDeleteSheet = useCallback(() => setShowDeleteSheet(false), [])

  const handleDeletePress = useCallback(() => {
    Alert.alert(
      t('profile.deleteAccount.title'),
      t('profile.deleteAccount.warning'),
      [
        { text: t('profile.deleteAccount.cancel'), style: 'cancel' },
        {
          text: t('profile.deleteAccount.continue'),
          style: 'destructive',
          onPress: () => setShowDeleteSheet(true),
        },
      ],
    )
  }, [t])

  const handleDeleteSuccess = useCallback(async () => {
    // Tài khoản đã xoá: không bắt khách chờ gỡ FCM (chạy nền trong lõi)
    await endSession({ awaitFcm: false })
    router.replace('/(tabs)/home' as never)
  }, [router])

  const handleBack = useCallback(() => router.back(), [router])
  const openChangePassword = useCallback(
    () => router.push('/profile/change-password'),
    [router],
  )

  const primaryColor = isDark ? colors.primary.dark : colors.primary.light
  const divider = (
    <View
      style={[profileCardStyles.divider, { backgroundColor: theme.divider }]}
    />
  )

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: STATIC_TOP_INSET + 76 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[profileCardStyles.card, { backgroundColor: theme.card }]}>
          <ProfileMenuItem
            icon={Languages}
            iconColor={ICON_COLORS.teal}
            title={t('profile.language.title', 'Ngôn ngữ')}
            onPress={openLangSheet}
            textColor={theme.text}
            textMuted={theme.textMuted}
          />
          {divider}
          <ProfileMenuItem
            icon={SunMoon}
            iconColor={ICON_COLORS.indigo}
            title={t('profile.theme.title', 'Giao diện')}
            onPress={openThemeSheet}
            textColor={theme.text}
            textMuted={theme.textMuted}
          />
          {divider}
          <ProfileMenuItem
            icon={Type}
            iconColor={ICON_COLORS.teal}
            title={t('profile.fontSize.title', 'Cỡ chữ')}
            onPress={openFontSizeSheet}
            textColor={theme.text}
            textMuted={theme.textMuted}
          />
          {hasSeasonalTheme ? (
            <>
              {divider}
              <ProfileMenuItem
                icon={Sparkles}
                iconColor={ICON_COLORS.teal}
                title={t('profile.seasonalEffects.title', 'Hiệu ứng lễ hội')}
                onPress={toggleEffects}
                accessory={
                  <Switch
                    testID="seasonal-effects-switch"
                    value={effectsEnabled}
                    onValueChange={setEffects}
                    trackColor={{ true: primaryColor }}
                    // Android: núm mặc định màu nhấn hệ thống (xanh ngọc) lệch
                    // tông rãnh màu chính — núm trắng; iOS giữ mặc định
                    thumbColor={
                      Platform.OS === 'android' ? colors.white.light : undefined
                    }
                    accessibilityLabel={t(
                      'profile.seasonalEffects.title',
                      'Hiệu ứng lễ hội',
                    )}
                  />
                }
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
            </>
          ) : null}
          {isLoggedIn ? (
            <>
              {divider}
              <ProfileMenuItem
                icon={KeyRound}
                iconColor={ICON_COLORS.indigo}
                title={t('profile.changePassword.title', 'Đổi mật khẩu')}
                onPress={openChangePassword}
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
            </>
          ) : null}
          {bioType ? (
            <>
              {divider}
              <ProfileMenuItem
                icon={bioType === 'face' ? ScanFace : Fingerprint}
                iconColor={ICON_COLORS.indigo}
                title={tAuth('biometric.settingTitle', { method: bioMethod })}
                value={tAuth('biometric.settingOn')}
                onPress={handleBiometricPress}
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
            </>
          ) : null}
        </View>

        {/* Xoá tài khoản tách sang thẻ riêng: nó là hành động không quay lại
            được, không nên nằm sát các tuỳ chọn đổi lúc nào cũng được. */}
        <View style={[profileCardStyles.card, { backgroundColor: theme.card }]}>
          <ProfileMenuItem
            icon={Trash2}
            iconColor={ICON_COLORS.red}
            title={t('profile.deleteAccount.title', 'Xoá tài khoản')}
            onPress={handleDeletePress}
            textColor={theme.text}
            textMuted={theme.textMuted}
          />
        </View>
      </ScrollView>

      <FloatingHeader
        title={t('profile.settings', 'Cài đặt')}
        onBack={handleBack}
      />

      <LanguageSheet
        visible={isLangSheetOpen}
        onClose={closeLangSheet}
        isDark={isDark}
        primaryColor={primaryColor}
      />
      <ThemeSheet
        visible={isThemeSheetOpen}
        onClose={closeThemeSheet}
        isDark={isDark}
        primaryColor={primaryColor}
      />
      <FontSizeSheet
        visible={isFontSizeSheetOpen}
        onClose={closeFontSizeSheet}
        isDark={isDark}
        primaryColor={primaryColor}
      />
      <DeleteAccountSheet
        visible={showDeleteSheet}
        onClose={closeDeleteSheet}
        onSuccess={handleDeleteSuccess}
      />
    </View>
  )
}
