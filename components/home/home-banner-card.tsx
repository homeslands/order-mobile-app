/**
 * HomeBannerCard — banner khuyến mãi dạng thẻ bo góc, dùng trong mùa lễ khi
 * đầu Home nhường chỗ cho SeasonalHero. Rộng SCREEN_W - 32 (lề 16 hai bên),
 * cao theo tỉ lệ ảnh (mặc định 16:9 khi chưa đo). Rỗng và không đang tải thì
 * ẩn hẳn.
 */
import { memo, useCallback, useRef, useState } from 'react'
import { Dimensions, View } from 'react-native'

import { Skeleton } from '@/components/ui'
import type { IBanner } from '@/types'

import SwiperBanner from './swipper-banner'

const CARD_W = Dimensions.get('window').width - 32
const DEFAULT_ASPECT = 16 / 9

export const HomeBannerCard = memo(function HomeBannerCard({
  banners,
  loading,
}: {
  banners: IBanner[]
  loading: boolean
}) {
  // Khung theo tỉ lệ thật của ảnh (đo khi tải): ảnh "contain" lấp kín khung
  // nên góc bo nằm trên chính ảnh, không cắt chữ. Lấy tỉ lệ ảnh đầu tiên báo
  // về — các banner cùng một tỉ lệ của admin, khung không nhảy theo từng slide.
  const [aspect, setAspect] = useState(DEFAULT_ASPECT)
  const measured = useRef(false)
  const onImageAspect = useCallback((ratio: number) => {
    if (measured.current) return
    measured.current = true
    setAspect(ratio)
  }, [])
  if (!loading && banners.length === 0) return null
  const cardH = Math.round(CARD_W / aspect)

  return (
    <View
      testID="home-banner-card"
      className="mx-4 mt-4"
      style={{
        width: CARD_W,
        height: cardH,
        borderRadius: 16,
        overflow: 'hidden',
      }}
    >
      {loading ? (
        <Skeleton className="h-full w-full rounded-2xl" />
      ) : (
        <SwiperBanner
          bannerData={banners}
          height={cardH}
          width={CARD_W}
          onImageAspect={onImageAspect}
        />
      )}
    </View>
  )
})
