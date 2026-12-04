/**
 * HomeGreeting — dòng lời chào ngay dưới banner trên Home, thay cho header
 * logo: ảnh đại diện, "Xin chào, <tên>", và chuông thông báo.
 *
 * Cuộn theo nội dung như ZaloPay, không ghim trên cùng. Chưa đăng nhập thì chỉ
 * "Xin chào" — lời mời đăng nhập đã nằm trên thẻ số dư ngay bên dưới.
 *
 * Ảnh đại diện dùng đúng quy tắc URL của màn Profile: đường dẫn tương đối thì
 * ghép `publicFileURL`, URL tuyệt đối thì dùng thẳng.
 */
import { Image } from 'expo-image'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { View, useColorScheme } from 'react-native'

import { NotificationBell } from '@/components/notification/notification-bell'
import { Text } from '@/components/ui/text'
import { colors, publicFileURL } from '@/constants'
import { useUserStore } from '@/stores'

const AVATAR_SIZE = 40

function avatarUri(image: string): string {
  return /^https?:\/\//i.test(image)
    ? image
    : `${publicFileURL}/${image.replace(/^\//, '')}`
}

export const HomeGreeting = memo(function HomeGreeting({
  showBell = true,
}: {
  /** Trong mùa lễ chuông nằm trong SeasonalHero nên Home truyền false. */
  showBell?: boolean
}) {
  const { t } = useTranslation('home')
  const isDark = useColorScheme() === 'dark'
  const firstName = useUserStore((s) => s.userInfo?.firstName)
  const image = useUserStore((s) => s.userInfo?.image)

  const foreground = isDark ? colors.foreground.dark : colors.foreground.light
  const muted = isDark
    ? colors.mutedForeground.dark
    : colors.mutedForeground.light
  // Avatar dự phòng giống hệt màn Profile (nền border, chữ muted) — không
  // dùng cam: trên Home chỉ thẻ Xu được là mảng màu đậm.
  const avatarBg = isDark ? colors.card.dark : colors.border.light
  // Nút chuông là vòng tròn thẻ trắng trên nền trang xám.
  const bellBg = isDark ? colors.card.dark : colors.card.light

  return (
    <View className="flex-row items-center px-4 pb-2 pt-4">
      <View
        className="items-center justify-center overflow-hidden rounded-full"
        style={{
          width: AVATAR_SIZE,
          height: AVATAR_SIZE,
          backgroundColor: avatarBg,
        }}
      >
        {image ? (
          <Image
            source={{
              uri: avatarUri(image),
              width: AVATAR_SIZE * 2,
              height: AVATAR_SIZE * 2,
            }}
            style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
            contentFit="cover"
            cachePolicy="disk"
          />
        ) : (
          <Text
            className="font-sans-semibold"
            style={{ fontSize: 16, color: muted }}
          >
            {firstName ? firstName.charAt(0).toUpperCase() : ''}
          </Text>
        )}
      </View>

      <View className="ml-3 flex-1">
        {firstName ? (
          <>
            <Text className="font-sans" style={{ fontSize: 12, color: muted }}>
              {`${t('greeting.hello')},`}
            </Text>
            <Text
              className="font-sans-semibold"
              style={{ fontSize: 16, color: foreground }}
              numberOfLines={1}
            >
              {firstName}
            </Text>
          </>
        ) : (
          <Text
            className="font-sans-semibold"
            style={{ fontSize: 16, color: foreground }}
          >
            {t('greeting.hello')}
          </Text>
        )}
      </View>

      {/* 44pt: vùng chạm tối thiểu theo Apple HIG. */}
      {showBell && (
        <View
          testID="home-bell"
          className="items-center justify-center rounded-full"
          style={{ width: 44, height: 44, backgroundColor: bellBg }}
        >
          <NotificationBell color={foreground} size={20} />
        </View>
      )}
    </View>
  )
})
