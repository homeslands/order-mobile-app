import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { Image } from 'expo-image'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Dimensions, Linking, Pressable, StyleSheet, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { Images } from '@/assets/images'
import {
  ROUTE,
  SPRING_CONFIGS,
  TIMING_CONFIGS,
  colors,
  publicFileURL,
} from '@/constants'
import { navigateNative } from '@/lib/navigation'
import { hexToRgba } from '@/lib/utils'
import type { IBanner } from '@/types'
import type { ImageSourcePropType } from 'react-native'

// ─── Constants ────────────────────────────────────────────────────────────────

const AUTO_SCROLL_INTERVAL = 3500
const ROUTE_VALUES = Object.values(ROUTE)
const DOT_SIZE = 7
const DOT_ACTIVE_WIDTH = 20
const DOT_GAP = 5

const SCREEN_W = Dimensions.get('window').width

// ─── Dot indicator ───────────────────────────────────────────────────────────

const BannerDot = React.memo(function BannerDot({
  isActive,
}: {
  isActive: boolean
}) {
  const width = useDerivedValue(() =>
    withSpring(
      isActive ? DOT_ACTIVE_WIDTH : DOT_SIZE,
      SPRING_CONFIGS.dotExpand,
    ),
  )
  const opacity = useDerivedValue(() =>
    withTiming(isActive ? 1 : 0.45, TIMING_CONFIGS.dotFade),
  )
  const style = useAnimatedStyle(() => ({
    width: width.value,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: '#fff',
    opacity: opacity.value,
  }))
  return <Animated.View style={style} />
})

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getBannerSource(banner: IBanner): ImageSourcePropType {
  if (banner.image) {
    if (banner.image.startsWith('http')) return { uri: banner.image }
    const url = publicFileURL
      ? `${publicFileURL}/${banner.image}`
      : banner.image
    return { uri: url }
  }
  return Images.Landing.Desktop
}

function extractPathname(url: string): string {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}

function isInternalRoute(url: string, routeValues: string[]): boolean {
  if (!url?.trim()) return true
  if (!url.startsWith('http://') && !url.startsWith('https://')) return true
  try {
    const pathname = new URL(url).pathname
    return routeValues.some(
      (r) => pathname === r || pathname.startsWith(r + '/'),
    )
  } catch {
    return true
  }
}

// ─── Slide item ───────────────────────────────────────────────────────────────

interface SlideItemProps {
  banner: IBanner
  slideHeight: number
  slideWidth: number
  onPress: (banner: IBanner) => void
  onImageAspect?: (ratio: number) => void
}

const SlideItem = React.memo(function SlideItem({
  banner,
  slideHeight,
  slideWidth,
  onPress,
  onImageAspect,
}: SlideItemProps) {
  const source = getBannerSource(banner)
  const [ratio, setRatio] = useState<number | null>(null)
  // Bỏ qua sai số làm tròn chiều cao khung
  const hasGap =
    ratio !== null && Math.abs((ratio * slideHeight) / slideWidth - 1) > 0.02
  const handleLoad = useCallback(
    (e: { source: { width: number; height: number } }) => {
      const { width, height } = e.source
      if (width <= 0 || height <= 0) return
      setRatio(width / height)
      onImageAspect?.(width / height)
    },
    [onImageAspect],
  )

  return (
    <Pressable
      onPress={() => onPress(banner)}
      style={{ width: slideWidth, height: slideHeight, overflow: 'hidden' }}
    >
      {hasGap && (
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={30}
          cachePolicy="memory-disk"
        />
      )}
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        // Hiện ĐỦ, không cắt chữ: ảnh lệch tỉ lệ khung (21:9, ảnh dọc) để lại
        // khoảng trống, lấp bằng chính ảnh làm mờ ở trên.
        contentFit="contain"
        contentPosition="center"
        cachePolicy="memory-disk"
        transition={250}
        onLoad={handleLoad}
      />
    </Pressable>
  )
})

// ─── Component ───────────────────────────────────────────────────────────────

interface SwiperBannerProps {
  bannerData: IBanner[]
  height: number
  /** Bề ngang slide và bước phân trang; mặc định bề ngang màn hình. */
  width?: number
  /** Báo tỉ lệ thật (rộng / cao) của ảnh đầu tiên khi tải xong. */
  onImageAspect?: (ratio: number) => void
}

const SwiperBanner = React.memo(function SwiperBanner({
  bannerData,
  height: slideHeight,
  width: slideWidth = SCREEN_W,
  onImageAspect,
}: SwiperBannerProps): React.ReactElement | null {
  const listRef = useRef<FlashListRef<IBanner>>(null)
  const count = bannerData.length

  const [activeIndex, setActiveIndex] = useState(0)
  const activeIndexRef = useRef(0)

  useEffect(() => {
    if (count <= 1) return
    const interval = setInterval(() => {
      const nextIndex = (activeIndexRef.current + 1) % count
      activeIndexRef.current = nextIndex
      setActiveIndex(nextIndex)
      listRef.current?.scrollToIndex({ index: nextIndex, animated: true })
    }, AUTO_SCROLL_INTERVAL)
    return () => clearInterval(interval)
  }, [count])

  const handleScrollEnd = useCallback(
    (e: { nativeEvent: { contentOffset: { x: number } } }) => {
      if (count <= 1) return
      const rawIndex = Math.round(e.nativeEvent.contentOffset.x / slideWidth)
      // Single-array circular paging: index is always in [0, count).
      // FlashList handles recycling without the triplication trick.
      const clamped = Math.max(0, Math.min(count - 1, rawIndex))
      activeIndexRef.current = clamped
      setActiveIndex(clamped)
    },
    [count, slideWidth],
  )

  const handleBannerPress = useCallback((banner: IBanner) => {
    const url = banner.url?.trim()
    if (!url) return
    const internal = isInternalRoute(url, ROUTE_VALUES)
    const dest = internal ? extractPathname(url) : url
    if (internal) {
      navigateNative.push(dest as Parameters<typeof navigateNative.push>[0])
    } else {
      Linking.openURL(dest).catch(() => {})
    }
  }, [])

  const renderItem = useCallback(
    ({ item: banner, index }: { item: IBanner; index: number }) => (
      <SlideItem
        banner={banner}
        slideHeight={slideHeight}
        slideWidth={slideWidth}
        onPress={handleBannerPress}
        onImageAspect={index === 0 ? onImageAspect : undefined}
      />
    ),
    [slideHeight, slideWidth, handleBannerPress, onImageAspect],
  )

  const keyExtractor = useCallback(
    (_: IBanner, index: number) => index.toString(),
    [],
  )

  if (!count) return null

  return (
    <View style={{ width: slideWidth, height: slideHeight }}>
      <FlashList
        ref={listRef}
        data={bannerData}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
      />

      {count > 1 && (
        <View style={s.dotsRow} pointerEvents="none">
          {/* Viên nền tối mờ: chấm trắng nổi trên mọi ảnh và cả nền xám của
              Home (dải trống khi ảnh lệch tỉ lệ) */}
          <View testID="banner-dots" style={s.dots}>
            {bannerData.map((_, i) => (
              <BannerDot key={i} isActive={i === activeIndex} />
            ))}
          </View>
        </View>
      )}
    </View>
  )
})

export default SwiperBanner

const s = StyleSheet.create({
  dotsRow: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DOT_GAP,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: hexToRgba(colors.foreground.light, 0.35),
  },
})
