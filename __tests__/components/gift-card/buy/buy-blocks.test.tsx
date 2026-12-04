// Khối của màn Nạp xu / Tặng xu (spec 5.3): lưới mệnh giá, chọn cách tặng,
// bộ đếm, chân màn. Khối chỉ trình bày — state ở màn.
import { fireEvent, render, screen } from '@testing-library/react-native'
import { readFileSync } from 'fs'
import { join } from 'path'
import { StyleSheet } from 'react-native'

import i18n from '@/i18n'

import { BuyFooter } from '@/components/gift-card/buy/buy-footer'
import { DenominationGrid } from '@/components/gift-card/buy/denomination-grid'
import { GiftMethodSwitch } from '@/components/gift-card/buy/gift-method-switch'
import { QuantityRow } from '@/components/gift-card/buy/quantity-row'

jest.mock('cart-price-calc', () => ({
  formatCurrencyNative: (v: number, c: string) =>
    `${new Intl.NumberFormat('vi-VN').format(v)}${c ? ` ${c}` : ''}`,
}))
// Ảnh thẻ: expo-image / URL ảnh không cần trong test trình bày
jest.mock('expo-image', () => ({ Image: () => null }))
jest.mock('@/utils/product-image-url', () => ({
  getProductImageUrl: (p: string) => (p ? `https://img/${p}` : null),
  IMAGE_PRESET: { THUMB: 200, HERO: 1080 },
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

const card = (slug: string, price: number) =>
  ({
    slug,
    title: `Thẻ ${price / 1000}k`,
    image: '',
    price,
    points: price,
    description: '',
    isActive: true,
    version: 1,
  }) as never

describe('Lưới mệnh giá', () => {
  const CARDS = [card('c500', 500000), card('c50', 50000), card('c200', 200000)]

  it('xếp tăng dần theo giá, chạm chọn', () => {
    const onSelect = jest.fn()
    render(
      <DenominationGrid
        cards={CARDS}
        onSelect={onSelect}
        primaryColor="#F7A737"
      />,
    )
    const ids = screen
      .getAllByTestId(/^denom-c\d/)
      .map((el) => el.props.testID as string)
    expect(ids).toEqual(['denom-c50', 'denom-c200', 'denom-c500'])
    fireEvent.press(screen.getByTestId('denom-c200'))
    expect(onSelect).toHaveBeenCalledWith(CARDS[2])
  })

  it('ô đang chọn viền màu chính; ô bị chặn không chọn được', () => {
    const onSelect = jest.fn()
    render(
      <DenominationGrid
        cards={CARDS}
        selectedSlug="c50"
        disabledSlugs={['c500']}
        onSelect={onSelect}
        primaryColor="#F7A737"
      />,
    )
    const sel = StyleSheet.flatten(screen.getByTestId('denom-c50').props.style)
    expect(sel.borderColor).toBe('#F7A737')
    fireEvent.press(screen.getByTestId('denom-c500'))
    expect(onSelect).not.toHaveBeenCalled()
  })
})

// Góp ý trên máy: ảnh thẻ ngang chia 3 cột bị thu nhỏ, khó nhìn, thiếu điểm
// nhấn → ảnh thẻ đang chọn to hết bề ngang + chip mệnh giá bên dưới
describe('Chọn mệnh giá — ảnh lớn + chip', () => {
  const CARDS = [card('c50', 50000), card('c200', 200000)]

  it('chưa chọn: ảnh mẫu kèm lời mời chọn', () => {
    render(
      <DenominationGrid
        cards={CARDS}
        onSelect={jest.fn()}
        primaryColor="#F7A737"
      />,
    )
    expect(screen.getByTestId('denom-hero')).toBeTruthy()
    expect(screen.getByText('Chọn mệnh giá bên dưới')).toBeTruthy()
  })

  it('đã chọn: ảnh lớn là thẻ đó, chip nền màu chính', () => {
    render(
      <DenominationGrid
        cards={CARDS}
        selectedSlug="c200"
        onSelect={jest.fn()}
        primaryColor="#F7A737"
      />,
    )
    expect(screen.queryByText('Chọn mệnh giá bên dưới')).toBeNull()
    expect(screen.getByTestId('denom-hero').props.accessibilityLabel).toBe(
      'Thẻ 200k',
    )
    expect(
      StyleSheet.flatten(screen.getByTestId('denom-c200').props.style)
        .backgroundColor,
    ).toBe('#F7A737')
  })

  it('chip chia đều 3 cột theo bề ngang thật', () => {
    render(
      <DenominationGrid
        cards={CARDS}
        onSelect={jest.fn()}
        primaryColor="#F7A737"
      />,
    )
    fireEvent(screen.getByTestId('denom-chips'), 'layout', {
      nativeEvent: { layout: { width: 320, height: 0, x: 0, y: 0 } },
    })
    const w = StyleSheet.flatten(screen.getByTestId('denom-c50').props.style)
      .width as number
    expect(w * 3 + 8 * 2).toBeLessThanOrEqual(320)
    expect(w).toBeGreaterThan(95)
  })
})

describe('Chọn cách tặng', () => {
  it('hai lựa chọn có câu giải thích; chạm đổi cách', () => {
    const onChange = jest.fn()
    render(
      <GiftMethodSwitch
        value="wallet"
        onChange={onChange}
        locked={{ wallet: false, code: false }}
        primaryColor="#F7A737"
      />,
    )
    expect(screen.getByText('Nạp vào tài khoản người nhận')).toBeTruthy()
    expect(screen.getByText(/cần có tài khoản Trend/)).toBeTruthy()
    fireEvent.press(screen.getByText('Gửi mã thẻ'))
    expect(onChange).toHaveBeenCalledWith('code')
  })

  it('cách bị khoá: "Tạm ngưng", không chọn được', () => {
    const onChange = jest.fn()
    render(
      <GiftMethodSwitch
        value="wallet"
        onChange={onChange}
        locked={{ wallet: false, code: true }}
        primaryColor="#F7A737"
      />,
    )
    expect(screen.getByText('Tạm ngưng')).toBeTruthy()
    fireEvent.press(screen.getByText('Gửi mã thẻ'))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('Bộ đếm số lượng', () => {
  it('không dưới 1, không quá max, hiện gợi ý', () => {
    const onChange = jest.fn()
    const { rerender } = render(
      <QuantityRow label="Số lượng" value={1} max={2} onChange={onChange} />,
    )
    fireEvent.press(screen.getByTestId('qty-dec'))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.press(screen.getByTestId('qty-inc'))
    expect(onChange).toHaveBeenCalledWith(2)
    rerender(
      <QuantityRow
        label="Số lượng"
        value={2}
        max={2}
        onChange={onChange}
        hint="Đã tới số dư tối đa"
      />,
    )
    fireEvent.press(screen.getByTestId('qty-inc'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Đã tới số dư tối đa')).toBeTruthy()
  })
})

describe('Chân màn', () => {
  it('tổng tiền + tóm tắt; khoá thì không gọi', () => {
    const onContinue = jest.fn()
    const { rerender } = render(
      <BuyFooter
        total={600000}
        summary="+600.000 xu vào tài khoản"
        disabled
        loading={false}
        onContinue={onContinue}
      />,
    )
    expect(screen.getByText('600.000 đ')).toBeTruthy()
    expect(screen.getByText('Tổng thanh toán')).toBeTruthy()
    expect(screen.getByText('+600.000 xu vào tài khoản')).toBeTruthy()
    fireEvent.press(screen.getByTestId('buy-continue'))
    expect(onContinue).not.toHaveBeenCalled()
    rerender(
      <BuyFooter
        total={600000}
        summary=""
        disabled={false}
        loading={false}
        onContinue={onContinue}
      />,
    )
    fireEvent.press(screen.getByText('Tiếp tục'))
    expect(onContinue).toHaveBeenCalled()
  })
})

it('các khối không có mã màu hex viết tay', () => {
  for (const f of [
    'denomination-grid',
    'gift-method-switch',
    'quantity-row',
    'buy-footer',
  ]) {
    const src = readFileSync(
      join(__dirname, `../../../../components/gift-card/buy/${f}.tsx`),
      'utf8',
    )
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
  }
})
