// Danh sách người nhận (tặng qua số điện thoại): mỗi người một dòng gọn —
// thay cho khung form dài mỗi người (mô phỏng recipients.html ①).
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import i18n from '@/i18n'

import { RecipientList } from '@/components/gift-card/recipient-list'

// Test chạy tiếng Việt (môi trường jest mặc định tiếng Anh)
beforeAll(async () => {
  await i18n.changeLanguage('vi')
})

const R = [
  {
    recipientSlug: 'u1',
    phone: '0912345123',
    name: 'Nguyễn Minh Anh',
    quantity: 1,
    message: 'Chúc mừng sinh nhật nha!',
  },
  {
    recipientSlug: 'u2',
    phone: '0384940597',
    name: 'null Tét',
    quantity: 2,
    message: '',
  },
]

const setup = (over: Partial<Parameters<typeof RecipientList>[0]> = {}) => {
  const props = {
    recipients: R,
    maxQty: 2,
    primaryColor: '#F7A737',
    onAdd: jest.fn(),
    onEdit: jest.fn(),
    onRemove: jest.fn(),
    onChangeQty: jest.fn(),
    ...over,
  }
  render(<RecipientList {...props} />)
  return props
}

it('mỗi dòng: tên sạch, số che giữa, chữ cái avatar, số lượng', () => {
  setup()
  expect(screen.getByText('Nguyễn Minh Anh')).toBeTruthy()
  expect(screen.getByText('09•• ••• 123')).toBeTruthy()
  expect(screen.getByText('MA')).toBeTruthy()
  expect(screen.getByText('Tét')).toBeTruthy()
  expect(screen.queryByText(/null/)).toBeNull()
  expect(screen.getByTestId('recipient-qty-1').props.children).toBe(2)
})

// Lời nhắn có biểu tượng tin nhắn dẫn đầu — không bọc ngoặc kép, không "＋"
it('có lời nhắn thì hiện, chưa có thì mời thêm', () => {
  setup()
  expect(screen.getByText('Chúc mừng sinh nhật nha!')).toBeTruthy()
  expect(screen.getByText('Thêm lời nhắn')).toBeTruthy()
  expect(screen.queryByText(/[“”＋]/)).toBeNull()
  // Icon lucide gắn testID lên nhiều nút SVG con — đếm theo testID riêng
  const ids = screen
    .getAllByTestId(/^recipient-message-icon-/)
    .map((el) => el.props.testID)
  expect(new Set(ids)).toEqual(
    new Set(['recipient-message-icon-0', 'recipient-message-icon-1']),
  )
})

// Một dòng chú thích kiểu iOS dưới danh sách: trần theo SỐ THẺ (khớp bộ đếm)
// + cách xoá; bỏ dòng tiền phía trên và "bấm để sửa" thừa
it('chú thích dưới danh sách: trần số thẻ mỗi người + cách xoá', () => {
  setup()
  expect(
    screen.getByText('Tối đa 2 thẻ mỗi người nhận · Vuốt sang trái để xoá'),
  ).toBeTruthy()
  expect(screen.queryByText(/bấm để sửa/)).toBeNull()
})

it('chưa có người nhận: chú thích chỉ nêu trần, không nói cách xoá', () => {
  setup({ recipients: [] })
  expect(screen.getByText('Tối đa 2 thẻ mỗi người nhận')).toBeTruthy()
})

it('bấm dòng để sửa, dòng cuối để thêm', () => {
  const p = setup()
  fireEvent.press(screen.getByTestId('recipient-row-0'))
  expect(p.onEdit).toHaveBeenCalledWith(0)
  fireEvent.press(screen.getByText('Thêm người nhận'))
  expect(p.onAdd).toHaveBeenCalled()
})

// Xoá bằng vuốt sang trái (CartSwipeable như giỏ hàng) — không còn nút X
it('xoá bằng vuốt sang trái, không còn nút X', () => {
  const p = setup()
  expect(screen.queryAllByLabelText('Xoá người nhận')).toHaveLength(0)
  // CartSwipeable bọc memo — tìm theo props (cardMargin 0 + onDelete)
  const swipes = screen
    .UNSAFE_getAllByProps({ cardMargin: 0 })
    .filter((el) => typeof el.props.onDelete === 'function')
  expect(swipes).toHaveLength(2)
  swipes[1].props.onDelete()
  expect(p.onRemove).toHaveBeenCalledWith(1)
})

// Cỡ chữ / kích thước theo danh sách iOS — bản trước nhỏ quá (14 / 12 / 32)
it('cỡ đủ đọc: tên 16, số điện thoại và lời nhắn 14, avatar 40', () => {
  setup()
  const fs = (el: { props: { style: unknown } }) =>
    (StyleSheet.flatten(el.props.style as never) as { fontSize?: number })
      ?.fontSize
  expect(fs(screen.getByText('Nguyễn Minh Anh'))).toBe(16)
  expect(fs(screen.getByText('09•• ••• 123'))).toBe(14)
  expect(fs(screen.getByText('Chúc mừng sinh nhật nha!'))).toBe(14)
  const avatar = screen.getByTestId('recipient-avatar-0')
  expect(StyleSheet.flatten(avatar.props.style)?.width).toBe(40)
})

it('bộ đếm: không dưới 1, không quá số tối đa mỗi người', () => {
  const p = setup()
  fireEvent.press(screen.getByTestId('recipient-inc-0'))
  expect(p.onChangeQty).toHaveBeenCalledWith(0, 2)
  fireEvent.press(screen.getByTestId('recipient-dec-0')) // đang 1
  fireEvent.press(screen.getByTestId('recipient-inc-1')) // đang 2 = max
  expect(p.onChangeQty).toHaveBeenCalledTimes(1)
})

// Trên máy thật (NativeWind 4.2 / css-interop), dòng bấm được dùng style
// DẠNG HÀM — ({ pressed }) => … — mất toàn bộ bố cục dù hàm trả mảng hay
// object: mọi phần xếp chồng dọc. Style tĩnh thì hiện đúng (nút +/− cùng màn).
// Jest không chạy lớp NativeWind nên kiểm thẳng: style tĩnh, là hàng ngang.
it('dòng người nhận / dòng thêm dùng style tĩnh, là hàng ngang', () => {
  setup()
  for (const id of ['recipient-row-0', 'recipient-add']) {
    // getByTestId trả View gốc — Pressable đã tính sẵn style cho nó, nên phải
    // xét cả phần tử Pressable / Touchable phía trên (UNSAFE_*ByProps)
    const els = screen.UNSAFE_getAllByProps({ testID: id })
    for (const el of els) {
      expect(typeof el.props.style).not.toBe('function')
    }
    const style = screen.getByTestId(id).props.style
    const flat = Array.isArray(style) ? Object.assign({}, ...style) : style
    expect(flat.flexDirection).toBe('row')
  }
})

// Chú thích nằm trong RecipientList — màn checkout không tự vẽ thêm dòng nữa
it('màn checkout không còn 2 dòng ghi chú cũ', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('path')
  const src: string = readFileSync(
    join(__dirname, '../../../app/gift-card/checkout/index.tsx'),
    'utf8',
  )
  expect(src).not.toMatch(/maxPerRecipientNote|recipientForm\.editHint/)
})

// Đợt 3: tặng vào ví không còn trần phía app (dựa vào lỗi số dư tối đa của
// BE) — ẩn câu "Tối đa N thẻ", vẫn giữ cách xoá
it('showLimit=false: không nêu trần, vẫn có cách xoá', () => {
  setup({ showLimit: false })
  expect(screen.queryByText(/Tối đa/)).toBeNull()
  expect(screen.getByText('Vuốt sang trái để xoá')).toBeTruthy()
})
