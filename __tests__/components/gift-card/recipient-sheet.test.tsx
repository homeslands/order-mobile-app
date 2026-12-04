// Sheet thêm / sửa người nhận: tra tài khoản theo số điện thoại ngay khi đủ
// số; chỉ thêm được khi có tài khoản và số chưa có trong danh sách
// (mô phỏng recipients.html ②③).
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { readFileSync } from 'fs'
import { join } from 'path'
import { Alert, StyleSheet, TextInput } from 'react-native'

import i18n from '@/i18n'

import { RecipientSheet } from '@/components/gift-card/recipient-sheet'

jest.mock('@gorhom/bottom-sheet', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TextInput: RNTextInput } = require('react-native')
  return {
    BottomSheetModal: (props: { children: ReactNode }) => {
      mockSheetProps(props)
      return props.children
    },
    BottomSheetScrollView: ({ children }: { children: ReactNode }) => children,
    BottomSheetBackdrop: () => null,
    BottomSheetView: ({ children }: { children: ReactNode }) => children,
    BottomSheetTextInput: RNTextInput,
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
// Bỏ độ trễ gõ phím trong test
jest.mock('use-debounce', () => ({
  useDebounce: (v: unknown) => [v],
}))
const mockPickContact = jest.fn()
jest.mock('@/lib/pick-contact-phone', () => ({
  pickContactPhone: () => mockPickContact(),
}))
const mockLookup = jest.fn()
const mockSheetProps = jest.fn()
jest.mock('@/hooks/use-users', () => ({
  useUserByPhone: (phone: string) => mockLookup(phone),
}))

const USERS: Record<
  string,
  { slug: string; firstName: string; lastName: string }
> = {
  '0912345678': { slug: 'u9', firstName: 'Lê Văn', lastName: 'An' },
  '0384940597': { slug: 'u2', firstName: 'null', lastName: 'Tét' },
}

beforeAll(async () => {
  await i18n.changeLanguage('vi')
})
beforeEach(() => {
  mockLookup.mockImplementation((phone: string) => ({
    data: USERS[phone] ?? null,
    isFetching: false,
  }))
})

const EXISTING = [
  {
    recipientSlug: 'u2',
    phone: '0384940597',
    name: 'Tét',
    quantity: 2,
    message: '',
  },
]

const setup = (over: Partial<Parameters<typeof RecipientSheet>[0]> = {}) => {
  const props = {
    visible: true,
    sessionKey: 1,
    editing: null,
    recipients: EXISTING,
    maxQty: 5,
    primaryColor: '#F7A737',
    onSubmit: jest.fn(),
    onClose: jest.fn(),
    ...over,
  }
  render(<RecipientSheet {...props} />)
  return props
}
const phoneInput = () => screen.UNSAFE_getAllByType(TextInput)[0]

it('đủ số có tài khoản: hiện tên + "Có tài khoản Trend", thêm được', () => {
  const p = setup()
  fireEvent.changeText(phoneInput(), '0912 345 678')
  expect(screen.getByText('Lê Văn An')).toBeTruthy()
  expect(screen.getByText('Có tài khoản Trend')).toBeTruthy()
  fireEvent.press(screen.getByTestId('recipient-sheet-submit'))
  expect(p.onSubmit).toHaveBeenCalledWith(
    {
      recipientSlug: 'u9',
      phone: '0912345678',
      name: 'Lê Văn An',
      quantity: 1,
      message: '',
    },
    null,
  )
})

it('số +84 được chuẩn hoá trước khi tra', () => {
  setup()
  fireEvent.changeText(phoneInput(), '+84912345678')
  expect(mockLookup).toHaveBeenLastCalledWith('0912345678')
})

it('số chưa có tài khoản: nói rõ lý do, không thêm được', () => {
  const p = setup()
  fireEvent.changeText(phoneInput(), '0987000111')
  expect(screen.getByText('Chưa có tài khoản Trend')).toBeTruthy()
  expect(screen.getByText(/đăng ký app trước/)).toBeTruthy()
  fireEvent.press(screen.getByTestId('recipient-sheet-submit'))
  expect(p.onSubmit).not.toHaveBeenCalled()
})

it('số đã có trong danh sách: báo trùng, không thêm được', () => {
  const p = setup()
  fireEvent.changeText(phoneInput(), '0384940597')
  // Nêu đúng người đã có trong danh sách
  expect(screen.getByText('Tét')).toBeTruthy()
  expect(screen.getByText(/Đã có trong danh sách/)).toBeTruthy()
  fireEvent.press(screen.getByTestId('recipient-sheet-submit'))
  expect(p.onSubmit).not.toHaveBeenCalled()
})

it('sửa: nạp sẵn dữ liệu, lưu đúng dòng, không báo trùng chính nó', () => {
  const p = setup({ editing: { index: 0, value: EXISTING[0] } })
  expect(screen.getByText('Sửa người nhận')).toBeTruthy()
  expect(screen.queryByText(/Đã có trong danh sách/)).toBeNull()
  fireEvent.press(screen.getByTestId('recipient-sheet-inc'))
  fireEvent.changeText(screen.UNSAFE_getAllByType(TextInput)[1], ' Chúc vui ')
  fireEvent.press(screen.getByTestId('recipient-sheet-submit'))
  expect(p.onSubmit).toHaveBeenCalledWith(
    {
      recipientSlug: 'u2',
      phone: '0384940597',
      name: 'Tét',
      quantity: 3,
      message: 'Chúc vui',
    },
    0,
  )
})

// Sheet tự co giãn (dynamic sizing) đổi chiều cao khi khối kết quả tra hiện ra
// mà không tính lại bàn phím — khối kết quả, số thẻ, nút Thêm nằm dưới bàn
// phím (thấy trên máy thật). Theo sheet giao hàng: chiều cao cố định, extend.
it('sheet chiều cao cố định, đẩy lên khi có bàn phím', () => {
  setup()
  const props = mockSheetProps.mock.calls.at(-1)?.[0]
  expect(props.enableDynamicSizing).toBe(false)
  expect(props.snapPoints).toBeTruthy()
  expect(props.keyboardBehavior).toBe('extend')
})

// Ô kết quả tra (gợi ý) dùng cùng bố cục với dòng trong danh sách người nhận:
// hàng ngang, avatar 40, tên 16 — ở mọi trạng thái, để khi đổi trạng thái
// khung không nhảy và nhìn đồng bộ với danh sách
const flat = (el: { props: { style: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>

it('ô kết quả: bố cục giống dòng người nhận (avatar 40, tên 16)', () => {
  setup()
  fireEvent.changeText(phoneInput(), '0912345678')
  expect(flat(screen.getByTestId('recipient-lookup')).flexDirection).toBe('row')
  expect(flat(screen.getByTestId('recipient-lookup-avatar')).width).toBe(40)
  expect(flat(screen.getByText('Lê Văn An')).fontSize).toBe(16)
  expect(flat(screen.getByText('Có tài khoản Trend')).fontSize).toBe(14)
})

it('đang tra: cùng khung kết quả, không phải dòng chữ trơ', () => {
  mockLookup.mockImplementation(() => ({ data: null, isFetching: true }))
  setup()
  fireEvent.changeText(phoneInput(), '0912345678')
  const box = screen.getByTestId('recipient-lookup')
  expect(flat(box).flexDirection).toBe('row')
  expect(screen.getByText('Đang tìm...')).toBeTruthy()
})

it('chưa có tài khoản / trùng số: cùng khung kết quả', () => {
  setup()
  fireEvent.changeText(phoneInput(), '0987000111')
  expect(flat(screen.getByTestId('recipient-lookup')).flexDirection).toBe('row')
  fireEvent.changeText(phoneInput(), '0384940597')
  expect(flat(screen.getByTestId('recipient-lookup')).flexDirection).toBe('row')
})

// Màu luôn lấy từ bảng màu của app (constants/colors), không mã hex tự đặt
it('sheet không có mã màu hex viết tay', () => {
  const src = readFileSync(
    join(__dirname, '../../../components/gift-card/recipient-sheet.tsx'),
    'utf8',
  )
  expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
})

// ── Đợt 3: người nhận gần đây, danh bạ, gửi mã cho số chưa có tài khoản ──

const RECENT = [{ recipientSlug: 'u9', name: 'Lê Văn An', phone: '0912345678' }]

it('chip người nhận gần đây: chạm → điền số và tra tài khoản', () => {
  setup({ recentRecipients: RECENT })
  fireEvent.press(screen.getByTestId('recent-chip-0'))
  expect(mockLookup).toHaveBeenLastCalledWith('0912345678')
  expect(screen.getByText('Có tài khoản Trend')).toBeTruthy()
})

it('đang sửa một người: không hiện chip gần đây', () => {
  setup({ recentRecipients: RECENT, editing: { index: 0, value: EXISTING[0] } })
  expect(screen.queryByTestId('recent-chip-0')).toBeNull()
})

it('danh bạ: chọn được một số → điền và tra', async () => {
  mockPickContact.mockResolvedValue({
    status: 'picked',
    phones: ['0912345678'],
  })
  setup()
  await act(async () => {
    fireEvent.press(screen.getByTestId('recipient-pick-contact'))
  })
  expect(mockLookup).toHaveBeenLastCalledWith('0912345678')
})

it('danh bạ nhiều số: hỏi chọn số nào', async () => {
  mockPickContact.mockResolvedValue({
    status: 'picked',
    phones: ['0912345678', '0384940597'],
  })
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  setup()
  await act(async () => {
    fireEvent.press(screen.getByTestId('recipient-pick-contact'))
  })
  const buttons = alert.mock.calls[0][2] as {
    text: string
    onPress?: () => void
  }[]
  expect(buttons.map((b) => b.text)).toContain('0912345678')
  act(() => buttons.find((b) => b.text === '0912345678')!.onPress!())
  expect(mockLookup).toHaveBeenLastCalledWith('0912345678')
  alert.mockRestore()
})

it('danh bạ bị từ chối quyền: nói ra, giữ ô nhập tay', async () => {
  mockPickContact.mockResolvedValue({ status: 'denied' })
  setup()
  await act(async () => {
    fireEvent.press(screen.getByTestId('recipient-pick-contact'))
  })
  expect(screen.getByText(/Chưa có quyền danh bạ/)).toBeTruthy()
})

it('số chưa có tài khoản: nút "Gửi mã thẻ cho số này"', () => {
  const onSendCodeInstead = jest.fn()
  setup({ onSendCodeInstead })
  fireEvent.changeText(phoneInput(), '0987000111')
  fireEvent.press(screen.getByText('Gửi mã thẻ cho số này'))
  expect(onSendCodeInstead).toHaveBeenCalled()
})

it('không truyền onSendCodeInstead: không có nút gửi mã', () => {
  setup()
  fireEvent.changeText(phoneInput(), '0987000111')
  expect(screen.queryByText('Gửi mã thẻ cho số này')).toBeNull()
})

it('defaultQty: thêm mới khởi đầu đúng số', () => {
  setup({ defaultQty: 3 })
  expect(screen.getByTestId('recipient-sheet-qty').props.children).toBe(3)
})

it('defaultQty không áp khi sửa — giữ số của dòng', () => {
  setup({ defaultQty: 4, editing: { index: 0, value: EXISTING[0] } })
  expect(screen.getByTestId('recipient-sheet-qty').props.children).toBe(2)
})

// Ô số không điều khiển (defaultValue): xoá / điền từ ngoài phải dựng lại ô
// (đổi defaultValue sau khi dựng không đổi chữ trên ô native)
it('nút xoá dựng lại ô số với giá trị rỗng', () => {
  setup()
  fireEvent.changeText(phoneInput(), '0912345678')
  const before = phoneInput()
  fireEvent.press(screen.getByLabelText('Xoá số điện thoại'))
  expect(phoneInput()).not.toBe(before)
  expect(phoneInput().props.defaultValue).toBe('')
})

it('chip gần đây dựng lại ô số với số mới', () => {
  setup({ recentRecipients: RECENT })
  const before = phoneInput()
  fireEvent.press(screen.getByTestId('recent-chip-0'))
  expect(phoneInput()).not.toBe(before)
  expect(phoneInput().props.defaultValue).toBe('0912345678')
})
