// Các khối của ví xu ở tab "Thẻ quà" (spec 5.2, mô phỏng wallet-tab-v2.html):
// số dư + ba việc, banner đơn chờ, giao dịch gần đây, hai ô. Khối chỉ trình
// bày — dữ liệu và điều hướng do tab truyền vào.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { readFileSync } from 'fs'
import { StyleSheet } from 'react-native'
import { join } from 'path'

import { colors } from '@/constants'
import i18n from '@/i18n'

import {
  PendingOrderBanner,
  RecentCoinTransactions,
  WalletBalanceCard,
  WalletTiles,
} from '@/components/gift-card/wallet'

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

describe('Số dư xu', () => {
  const setup = (over = {}) => {
    const p = {
      balance: 255200 as number | undefined,
      loading: false,
      error: false,
      onRetry: jest.fn(),
      onTopUp: jest.fn(),
      onGift: jest.fn(),
      onEnterCode: jest.fn(),
      onPayWithCoins: jest.fn(),
      ...over,
    }
    render(<WalletBalanceCard {...p} />)
    return p
  }

  it('số dư, đơn vị xu, dòng 1 xu = 1đ', () => {
    setup()
    expect(screen.getByText('255.200')).toBeTruthy()
    expect(screen.getByText('xu')).toBeTruthy()
    expect(screen.getByText('1 xu = 1đ khi thanh toán đơn')).toBeTruthy()
  })

  // Đợt 3 (spec mục 10): nút theo ý định — Nạp xu / Tặng xu / Nhập mã
  it('bốn nút: Nạp xu / Tặng xu / Nhập mã / Trả bằng xu', () => {
    const p = setup()
    fireEvent.press(screen.getByText('Nạp xu'))
    fireEvent.press(screen.getByText('Tặng xu'))
    fireEvent.press(screen.getByText('Nhập mã'))
    fireEvent.press(screen.getByText('Trả bằng xu'))
    expect(p.onTopUp).toHaveBeenCalledTimes(1)
    expect(p.onGift).toHaveBeenCalledTimes(1)
    expect(p.onEnterCode).toHaveBeenCalledTimes(1)
    expect(p.onPayWithCoins).toHaveBeenCalledTimes(1)
  })

  it('ẩn / hiện số dư', () => {
    setup()
    fireEvent.press(screen.getByLabelText('Ẩn / hiện số dư'))
    expect(screen.queryByText('255.200')).toBeNull()
    expect(screen.getByText('••••••')).toBeTruthy()
  })

  // Góp ý trên máy: theo UI Home — ba nút như tấm QR ở Home (thẻ trắng
  // phẳng, icon vẽ riêng của Home, nhãn dưới icon), thẻ số dư gradient
  it('ba nút như tấm QR ở Home: thẻ trắng phẳng, không đổ bóng', () => {
    setup()
    const panel = StyleSheet.flatten(
      screen.getByTestId('wallet-actions').props.style,
    )
    expect(panel.backgroundColor).toBe(colors.card.light)
    expect(panel.shadowOpacity).toBeUndefined()
    for (const k of ['topUp', 'gift', 'code', 'pay']) {
      expect(screen.getByTestId(`wallet-action-${k}`)).toBeTruthy()
    }
  })

  it('lỗi mạng chưa có số: "—" + Thử lại, không hiện 0', () => {
    const p = setup({ balance: undefined, error: true })
    expect(screen.getByText('—')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
    fireEvent.press(screen.getByText('Thử lại'))
    expect(p.onRetry).toHaveBeenCalled()
  })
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

describe('Giao dịch gần đây', () => {
  const tx = (slug: string, type: string, objectType: string, points: number) =>
    ({
      slug,
      type,
      objectType,
      points,
      desc: 'mô tả BE',
      createdAt: '2026-08-14T12:40:00Z',
    }) as never
  const ITEMS = [
    tx('a', 'out', 'order', 88000),
    tx('b', 'in', 'gift-card', 500000),
    tx('c', 'out', 'order', 104000),
  ]
  const setup = (over = {}) => {
    const p = {
      items: ITEMS as unknown[] | undefined,
      loading: false,
      error: false,
      isDark: false,
      onRetry: jest.fn(),
      onSeeAll: jest.fn(),
      ...over,
    }
    render(
      <RecentCoinTransactions
        {...(p as unknown as Parameters<typeof RecentCoinTransactions>[0])}
      />,
    )
    return p
  }

  it('3 dòng: nhãn theo loại, dấu + / −, "Xem tất cả"', () => {
    const p = setup()
    expect(screen.getAllByText('Thanh toán đơn hàng')).toHaveLength(2)
    expect(screen.getByText('+500.000')).toBeTruthy()
    expect(screen.getByText('−88.000')).toBeTruthy()
    expect(screen.queryByText('mô tả BE')).toBeNull()
    fireEvent.press(screen.getByText('Xem tất cả'))
    expect(p.onSeeAll).toHaveBeenCalled()
  })

  // Dòng dùng chung RecentListSection (đệm / chấm icon kiểm ở test của nó)
  it('dòng giao dịch dùng tiền tố testID recent-tx', () => {
    setup()
    expect(screen.getByTestId('recent-tx-row-0')).toBeTruthy()
    expect(screen.getByTestId('recent-tx-dot-0')).toBeTruthy()
  })

  it('chưa có giao dịch', () => {
    setup({ items: [] })
    expect(screen.getByText('Chưa có giao dịch xu')).toBeTruthy()
  })

  it('lỗi: báo lỗi + Thử lại, không hiện "chưa có giao dịch"', () => {
    const p = setup({ items: undefined, error: true })
    expect(screen.getByText('Không tải được giao dịch')).toBeTruthy()
    expect(screen.queryByText('Chưa có giao dịch xu')).toBeNull()
    fireEvent.press(screen.getByText('Thử lại'))
    expect(p.onRetry).toHaveBeenCalled()
  })
})

describe('Hai ô thẻ & đơn', () => {
  it('số lượng, nhãn chờ thanh toán, bấm mở đúng màn', () => {
    const onOpenCodes = jest.fn()
    const onOpenOrders = jest.fn()
    render(
      <WalletTiles
        boughtCodes={2}
        orders={7}
        pendingCount={1}
        onOpenCodes={onOpenCodes}
        onOpenOrders={onOpenOrders}
      />,
    )
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText('7')).toBeTruthy()
    expect(screen.getByText('1 chờ thanh toán')).toBeTruthy()
    fireEvent.press(screen.getByText('Mã thẻ đã mua'))
    fireEvent.press(screen.getByText('Đơn mua thẻ'))
    expect(onOpenCodes).toHaveBeenCalled()
    expect(onOpenOrders).toHaveBeenCalled()
  })

  // Góp ý trên máy: hai ô đơn điệu — mỗi ô có vòng icon 40 tô nhạt màu
  // chính (icon vẽ riêng của Home) ở góc trên
  it('mỗi ô có vòng icon 40 tô nhạt', () => {
    render(
      <WalletTiles
        boughtCodes={2}
        orders={7}
        pendingCount={0}
        onOpenCodes={jest.fn()}
        onOpenOrders={jest.fn()}
      />,
    )
    for (const k of ['codes', 'orders']) {
      const icon = StyleSheet.flatten(
        screen.getByTestId(`wallet-tile-icon-${k}`).props.style,
      )
      expect(icon.width).toBe(40)
      expect(icon.borderRadius).toBe(20)
      expect(icon.backgroundColor).toBe(`${colors.primary.light}1F`)
    }
  })

  // Đang tải: khung chờ thay cho "—" (trông như lỗi)
  it('đang tải: khung chờ, chưa hiện "—"', () => {
    render(
      <WalletTiles
        loading
        pendingCount={0}
        onOpenCodes={jest.fn()}
        onOpenOrders={jest.fn()}
      />,
    )
    expect(screen.queryByText('—')).toBeNull()
    expect(screen.getAllByTestId('wallet-tile-skeleton')).toHaveLength(2)
  })

  it('chưa tải được số: "—", không 0 giả; không đơn chờ thì không nhãn', () => {
    render(
      <WalletTiles
        pendingCount={0}
        onOpenCodes={jest.fn()}
        onOpenOrders={jest.fn()}
      />,
    )
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.queryByText(/Hết hạn sau/)).toBeNull()
  })
})

// Màu luôn từ bảng màu của app (constants/colors)
it('các khối ví không có mã màu hex viết tay', () => {
  for (const f of [
    'wallet-balance-card',
    'pending-order-banner',
    'recent-coin-transactions',
    'wallet-tiles',
  ]) {
    const src = readFileSync(
      join(__dirname, `../../../../components/gift-card/wallet/${f}.tsx`),
      'utf8',
    )
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
  }
})
