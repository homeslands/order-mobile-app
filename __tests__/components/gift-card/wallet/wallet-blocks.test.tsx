// Các khối của ví xu ở tab "Thẻ quà" (spec 5.2, mô phỏng wallet-tab-v2.html):
// số dư + ba việc, banner đơn chờ, giao dịch gần đây, hai ô. Khối chỉ trình
// bày — dữ liệu và điều hướng do tab truyền vào.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { readFileSync } from 'fs'
import { StyleSheet } from 'react-native'
import { join } from 'path'

import { colors } from '@/constants'
import i18n from '@/i18n'

import { PendingOrderBanner } from '@/components/gift-card/wallet'

// Module native định dạng số (cart-price-calc) không có trong jest — định
// dạng bằng Intl như bản dự phòng JS
jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))

// NativeGesturePressable chạy trên gesture handler — trong test thay bằng
// Pressable thường giữ nguyên onPress (như test lưới nút ở Home)
jest.mock('@/components/navigation/native-gesture-pressable', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { Pressable } = require('react-native')
  const { createElement: h } = require('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    NativeGesturePressable: (p: { onPress?: () => void; children?: unknown }) =>
      h(Pressable, { onPress: p.onPress }, p.children),
  }
})

// Ảnh thẻ trong banner đơn chờ — không cần trong test
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('@/utils/product-image-url', () => ({
  getProductImageUrl: (p?: string) => (p ? `https://img/${p}` : null),
  IMAGE_PRESET: { THUMB: 200, HERO: 1080 },
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
afterEach(() => {
  jest.useRealTimers()
})

describe('Banner đơn chờ thanh toán', () => {
  const order = {
    slug: 'co1',
    status: 'pending',
    paymentStatus: '',
    orderDate: '',
    cardTitle: 'Thẻ 20k',
    cardPoint: 20000,
    cardImage: '',
  }

  it('tên thẻ + đồng hồ, bấm Thanh toán mở đúng đơn', () => {
    const onPay = jest.fn()
    render(
      <PendingOrderBanner
        pick={{ order, remainingMs: 750_000, others: 0 }}
        onPay={onPay}
        onExpire={jest.fn()}
      />,
    )
    expect(screen.getByText('Thẻ quà 20.000 đ')).toBeTruthy()
    expect(screen.getByText('Hết hạn sau 12:30')).toBeTruthy()
    fireEvent.press(screen.getByText('Thanh toán'))
    expect(onPay).toHaveBeenCalledWith('co1')
  })

  // Góp ý trên máy: khung vàng + đồng hồ trông như mẫu có sẵn — thành một
  // dòng trên thẻ trắng như các dòng giao dịch: ảnh thẻ nhỏ, tên thẻ, thời
  // gian còn lại, nút "Thanh toán" màu chính
  it('dòng trên thẻ trắng: ảnh thẻ, nút Thanh toán màu chính', () => {
    render(
      <PendingOrderBanner
        pick={{
          order: { ...order, cardImage: 'card.png' },
          remainingMs: 750_000,
          others: 0,
        }}
        onPay={jest.fn()}
        onExpire={jest.fn()}
      />,
    )
    expect(
      StyleSheet.flatten(screen.getByTestId('pending-order').props.style)
        .backgroundColor,
    ).toBe(colors.card.light)
    expect(screen.getByTestId('pending-thumb')).toBeTruthy()
    expect(
      StyleSheet.flatten(screen.getByTestId('pending-pay').props.style)
        .backgroundColor,
    ).toBe(colors.primary.light)
  })

  it('nhiều đơn: "và N đơn khác"', () => {
    render(
      <PendingOrderBanner
        pick={{ order, remainingMs: 60_000, others: 2 }}
        onPay={jest.fn()}
        onExpire={jest.fn()}
      />,
    )
    expect(screen.getByText('và 2 đơn khác')).toBeTruthy()
  })

  it('đếm từng giây; hết giờ thì báo cha và tự ẩn, không số âm', () => {
    jest.useFakeTimers()
    const onExpire = jest.fn()
    render(
      <PendingOrderBanner
        pick={{ order, remainingMs: 2_000, others: 0 }}
        onPay={jest.fn()}
        onExpire={onExpire}
      />,
    )
    act(() => jest.advanceTimersByTime(1_000))
    expect(screen.getByText('Thẻ quà 20.000 đ')).toBeTruthy()
    expect(screen.getByText('Hết hạn sau 0:01')).toBeTruthy()
    act(() => jest.advanceTimersByTime(1_500))
    expect(onExpire).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/Hết hạn sau/)).toBeNull()
  })

  // Review cuối: đồng hồ neo theo hạn thật (orderDate + 15'), không theo lúc
  // banner được dựng — dựng lại sau vài phút không được đếm dư
  it('đếm theo hạn thật của đơn, không theo mốc cũ của cha', () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-12-02T10:00:00Z'))
    render(
      <PendingOrderBanner
        pick={{
          order: { ...order, orderDate: '2026-12-02T09:46:00Z' },
          remainingMs: 12 * 60_000, // mốc cũ — thật ra chỉ còn 1 phút
          others: 0,
        }}
        onPay={jest.fn()}
        onExpire={jest.fn()}
      />,
    )
    act(() => jest.advanceTimersByTime(0))
    expect(screen.getByText('Thẻ quà 20.000 đ')).toBeTruthy()
    expect(screen.getByText('Hết hạn sau 1:00')).toBeTruthy()
  })

  // Review cuối: không tải được đơn chờ thì nói ra — không im lặng làm mất
  // dấu đơn đang chờ
  it('lỗi tải đơn chờ: báo lỗi + Thử lại', () => {
    const onRetry = jest.fn()
    render(
      <PendingOrderBanner
        pick={null}
        error
        onRetry={onRetry}
        onPay={jest.fn()}
        onExpire={jest.fn()}
      />,
    )
    expect(screen.getByText('Không tải được đơn chờ thanh toán')).toBeTruthy()
    fireEvent.press(screen.getByText('Thử lại'))
    expect(onRetry).toHaveBeenCalled()
  })

  it('không có đơn chờ: không vẽ gì', () => {
    render(
      <PendingOrderBanner pick={null} onPay={jest.fn()} onExpire={jest.fn()} />,
    )
    expect(screen.queryByText(/Hết hạn sau/)).toBeNull()
  })
})

// Màu luôn từ bảng màu của app (constants/colors)
it('các khối ví không có mã màu hex viết tay', () => {
  // Ba khối của màn ví (số dư, giao dịch, hai ô) đã xoá cùng tab Thẻ quà
  for (const f of ['pending-order-banner']) {
    const src = readFileSync(
      join(__dirname, `../../../../components/gift-card/wallet/${f}.tsx`),
      'utf8',
    )
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
  }
})
