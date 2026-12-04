import { LoginPanel } from '@/components/auth'
import { ScreenContainer, useTabBarBottomPadding } from '@/components/layout'
import { GlassHeaderButton } from '@/components/navigation/glass-header-button'
import { navigateNative } from '@/lib/navigation'
import {
  AvatarPickerSheet,
  ProfileMenuItem,
  profileCardStyles,
} from '@/components/profile'
import { colors, publicFileURL } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useAvatarPicker } from '@/hooks/use-avatar-picker'
import { useLogout } from '@/hooks/use-logout'
import { prefetchOrderHistory } from '@/hooks/use-order'
import { useAuthStore, useUserStore } from '@/stores'
import { useLogoutSheetStore } from '@/stores/logout-sheet.store'
import { useQRSelectionSheetStore } from '@/stores/qr-selection-sheet.store'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useQueryClient } from '@tanstack/react-query'
import { useFocusEffect, useRouter } from 'expo-router'
import {
  Camera,
  ClipboardList,
  Gift,
  ScanLine,
  Settings,
  Trophy,
  User,
} from 'lucide-react-native'
import React, { useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AppState,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native'
import {
  GestureDetector,
  ScrollView as GestureScrollView,
} from 'react-native-gesture-handler'
import Animated from 'react-native-reanimated'
import { useProfileAnimation } from './use-profile-animation'
import { Text } from '@/components/ui/text'

const AVATAR_SIZE = 100
const AVATAR_TOP = 60

const PROFILE_THEME = {
  light: {
    bg: colors.background.light,
    card: '#ffffff',
    text: colors.foreground.light,
    textMuted: colors.mutedForeground.light,
    editBtn: colors.border.light,
    divider: 'rgba(0,0,0,0.06)',
    avatarFallback: colors.border.light,
    logoutBg: 'rgba(239, 68, 68, 0.12)',
    logoutText: colors.destructive.light,
  },
  dark: {
    bg: colors.background.dark,
    card: colors.card.dark,
    text: colors.foreground.dark,
    textMuted: colors.mutedForeground.dark,
    editBtn: colors.border.dark,
    divider: 'rgba(255,255,255,0.07)',
    avatarFallback: colors.card.dark,
    logoutBg: 'rgba(239, 68, 68, 0.15)',
    logoutText: colors.destructive.light,
  },
} as const

const ICON_COLORS = {
  blue: '#5DA8E8',
  red: '#E85D5D',
  green: '#4CAF50',
  orange: '#F5A623',
  purple: '#8B5CF6',
  teal: '#14B8A6',
  indigo: '#6366F1',
}

// ─── Avatar Picker Sheet ──────────────────────────────────────────────────────

// ─── Profile Header — copied 100% from CartHeader, 2 buttons changed ────────

const ProfileHeader = React.memo(function ProfileHeader({
  onEdit,
  onScan,
  isDark,
}: {
  onEdit: () => void
  onScan: () => void
  isDark: boolean
}) {
  const { t } = useTranslation('profile')
  const pageBg = isDark ? colors.background.dark : colors.background.light
  const gradientColors = useMemo(
    () =>
      [
        pageBg,
        `${pageBg}E6`,
        `${pageBg}B0`,
        `${pageBg}50`,
        `${pageBg}00`,
      ] as const,
    [pageBg],
  )
  return (
    <View style={phStyles.container} pointerEvents="box-none">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LinearGradient
          colors={gradientColors}
          locations={[0, 0.3, 0.62, 0.85, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View
        style={[phStyles.row, { paddingTop: STATIC_TOP_INSET + 10 }]}
        pointerEvents="auto"
      >
        <GlassHeaderButton isDark={isDark} onPress={onScan}>
          <ScanLine
            size={20}
            color={isDark ? colors.gray[50] : colors.gray[900]}
          />
        </GlassHeaderButton>
        <GlassHeaderButton
          isDark={isDark}
          onPress={onEdit}
          paddingHorizontal={16}
        >
          <Text
            style={[
              phStyles.editText,
              { color: isDark ? colors.gray[50] : colors.gray[900] },
            ]}
          >
            {t('profile.generalInfo.edit', 'Sửa')}
          </Text>
        </GlassHeaderButton>
      </View>
    </View>
  )
})

const phStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  editText: {
    fontSize: 15,
    fontWeight: '400',
  },
})

// ─── Profile Screen ───────────────────────────────────────────────────────────

const ProfileTest = () => {
  const colorScheme = useColorScheme()
  const isDark = colorScheme === 'dark'
  const theme = PROFILE_THEME[isDark ? 'dark' : 'light']
  const router = useRouter()

  const { t } = useTranslation('profile')
  const handleBack = useCallback(() => router.back(), [router])
  const { animatedStyle, panGesture, resetPosition } =
    useProfileAnimation(handleBack)
  const bottomPadding = useTabBarBottomPadding()

  // Reset translateX về 0 mỗi khi profile tab gains focus.
  // Tránh stuck state: nếu gesture trước bị cancel giữa chừng (rapid tab
  // switch + touch leak từ tab bar), translateX có thể stuck ở intermediate
  // value. Sharedvalue persist qua freeze/unfreeze (lazy + freezeOnBlur không
  // unmount) nên cần explicit reset mỗi lần focus.
  useFocusEffect(
    useCallback(() => {
      resetPosition()
    }, [resetPosition]),
  )

  const needsUserInfo = useAuthStore((state) => state.needsUserInfo())
  const userInfo = useUserStore((state) => state.userInfo)
  const queryClient = useQueryClient()

  const openLogoutSheet = useLogoutSheetStore((s) => s.open)

  useEffect(() => {
    const sub = AppState.addEventListener('memoryWarning', () => {
      queueMicrotask(() => Image.clearMemoryCache())
    })
    return () => {
      sub.remove()
    }
  }, [])

  const initials = useMemo(() => {
    const first = userInfo?.firstName?.charAt(0) || ''
    const last = userInfo?.lastName?.charAt(0) || ''
    return `${first}${last}`.toUpperCase()
  }, [userInfo?.firstName, userInfo?.lastName])

  const openSettings = useCallback(() => {
    router.push('/profile/settings')
  }, [router])

  const openQRSelection = useQRSelectionSheetStore((s) => s.open)

  const openEdit = useCallback(() => {
    router.push('/profile/general-info')
  }, [router])

  // Đổi ảnh đại diện — luồng dùng chung với màn Thông tin cá nhân
  const avatar = useAvatarPicker()

  const openGeneralInfo = useCallback(() => {
    router.push('/profile/general-info')
  }, [router])

  const openPoints = useCallback(() => {
    router.push('/profile/loyalty-point-hub' as never)
  }, [router])

  const openOrdersHistory = useCallback(() => {
    // Tải trước trang đầu ngay lúc bấm — màn chỉ tự gọi sau khi chuyển xong.
    void prefetchOrderHistory(
      queryClient,
      useUserStore.getState().userInfo?.slug,
    )
    router.push('/profile/history')
  }, [router, queryClient])

  // Thẻ quà & Xu = tab ví xu (trong cụm tab nên navigate, không push)
  const openGiftCard = useCallback(() => {
    navigateNative.navigate('/(tabs)/gift-card')
  }, [])

  // Lõi đăng xuất chung (dọn cache tài khoản, gỡ chủ đơn / voucher khỏi giỏ)
  const handleLogoutConfirm = useLogout()

  const handleLogoutPress = useCallback(() => {
    openLogoutSheet(handleLogoutConfirm)
  }, [openLogoutSheet, handleLogoutConfirm])

  if (needsUserInfo || !userInfo) {
    return (
      <ScreenContainer
        edges={['top', 'bottom']}
        style={{
          backgroundColor: isDark ? colors.background.dark : '#ffffff',
        }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <LoginPanel showLogo />
        </ScrollView>
      </ScreenContainer>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.profileCard,
            { backgroundColor: theme.bg },
            animatedStyle,
          ]}
          renderToHardwareTextureAndroid
        >
          <GestureScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: bottomPadding }}
          >
            {/* Avatar + tên + sđt — scroll cùng nội dung */}
            <View
              style={[
                styles.profileHero,
                { paddingTop: STATIC_TOP_INSET + AVATAR_TOP },
              ]}
            >
              <View
                style={[
                  styles.avatarWrap,
                  { width: AVATAR_SIZE, height: AVATAR_SIZE },
                ]}
              >
                {userInfo?.image ? (
                  <Image
                    source={{
                      uri: /^https?:\/\//i.test(userInfo.image)
                        ? userInfo.image
                        : `${publicFileURL}/${userInfo.image.replace(/^\//, '')}`,
                      width: AVATAR_SIZE * 2,
                      height: AVATAR_SIZE * 2,
                    }}
                    style={styles.avatarImage}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                ) : (
                  <View
                    style={[
                      styles.avatarFallback,
                      { backgroundColor: theme.avatarFallback },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarFallbackText,
                        { color: theme.textMuted },
                      ]}
                    >
                      {initials || 'U'}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[styles.nameText, { color: theme.text }]}
                numberOfLines={1}
              >
                {userInfo?.firstName} {userInfo?.lastName}
              </Text>
              <Text
                style={[styles.phoneText, { color: theme.textMuted }]}
                numberOfLines={1}
              >
                {userInfo?.phonenumber ||
                  t(
                    'profile.contactInfo.noPhone',
                    'Chưa cập nhật số điện thoại',
                  )}
              </Text>
            </View>
            {/* Group 1: Profile customization */}
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              <ProfileMenuItem
                icon={Camera}
                iconColor={ICON_COLORS.blue}
                title={t('profile.changeAvatar')}
                onPress={avatar.open}
                textColor={theme.text}
                textMuted={theme.textMuted}
                variant="primary"
                primaryColor={
                  isDark ? colors.primary.dark : colors.primary.light
                }
              />
            </View>

            {/* Group 2: Personal page */}
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              <ProfileMenuItem
                icon={User}
                iconColor={ICON_COLORS.red}
                title={t('profile.generalInfo.title', 'Thông tin cá nhân')}
                onPress={openGeneralInfo}
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
            </View>

            {/* Group 3: General features */}
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              <ProfileMenuItem
                icon={ClipboardList}
                iconColor={ICON_COLORS.purple}
                title={t('profile.orderHistory.title', 'Lịch sử đơn hàng')}
                onPress={openOrdersHistory}
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
              <View
                style={[
                  styles.menuItemDivider,
                  { backgroundColor: theme.divider },
                ]}
              />
              <ProfileMenuItem
                icon={Gift}
                iconColor={ICON_COLORS.orange}
                title={t('profile.giftCard.title', 'Thẻ quà tặng & Xu')}
                onPress={openGiftCard}
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
              <>
                <View
                  style={[
                    styles.menuItemDivider,
                    { backgroundColor: theme.divider },
                  ]}
                />
                <ProfileMenuItem
                  icon={Trophy}
                  iconColor={ICON_COLORS.green}
                  title={t('profile.loyaltyPoint.title', 'Điểm tích lũy')}
                  onPress={openPoints}
                  textColor={theme.text}
                  textMuted={theme.textMuted}
                />
              </>
            </View>

            {/* Group 4: Cài đặt — bốn mục tuỳ chọn app (ngôn ngữ, giao diện,
                cỡ chữ, xoá tài khoản) đã chuyển sang app/profile/settings.tsx.
                Màn này giữ phần dữ liệu tài khoản, không trộn tuỳ chọn app. */}
            <View
              style={[profileCardStyles.card, { backgroundColor: theme.card }]}
            >
              <ProfileMenuItem
                icon={Settings}
                iconColor={ICON_COLORS.indigo}
                title={t('profile.settings', 'Cài đặt')}
                onPress={openSettings}
                textColor={theme.text}
                textMuted={theme.textMuted}
              />
            </View>

            <TouchableOpacity
              style={[
                styles.logoutButton,
                {
                  backgroundColor:
                    colors.destructive[isDark ? 'dark' : 'light'],
                },
              ]}
              onPress={handleLogoutPress}
            >
              <Text style={[styles.logoutText, { color: '#ffffff' }]}>
                {t('profile.logout.title', 'Đăng xuất')}
              </Text>
            </TouchableOpacity>
          </GestureScrollView>

          {/* ProfileHeader — 100% CartHeader structure, LayoutGrid + Pencil buttons */}
          <ProfileHeader
            onEdit={openEdit}
            onScan={openQRSelection}
            isDark={isDark}
          />
        </Animated.View>
      </GestureDetector>

      <AvatarPickerSheet {...avatar.sheetProps} isDark={isDark} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  profileCard: {
    flex: 1,
    overflow: 'visible',
  },
  scrollView: { flex: 1 },
  profileHero: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  avatarWrap: {
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 4,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontSize: 36,
    fontWeight: '700',
  },
  nameText: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  phoneText: {
    fontSize: 15,
  },
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 18,
    overflow: 'hidden',
  },
  menuItemDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 46,
  },
  logoutButton: {
    marginTop: 24,
    marginHorizontal: 16,
    marginBottom: 16,
    alignSelf: 'stretch',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
  },
})

export default ProfileTest
