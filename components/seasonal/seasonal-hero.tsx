import { Image } from 'expo-image'
import { memo, useCallback, useEffect, useState } from 'react'
import { StyleSheet, View, useColorScheme } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { Images } from '@/assets/images'
import { NotificationBell } from '@/components/notification/notification-bell'
import { colors } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  SEASONAL_HERO_HEIGHT,
  SEASONAL_SCENE_COLORS,
  type SeasonalTheme,
} from '@/constants/seasonal-theme.constant'
import { useEffectActive } from '@/hooks/use-effect-active'
import { useFireworksOncePerDay } from '@/hooks/use-fireworks-once-per-day'
import { useSeasonalEffectsAllowed } from '@/hooks/use-seasonal-effects-allowed'

import { FireworksEffect } from './fireworks-effect'
import { NoelScene } from './noel-scene'
import { SnowEffect } from './snow-effect'
import { TetScene } from './tet-scene'

const CURVE_HEIGHT = 22

export const SeasonalHero = memo(function SeasonalHero({
  theme,
}: {
  theme: SeasonalTheme
}) {
  const isDark = useColorScheme() === 'dark'
  const allowed = useSeasonalEffectsAllowed()
  const { shouldPlay, markPlayed } = useFireworksOncePerDay()
  const active = useEffectActive()
  const [playing, setPlaying] = useState(false)

  // Bắt đầu khi Home đang hiện (focus + app active) và hôm nay chưa phát.
  // Tính lại mỗi lần focus/AppState đổi nên sang ngày VN mới sẽ phát lại.
  if (
    !playing &&
    active &&
    allowed &&
    shouldPlay &&
    theme.effect === 'fireworks'
  ) {
    setPlaying(true)
  }

  useEffect(() => {
    // Đánh dấu ngay khi chùm đầu nổ để thoát app giữa chừng không phát lại.
    if (playing) markPlayed()
  }, [playing, markPlayed])

  const handleDone = useCallback(() => setPlaying(false), [])

  const bg = isDark ? colors.background.dark : colors.background.light

  return (
    <View testID="seasonal-hero" style={styles.hero}>
      {theme.id === 'noel' ? <NoelScene /> : <TetScene />}
      {allowed && theme.effect === 'snow' && <SnowEffect />}
      {allowed && playing && <FireworksEffect onDone={handleDone} />}
      <View style={styles.bar}>
        {/* Logo thật, tô trắng toàn bộ: chữ TREND cam trên nền đỏ và pháo hoa
            phía sau thì không đọc được. Cùng cỡ logo ở header ngoài mùa lễ */}
        <Image
          testID="seasonal-hero-logo"
          source={Images.Brand.LogoWhite}
          style={styles.logo}
          contentFit="contain"
          tintColor={SEASONAL_SCENE_COLORS.shared.white}
        />
        <NotificationBell
          color={SEASONAL_SCENE_COLORS.shared.white}
          badgeBorderColor={SEASONAL_SCENE_COLORS.shared.white}
        />
      </View>
      <Svg
        style={styles.curve}
        viewBox={`0 0 300 ${CURVE_HEIGHT}`}
        preserveAspectRatio="none"
        pointerEvents="none"
      >
        <Path d="M0 22 V12 Q150 -10 300 12 V22Z" fill={bg} />
      </Svg>
    </View>
  )
})

const styles = StyleSheet.create({
  hero: { height: SEASONAL_HERO_HEIGHT, overflow: 'hidden' },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: STATIC_TOP_INSET,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logo: { width: 120, height: 32 },
  curve: {
    position: 'absolute',
    left: -2,
    right: -2,
    bottom: -1,
    height: CURVE_HEIGHT,
  },
})
