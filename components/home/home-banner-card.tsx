/**
 * HomeBannerCard — banner khuyến mãi dạng thẻ bo góc, dùng trong mùa lễ khi
 * đầu Home nhường chỗ cho SeasonalHero. Rộng SCREEN_W - 32 (lề 16 hai bên),
 * cao theo tỉ lệ ảnh (mặc định 16:9 khi chưa đo, cao nhất 4:5). Rỗng và không
 * đang tải thì ẩn hẳn.
 */
import { memo, useState } from 'react'
import { Dimensions, View } from 'react-native'

import { Skeleton } from '@/components/ui'
import type { IBanner } from '@/types'

import SwiperBanner from './swipper-banner'

const CARD_W = Dimensions.get('window').width - 32
const DEFAULT_ASPECT = 16 / 9
/** Khung cao nhất. Ảnh dọc hơn nữa vẫn hiện đủ, hai bên lấp bằng ảnh làm mờ. */
const MIN_ASPECT = 4 / 5

export const HomeBannerCard = memo(function HomeBannerCard({
  banners,
  loading,
}: {
  banners: IBanner[]
  loading: boolean
}) {
  // Khung theo tỉ lệ thật của ảnh (đo khi tải): ảnh "contain" lấp kín khung
  // nên góc bo nằm trên chính ảnh, không cắt chữ. Chỉ slide đầu báo tỉ lệ,
  // khung không nhảy theo từng slide.
  const [aspect, setAspect] = useState(DEFAULT_ASPECT)
  if (!loading && banners.length === 0) return null
  const cardH = Math.round(CARD_W / Math.max(aspect, MIN_ASPECT))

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
          onImageAspect={setAspect}
        />
      )}
    </View>
  )
})
