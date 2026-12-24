/**
 * Hai nút đầu Menu: "Tất cả" | "Gói của tôi · {n} ly" — n là số ly còn thêm
 * được hôm nay (trừ ly đang có trong giỏ gói của gói này). Đang ở nguồn gói thì
 * thêm một dòng tóm tắt gói + hạn dùng. Chỉ hiện khi khách dùng được gói.
 *
 * Tự đọc giỏ ở đây (không qua màn Menu) để thêm / bớt món chỉ vẽ lại khối nhỏ
 * này, không vẽ lại cả danh sách.
 */
import { router } from 'expo-router'
import { memo, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'

import { AnimatedText } from '@/components/ui/animated-text'
import { Text } from '@/components/ui/text'
import { colors, SPRING_CONFIGS } from '@/constants'
import { TAB_ROUTES } from '@/constants/navigation.config'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { useMenuSourceStore } from '@/stores/menu-source.store'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import { lastUsableDay } from '@/utils/service-package'
import { countCups } from '@/utils/service-package-order'

const TRACK_PAD = 3

/**
 * Mở tab Menu ở nguồn "Gói của tôi" (nút trên thẻ gói). Các màn gói nằm ở root
 * stack ⇒ dismissTo: navigate từ đó dựng thêm một bộ tab chồng lên bộ cũ.
 */
export function openPackageMenu() {
  useMenuSourceStore.getState().setSource('package')
  router.dismissTo(TAB_ROUTES.MENU)
}

export const MenuSourceTabs = memo(function MenuSourceTabs() {
  const { t } = useTranslation('menu')
  const isDark = useColorScheme() === 'dark'
  const primary = usePrimaryColor()
  const { pkg, enabled } = useServicePackageUse()
  const source = useMenuSourceStore((s) => s.source)
  const setSource = useMenuSourceStore((s) => s.setSource)
  const pkgSlug = pkg?.slug
  const cupsInCart = useOrderFlowStore((s) =>
    pkgSlug && s.orderingData?.servicePackageSlug === pkgSlug
      ? countCups(s.orderingData.orderItems ?? [])
      : 0,
  )

  const isPackage = source === 'package'
  const trackBg = isDark ? colors.border.dark : colors.border.light
  const allPillBg = isDark ? colors.gray[700] : colors.card.light
  const fg = isDark ? colors.foreground.dark : colors.foreground.light
  const muted = isDark
    ? colors.mutedForeground.dark
    : colors.mutedForeground.light
  const packageFg = colors.white.light
  const packagePillBg = colors.card.dark

  // Viên nền trượt trên UI thread: 0 = Tất cả, 1 = Gói của tôi (cùng hiệu ứng
  // với tab màn sửa đơn). Chạy ngay lúc bấm, trước khi đổi nguồn: đổi nguồn vẽ
  // lại cả danh sách món, đợi xong mới trượt thì viên nền đứng khựng.
  const tabPos = useSharedValue(isPackage ? 1 : 0)
  const trackWidth = useSharedValue(0)
  const slideTo = useCallback(
    (pos: 0 | 1) => {
      tabPos.set(withSpring(pos, SPRING_CONFIGS.segmentThumb))
    },
    [tabPos],
  )
  // Nguồn đổi từ nơi khác (nút trên thẻ gói, gói hết hạn…)
  useEffect(() => slideTo(isPackage ? 1 : 0), [isPackage, slideTo])

  const selectAll = useCallback(() => {
    slideTo(0)
    setSource('all')
  }, [slideTo, setSource])
  const selectPackage = useCallback(() => {
    slideTo(1)
    setSource('package')
  }, [slideTo, setSource])

  const handleTrackLayout = useCallback(
    (e: LayoutChangeEvent) => {
      trackWidth.set(e.nativeEvent.layout.width)
    },
    [trackWidth],
  )
  const thumbStyle = useAnimatedStyle(() => {
    const segW = Math.max(0, (trackWidth.value - TRACK_PAD * 2) / 2)
    return {
      width: segW,
      transform: [{ translateX: tabPos.value * segW }],
      backgroundColor: interpolateColor(
        tabPos.value,
        [0, 1],
        [allPillBg, packagePillBg],
      ),
    }
  }, [allPillBg, packagePillBg])
  // Chữ đổi màu theo viên nền: đổi ngay thì chữ trắng nằm trên nền sáng một lúc
  const allLabelStyle = useAnimatedStyle(
    () => ({ color: interpolateColor(tabPos.value, [0, 1], [fg, muted]) }),
    [fg, muted],
  )
  const packageLabelStyle = useAnimatedStyle(
    () => ({
      color: interpolateColor(tabPos.value, [0, 1], [muted, packageFg]),
    }),
    [muted, packageFg],
  )

  if (!enabled || !pkg) return null

  const remaining = Math.max(0, pkg.remainingToday - cupsInCart)
  const packageLabel = t('menu.sourcePackage', { count: remaining })

  return (
    <View style={s.wrap}>
      <View
        style={[s.track, { backgroundColor: trackBg }]}
        onLayout={handleTrackLayout}
      >
        <Animated.View
          testID="menu-source-thumb"
          pointerEvents="none"
          style={[s.thumb, thumbStyle]}
        />
        <Pressable
          style={s.segment}
          onPress={selectAll}
          accessibilityRole="tab"
          accessibilityState={{ selected: !isPackage }}
        >
          <View style={s.pill}>
            <AnimatedText
              className="font-sans-semibold"
              style={[s.label, allLabelStyle]}
            >
              {t('menu.sourceAll')}
            </AnimatedText>
          </View>
        </Pressable>
        <Pressable
          style={s.segment}
          onPress={selectPackage}
          accessibilityRole="tab"
          accessibilityLabel={packageLabel}
          accessibilityState={{ selected: isPackage }}
        >
          <View style={s.pill}>
            <AnimatedText
              className="font-sans-semibold"
              style={[s.label, packageLabelStyle]}
            >
              {t('menu.sourcePackageName')}
            </AnimatedText>
            <View style={[s.badge, { backgroundColor: primary }]}>
              <Text style={[s.badgeText, { color: colors.white.light }]}>
                {t('menu.sourcePackageCount', { count: remaining })}
              </Text>
            </View>
          </View>
        </Pressable>
      </View>

      {isPackage && (
        <View testID="menu-package-summary" style={s.summary}>
          <Text style={[s.summaryText, { color: muted }]} numberOfLines={1}>
            {t('menu.packageSummary', {
              name: pkg.name,
              left: remaining,
              remaining: pkg.remainingQuantity,
              total: pkg.quantity,
            })}
          </Text>
          <Text style={[s.summaryText, { color: muted }]}>
            {t('menu.packageExpiry', {
              date: lastUsableDay(pkg.endAt).format('DD/MM'),
            })}
          </Text>
        </View>
      )}
    </View>
  )
})

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  track: { flexDirection: 'row', borderRadius: 12, padding: TRACK_PAD },
  thumb: {
    position: 'absolute',
    top: TRACK_PAD,
    bottom: TRACK_PAD,
    left: TRACK_PAD,
    borderRadius: 10,
  },
  segment: { flex: 1 },
  pill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  label: { fontSize: 14 },
  badge: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryText: { flexShrink: 1, fontSize: 12 },
})
