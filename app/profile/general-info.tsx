/**
 * Thông tin cá nhân — một màn xem + sửa (spec profile-info-merge): chạm dòng
 * nào sửa dòng đó trong sheet nhỏ, lưu ngay riêng trường ấy. Đổi ảnh đại diện
 * tại chỗ. Liên hệ: chưa xác thực / chưa có thì mở màn xác thực; đã xác thực
 * thì chỉ đọc (app chưa có luồng đổi số). Không còn màn Sửa riêng và nút Đăng
 * xuất ở đây (đã có ở tab Tài khoản).
 *
 * `?edit=dob` (từ lời nhắc ngày sinh) mở sẵn bánh xe ngày sinh.
 */
import dayjs from 'dayjs'
import { Image } from 'expo-image'
import { useFocusEffect, useLocalSearchParams } from 'expo-router'
import {
  Cake,
  Camera,
  Mail,
  MapPin,
  Phone,
  Store,
  User as UserIcon,
} from 'lucide-react-native'
import {
  memo,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FloatingHeader } from '@/components/navigation/floating-header'
import { AvatarPickerSheet } from '@/components/profile/avatar-picker-sheet'
import {
  DateOfBirthWheelPicker,
  type DateOfBirthWheelPickerRef,
} from '@/components/profile/date-of-birth-wheel-picker'
import { AddressSheet } from '@/components/profile/info/address-sheet'
import { NameSheet } from '@/components/profile/info/name-sheet'
import { ProfileInfoRow } from '@/components/profile/info/profile-info-row'
import { Text } from '@/components/ui/text'
import { ROUTE, colors, publicFileURL } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useAvatarPicker } from '@/hooks/use-avatar-picker'
import { useRunAfterTransition } from '@/hooks/use-run-after-transition'
import { useUpdateProfileField } from '@/hooks/use-update-profile-field'
import { navigateNative } from '@/lib/navigation'
import { useUserStore } from '@/stores'
import { fromUserDob, toDobPayload } from '@/utils/profile-fields'

type Route = Parameters<typeof navigateNative.push>[0]

const AVATAR = 84
const CAMERA = 28

function avatarUri(image: string): string {
  return /^https?:\/\//i.test(image)
    ? image
    : `${publicFileURL}/${image.replace(/^\//, '')}`
}

export default function GeneralInfo() {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const { edit } = useLocalSearchParams<{ edit?: string }>()
  const userInfo = useUserStore((s) => s.userInfo)
  const avatar = useAvatarPicker()
  const { save } = useUpdateProfileField()

  const [sheet, setSheet] = useState<'name' | 'address' | null>(null)
  const wheelRef = useRef<DateOfBirthWheelPickerRef>(null)

  // Hết phiên / đăng xuất ở nơi khác: rời màn đúng một lần — chỉ khi màn đang
  // focus (đang nằm dưới màn xác thực thì back sẽ pop nhầm màn trên)
  const leftRef = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (!userInfo && !leftRef.current) {
        leftRef.current = true
        navigateNative.back()
      }
    }, [userInfo]),
  )

  // Từ lời nhắc ngày sinh: mở sẵn bánh xe sau khi chuyển màn xong
  useRunAfterTransition(() => {
    if (edit === 'dob') wheelRef.current?.open()
  }, [])

  const openName = useCallback(() => setSheet('name'), [])
  const openAddress = useCallback(() => setSheet('address'), [])
  const closeSheet = useCallback(() => setSheet(null), [])
  const openDob = useCallback(() => wheelRef.current?.open(), [])
  const saveDob = useCallback(
    (ymd: string) => save({ dob: toDobPayload(ymd) }),
    [save],
  )
  const openVerifyPhone = useCallback(
    () =>
      navigateNative.push(ROUTE.CLIENT_PROFILE_VERIFY_PHONE_NUMBER as Route),
    [],
  )
  const openVerifyEmail = useCallback(
    () => navigateNative.push(ROUTE.CLIENT_PROFILE_VERIFY_EMAIL as Route),
    [],
  )

  const dobYmd = fromUserDob(userInfo?.dob)
  const fullName = useMemo(
    () =>
      [userInfo?.lastName, userInfo?.firstName]
        .map((s) => s?.trim())
        .filter(Boolean)
        .join(' '),
    [userInfo?.lastName, userInfo?.firstName],
  )

  const pageBg = isDark ? colors.background.dark : colors.background.light

  // Không còn tài khoản: giữ khung có header (nút back) — không để màn trắng
  if (!userInfo) {
    return (
      <View style={[s.container, { backgroundColor: pageBg }]}>
        <FloatingHeader title={t('profile.generalInfo.title')} disableBlur />
      </View>
    )
  }

  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const add = t('profile.info.add')
  const verifiedTag = (ok: boolean) =>
    ok
      ? { text: t('profile.contactInfo.verified'), tone: 'ok' as const }
      : { text: t('profile.contactInfo.notVerified'), tone: 'warn' as const }
  const phoneOk = !!userInfo.isVerifiedPhonenumber
  const hasEmail = !!userInfo.email?.trim()
  const emailOk = hasEmail && !!userInfo.isVerifiedEmail
  const initials = (
    (userInfo.lastName?.trim().charAt(0) ?? '') +
    (userInfo.firstName?.trim().charAt(0) ?? '')
  ).toUpperCase()

  return (
    <View style={[s.container, { backgroundColor: pageBg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          // Dưới vùng chuyển màu của header (STATIC_TOP_INSET + 78) — avatar
          // không bị phủ; cuộn lên thì trượt dưới header như tab Tài khoản
          paddingTop: STATIC_TOP_INSET + 80,
          paddingBottom: bottom + 32,
        }}
      >
        {/* Đầu trang cuộn cùng nội dung */}
        <View style={s.hero}>
          <View style={s.avatarWrap}>
            <View
              style={[
                s.avatar,
                {
                  backgroundColor: isDark
                    ? colors.card.dark
                    : colors.border.light,
                },
              ]}
            >
              {userInfo.image ? (
                <Image
                  source={{ uri: avatarUri(userInfo.image) }}
                  style={s.avatarImage}
                  contentFit="cover"
                  cachePolicy="disk"
                />
              ) : (
                <Text
                  className="font-sans-bold"
                  style={[s.initials, { color: subColor }]}
                >
                  {initials || 'U'}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={avatar.open}
              activeOpacity={0.7}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('profile.info.changePhoto')}
              style={[
                s.camera,
                {
                  backgroundColor: isDark
                    ? colors.card.dark
                    : colors.card.light,
                  borderColor: pageBg,
                },
              ]}
            >
              <Camera size={14} color={textColor} />
            </TouchableOpacity>
          </View>
          {!!fullName && (
            <Text
              className="font-sans-semibold"
              style={[s.name, { color: textColor }]}
              numberOfLines={1}
            >
              {fullName}
            </Text>
          )}
        </View>

        <Group title={t('profile.info.profileGroup')} isDark={isDark}>
          <ProfileInfoRow
            testID="info-name"
            Icon={UserIcon}
            label={t('profile.contactInfo.name')}
            value={fullName}
            emptyLabel={add}
            onPress={openName}
            first
            isDark={isDark}
          />
          <ProfileInfoRow
            testID="info-dob"
            Icon={Cake}
            label={t('profile.dobInfo')}
            value={dobYmd ? dayjs(dobYmd).format('DD/MM/YYYY') : ''}
            emptyLabel={add}
            onPress={openDob}
            first={false}
            isDark={isDark}
          />
          <ProfileInfoRow
            testID="info-address"
            Icon={MapPin}
            label={t('profile.contactInfo.address')}
            value={userInfo.address}
            emptyLabel={add}
            onPress={openAddress}
            first={false}
            isDark={isDark}
          />
        </Group>
        {!dobYmd && (
          <Text style={[s.note, { color: subColor }]}>
            {t('profile.info.dobNudge')}
          </Text>
        )}

        <Group title={t('profile.contactInfo.title')} isDark={isDark}>
          <ProfileInfoRow
            testID="info-phone"
            Icon={Phone}
            label={t('profile.contactInfo.phone')}
            value={userInfo.phonenumber}
            emptyLabel={add}
            tag={verifiedTag(phoneOk)}
            onPress={phoneOk ? undefined : openVerifyPhone}
            first
            isDark={isDark}
          />
          <ProfileInfoRow
            testID="info-email"
            Icon={Mail}
            label={t('profile.contactInfo.email')}
            value={userInfo.email}
            emptyLabel={add}
            tag={hasEmail ? verifiedTag(emailOk) : undefined}
            onPress={emailOk ? undefined : openVerifyEmail}
            first={false}
            isDark={isDark}
          />
        </Group>

        {!!userInfo.branch && (
          <Group title={t('profile.contactInfo.branch')} isDark={isDark}>
            <ProfileInfoRow
              testID="info-branch"
              Icon={Store}
              label={userInfo.branch.name}
              value={userInfo.branch.address}
              emptyLabel=""
              first
              isDark={isDark}
            />
          </Group>
        )}
      </ScrollView>

      {/* Header như tab Tài khoản: lớp chuyển màu + nút kính, không blur */}
      <FloatingHeader title={t('profile.generalInfo.title')} disableBlur />

      <NameSheet
        visible={sheet === 'name'}
        onDismiss={closeSheet}
        lastName={userInfo.lastName}
        firstName={userInfo.firstName}
        onSave={save}
      />
      <AddressSheet
        visible={sheet === 'address'}
        onDismiss={closeSheet}
        address={userInfo.address}
        onSave={save}
      />
      <DateOfBirthWheelPicker
        ref={wheelRef}
        value={dobYmd}
        onSelect={saveDob}
      />
      <AvatarPickerSheet {...avatar.sheetProps} isDark={isDark} />
    </View>
  )
}

/** Nhóm kiểu iOS: tiêu đề nhỏ + thẻ trắng (viền ở chế độ tối). */
const Group = memo(function Group({
  title,
  isDark,
  children,
}: {
  title: string
  isDark: boolean
  children: ReactNode
}) {
  return (
    <>
      <Text
        style={[
          s.groupTitle,
          { color: isDark ? colors.gray[400] : colors.gray[500] },
        ]}
      >
        {title}
      </Text>
      <View
        style={[
          s.group,
          {
            backgroundColor: isDark ? colors.card.dark : colors.card.light,
            borderWidth: isDark ? 1 : 0,
            borderColor: colors.border.dark,
          },
        ]}
      >
        {children}
      </View>
    </>
  )
})

const s = StyleSheet.create({
  container: { flex: 1 },
  hero: { alignItems: 'center', paddingHorizontal: 24 },
  avatarWrap: { width: AVATAR, height: AVATAR },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: { width: '100%', height: '100%' },
  initials: { fontSize: 24 },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: CAMERA,
    height: CAMERA,
    borderRadius: CAMERA / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 18, marginTop: 12 },
  groupTitle: {
    fontSize: 12,
    paddingHorizontal: 32,
    marginTop: 24,
    marginBottom: 8,
  },
  group: { marginHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  note: { fontSize: 12, paddingHorizontal: 32, marginTop: 8 },
})
