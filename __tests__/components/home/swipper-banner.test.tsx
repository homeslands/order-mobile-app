// Ảnh banner hiện ĐỦ, không bị cắt: khung theo tỉ lệ 16:9 của ảnh admin, ảnh
// dùng contentFit "contain". Ảnh đúng 16:9 vừa khít (giống cover); ảnh lệch tỉ
// lệ (vd. 21:9) hiện đủ với dải trống thay vì bị cắt chữ âm thầm.
import { render } from '@testing-library/react-native'
import { Dimensions, StyleSheet, type ViewStyle } from 'react-native'

import SwiperBanner from '@/components/home/swipper-banner'

const mockImageProps: Record<string, unknown>[] = []

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { View } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    Image: (p: Record<string, unknown>) => {
      mockImageProps.push(p)
      return h(View, null)
    },
  }
})

jest.mock('react-native-reanimated', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('react-native-reanimated/mock'),
)

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

it('SB1 ảnh banner hiện đủ, không cắt (contain)', () => {
  render(
    <SwiperBanner
      height={195}
      bannerData={[
        {
          slug: 'b1',
          createdAt: '',
          title: 'x',
          content: '',
          url: '',
          useButtonUrl: false,
          image: 'banner/b1.jpg',
          isActive: true,
          page: 'home',
        } as never,
      ]}
    />,
  )
  expect(mockImageProps.length).toBeGreaterThan(0)
  expect(mockImageProps[0].contentFit).toBe('contain')
})

it('SB2 prop width đổi bề ngang slide; mặc định là bề ngang màn hình', () => {
  const banner = {
    slug: 'b1',
    createdAt: '',
    title: 'x',
    content: '',
    url: '',
    useButtonUrl: false,
    image: 'banner/b1.jpg',
    isActive: true,
    page: 'home',
  } as never
  // FlashList không dựng item dưới jest (không có layout) nên đo khung ngoài.
  const slideWidth = (r: ReturnType<typeof render>) =>
    StyleSheet.flatten(
      (r.toJSON() as { props: { style: ViewStyle } }).props.style,
    ).width
  const custom = render(
    <SwiperBanner height={100} width={300} bannerData={[banner]} />,
  )
  expect(slideWidth(custom)).toBe(300)
  const def = render(<SwiperBanner height={100} bannerData={[banner]} />)
  expect(slideWidth(def)).toBe(Dimensions.get('window').width)
})

// Góp ý trên máy: chấm trắng nằm trên nền xám nhạt của Home (dải trống của
// ảnh "contain" / ngoài ảnh) nên không thấy — đặt chấm trên viên nền tối mờ.
it('SB3 chấm slide nằm trên viên nền tối mờ, căn giữa', () => {
  const banner = (slug: string) =>
    ({
      slug,
      createdAt: '',
      title: 'x',
      content: '',
      url: '',
      useButtonUrl: false,
      image: `banner/${slug}.jpg`,
      isActive: true,
      page: 'home',
    }) as never
  const r = render(
    <SwiperBanner height={100} bannerData={[banner('a'), banner('b')]} />,
  )
  const pill = StyleSheet.flatten(r.getByTestId('banner-dots').props.style)
  expect(pill.backgroundColor).toBeTruthy()
  expect(pill.backgroundColor).not.toBe('transparent')
  expect(pill.borderRadius).toBeGreaterThanOrEqual(8)
  expect(pill.paddingHorizontal).toBeGreaterThan(0)
})

it('SB4 báo tỉ lệ thật của ảnh khi tải xong (rộng / cao)', () => {
  mockImageProps.length = 0
  const onImageAspect = jest.fn()
  render(
    <SwiperBanner
      height={100}
      onImageAspect={onImageAspect}
      bannerData={[
        {
          slug: 'b1',
          createdAt: '',
          title: 'x',
          content: '',
          url: '',
          useButtonUrl: false,
          image: 'banner/b1.jpg',
          isActive: true,
          page: 'home',
        } as never,
      ]}
    />,
  )
  const onLoad = mockImageProps[0].onLoad as (e: unknown) => void
  onLoad({ source: { width: 2000, height: 1000 } })
  expect(onImageAspect).toHaveBeenCalledWith(2)
})
