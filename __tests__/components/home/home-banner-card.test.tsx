import { act, render, screen } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'

import { HomeBannerCard } from '@/components/home/home-banner-card'

const mockSwiper: { onImageAspect?: (r: number) => void } = {}
jest.mock('@/components/home/swipper-banner', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    __esModule: true,
    default: (p: {
      width?: number
      height: number
      onImageAspect?: (r: number) => void
    }) => {
      mockSwiper.onImageAspect = p.onImageAspect
      return h(Text, { testID: 'swiper' }, `${p.width}x${p.height}`)
    },
  }
})

jest.mock('@/components/ui', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Text } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { Skeleton: () => h(Text, { testID: 'skeleton' }, 'sk') }
})

const W = Dimensions.get('window').width - 32
const H = Math.round((W * 9) / 16)

afterEach(() => {
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe('HomeBannerCard', () => {
  it('HB1 thẻ rộng SCREEN_W - 32, cao 16:9, swiper nhận width', () => {
    render(
      <HomeBannerCard banners={[{ slug: 'b' } as never]} loading={false} />,
    )
    const card = StyleSheet.flatten(
      screen.getByTestId('home-banner-card').props.style,
    )
    expect(card.width).toBe(W)
    expect(card.height).toBe(H)
    expect(screen.getByTestId('swiper').props.children).toBe(`${W}x${H}`)
  })

  it('HB2 loading: skeleton', () => {
    render(<HomeBannerCard banners={[]} loading />)
    expect(screen.getByTestId('skeleton')).toBeTruthy()
    expect(screen.queryByTestId('swiper')).toBeNull()
  })

  it('HB3 rỗng và không loading: null', () => {
    render(<HomeBannerCard banners={[]} loading={false} />)
    expect(screen.queryByTestId('home-banner-card')).toBeNull()
  })

  // Góp ý trên máy: bo góc phải nằm trên chính ảnh. Ảnh "contain" lệch tỉ lệ
  // khung để lại dải trống, góc bo rơi vào dải đó — nên khung theo đúng tỉ lệ
  // ảnh (đo khi tải), ảnh lấp kín khung và được bo, không cắt chữ. Không nền
  // thẻ riêng.
  it('HB4 khung bo 16 và cắt nội dung, không nền thẻ riêng', () => {
    render(
      <HomeBannerCard banners={[{ slug: 'b' } as never]} loading={false} />,
    )
    const card = StyleSheet.flatten(
      screen.getByTestId('home-banner-card').props.style,
    )
    expect(card.borderRadius).toBe(16)
    expect(card.overflow).toBe('hidden')
    expect(card.backgroundColor).toBeUndefined()
  })

  it('HB5 khung theo tỉ lệ thật của ảnh banner', () => {
    render(
      <HomeBannerCard banners={[{ slug: 'b' } as never]} loading={false} />,
    )
    act(() => mockSwiper.onImageAspect?.(2))
    const card = StyleSheet.flatten(
      screen.getByTestId('home-banner-card').props.style,
    )
    const h2 = Math.round(W / 2)
    expect(card.height).toBe(h2)
    expect(screen.getByTestId('swiper').props.children).toBe(`${W}x${h2}`)
  })

  // Staging có banner 323×830: khung theo đúng tỉ lệ ảnh cao hơn cả màn hình.
  it('HB6 ảnh dọc quá 4:5: khung dừng ở 4:5', () => {
    render(
      <HomeBannerCard banners={[{ slug: 'b' } as never]} loading={false} />,
    )
    act(() => mockSwiper.onImageAspect?.(323 / 830))
    const card = StyleSheet.flatten(
      screen.getByTestId('home-banner-card').props.style,
    )
    expect(card.height).toBe(Math.round((W * 5) / 4))
  })
})
