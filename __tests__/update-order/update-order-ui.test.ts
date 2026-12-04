// UI màn sửa đơn đồng bộ với giỏ — dùng chung thẻ món, khối tuỳ chọn đơn,
// ô ghi chú đơn. Kiểm trên mã nguồn.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs
    .readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

const dir = 'app/update-order/components/'
const screen = read('app/update-order/[slug].tsx')
const content = read(dir + 'update-order-content-native.tsx')
const footer = read(dir + 'update-order-footer.tsx')
const options = read(dir + 'update-order-options.tsx')
const note = read(dir + 'order-note-in-update-order-input.tsx')
const cartRow = read('components/cart/cart-item-row.tsx')
const cartOptions = read('components/cart/cart-order-options.tsx')
const cartNote = read('components/cart/cart-order-note.tsx')

describe('Thẻ món giống giỏ', () => {
  it('UU1 dùng chung CartItemRow (ảnh 88, nút tròn, ghi chú bấm để sửa, vuốt xoá)', () => {
    expect(content).toMatch(/<CartItemRow\b/)
    expect(content).toMatch(/toDisplayItem\(/)
    expect(content).toMatch(/hasSizeChoice: false/)
    expect(content).not.toMatch(/const OrderItemRow = memo/)
  })

  it('UU2 CartItemRow nhận giá / hành động từ ngoài, mặc định vẫn của giỏ', () => {
    expect(cartRow).toMatch(/onQuantityChange \?\? cartActions\.updateQuantity/)
    expect(cartRow).toMatch(/onNoteChange \?\? cartActions\.addNote/)
    expect(cartRow).toMatch(/deletable = true/)
    expect(cartRow).toMatch(/finalPriceProp \?\?/)
  })

  it('UU3 sửa đơn: còn một món thì không vuốt xoá', () => {
    expect(content).toMatch(/deletable=\{orderItems\.length > 1\}/)
  })
})

describe('Tuỳ chọn đơn trong nội dung, thanh dưới chỉ tổng + lưu', () => {
  it('UU4 khối tuỳ chọn dùng chung với giỏ', () => {
    expect(options).toMatch(/<OrderOptionsCard\b/)
    expect(cartOptions).toMatch(/<OrderOptionsCard\b/)
    expect(options).toMatch(/<PickupTimeChipsInUpdateOrder\b/)
    expect(content).toMatch(/<UpdateOrderOptions\b/)
  })

  it('UU5 thanh dưới không còn chọn loại đơn / bàn / giờ / voucher', () => {
    const bar = footer.slice(footer.indexOf('f.container'))
    const barJsx = bar.slice(0, bar.indexOf('Mounted &&'))
    expect(barJsx).not.toMatch(/openOrderTypeSheet|openVoucherSheet/)
    expect(barJsx).not.toMatch(/<PickupTimeChipsInUpdateOrder\b/)
    expect(barJsx).toMatch(/<ConfirmUpdateOrderDialog\b/)
  })

  it('UU6 sheet mở qua store dùng chung (khối tuỳ chọn mở, thanh dưới giữ sheet)', () => {
    expect(options).toMatch(/useUpdateOrderSheetStore/)
    expect(footer).toMatch(/useUpdateOrderSheetStore/)
  })

  it('UU7 ô ghi chú đơn dùng chung với giỏ', () => {
    expect(note).toMatch(/<OrderNoteCard\b/)
    expect(cartNote).toMatch(/<OrderNoteCard\b/)
  })
})

describe('Bàn phím, back, hết hạn', () => {
  it('UU8 bàn phím không che ô nhập', () => {
    expect(content).toMatch(/automaticallyAdjustKeyboardInsets/)
    expect(content).toMatch(/keyboardShouldPersistTaps="handled"/)
  })

  it('UU9 bấm back khi còn thay đổi chưa lưu thì hỏi bỏ thay đổi', () => {
    expect(screen).toMatch(/hasChanges/)
    expect(screen).toMatch(/order\.discardChangesTitle/)
  })

  it('UU10 màn hết hạn dùng header chuẩn, không màu viết cứng', () => {
    const expired = screen.slice(
      screen.indexOf('if (showExpired)'),
      screen.indexOf('Lỗi tải đơn'),
    )
    expect(expired).toMatch(/<FloatingHeader\b/)
    expect(screen).not.toMatch(/rgba\(|'#[0-9a-fA-F]{3,6}'/)
  })

  it('UU11 ô bàn: chữ đã dịch, màu token', () => {
    const sheet = read(dir + 'simple-table-sheet-in-update-order.tsx')
    expect(sheet).not.toMatch(/'Trống'|'Đã đặt'|'#22c55e'|'#ef4444'/)
  })
})

describe('Đồng hồ, tab, thẻ món Thêm món', () => {
  it('UU12 đồng hồ đếm ngược ở góc phải header, dùng chung với Thanh toán', () => {
    expect(screen).toMatch(/rightElement=\{countdownRight\}/)
    expect(screen).toMatch(/<CountdownBadge\b/)
    expect(read('app/payment/[order].tsx')).toMatch(/<CountdownBadge\b/)
    expect(read('app/payment/[order].tsx')).not.toMatch(
      /const PaymentCountdownBadge = memo/,
    )
  })

  it('UU13 tab dạng segmented (ô đang chọn nổi lên), không gạch chân', () => {
    expect(screen).toMatch(/s\.segment\b/)
    expect(screen).not.toMatch(/borderBottomWidth: 2/)
  })

  it('UU14 thẻ món tab Thêm món dùng chung MenuItemRow + dòng tiêu đề nhóm như Menu', () => {
    const menus = read(dir + 'update-order-menus.tsx')
    expect(menus).toMatch(/<MenuItemRow\b/)
    expect(menus).toMatch(/<StickySectionHeader\b/)
    expect(menus).toMatch(/toMenuDisplayItem/)
    expect(read('app/(tabs)/menu/index.tsx')).toMatch(/toMenuDisplayItem/)
  })

  it('UU15 món hết hàng không thêm được vào đơn', () => {
    const menus = read(dir + 'update-order-menus.tsx')
    expect(menus).toMatch(/if \(!data(\?)?\.hasStock\) return/)
  })
})

it('UU16 tab nằm trên lớp mờ của header (zIndex cao hơn FloatingHeader)', () => {
  const header = read('components/navigation/floating-header.tsx')
  const headerZ = Number(/zIndex: (\d+)/.exec(header)?.[1])
  const wrap = screen.slice(screen.indexOf('segmentWrap: {'))
  const tabZ = Number(/zIndex: (\d+)/.exec(wrap.slice(0, 200))?.[1])
  expect(tabZ).toBeGreaterThan(headerZ)
})

it('UU17 đổi tab: viên nền trượt qua có đàn hồi (Reanimated, spring segmentThumb)', () => {
  expect(screen).toMatch(/withSpring\([\s\S]{0,60}SPRING_CONFIGS\.segmentThumb/)
  expect(screen).toMatch(/<Animated\.View[\s\S]{0,80}s\.segmentThumb/)
  // Nền ô đang chọn là viên trượt, không đổi nền từng ô
  expect(screen).not.toMatch(/s\.segmentActive\b/)
})

it('UU18 spring viên nền tab: chậm hơn tabIndicator, có nảy (không chặn vượt đà)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { SPRING_CONFIGS } = require('@/constants/motion') as {
    SPRING_CONFIGS: Record<
      string,
      {
        stiffness: number
        damping: number
        mass?: number
        overshootClamping?: boolean
      }
    >
  }
  const c = SPRING_CONFIGS.segmentThumb
  expect(c).toBeDefined()
  const mass = c.mass ?? 1
  const zeta = c.damping / (2 * Math.sqrt(c.stiffness * mass))
  expect(zeta).toBeLessThan(1) // dưới tới hạn → có nảy
  expect(zeta).toBeGreaterThan(0.5) // không lắc quá nhiều
  expect(c.overshootClamping).not.toBe(true)
  const t = SPRING_CONFIGS.tabIndicator
  // tần số riêng thấp hơn → chậm hơn
  expect(Math.sqrt(c.stiffness / mass)).toBeLessThan(
    Math.sqrt(t.stiffness / (t.mass ?? 1)),
  )
})

it('UU19 dưới thanh tab có khoảng đệm rộng hơn', () => {
  const wrap = screen.slice(screen.indexOf('segmentWrap: {'))
  const pb = Number(/paddingBottom: (\d+)/.exec(wrap.slice(0, 200))?.[1])
  expect(pb).toBeGreaterThan(4)
})

describe('Sheet xác nhận cập nhật đơn', () => {
  const confirm = read(dir + 'confirm-update-order-dialog.tsx')
  const outer = confirm.slice(
    confirm.indexOf('export default memo('),
    confirm.indexOf('const ConfirmUpdateBody'),
  )

  it('UU20 nút ở thanh dưới không theo dõi tiền / món; thân chỉ dựng khi mở', () => {
    expect(outer).not.toMatch(/useUpdateOrderTotals\(|useUpdateOrderPayable\(/)
    expect(outer).toMatch(/useMountOnFirstOpen\(sheetVisible\)/)
    expect(confirm).toMatch(/const ConfirmUpdateBody = memo\(/)
  })

  it('UU21 thanh nút sát đáy, nền phủ vùng an toàn (như giỏ)', () => {
    expect(confirm).toMatch(
      /<BottomSheetFooter \{\.\.\.props\} bottomInset=\{0\}>/,
    )
    expect(confirm).toMatch(/FOOTER_HEIGHT \+ bottomInset/)
  })

  it('UU22 đủ thông tin để kiểm: giờ lấy, địa chỉ / SĐT giao, ghi chú đơn và món', () => {
    expect(confirm).toMatch(/menu\.pickupTime/)
    expect(confirm).toMatch(/order\.deliveryAddress/)
    expect(confirm).toMatch(/order\.orderNote/)
    expect(confirm).toMatch(/source\?\.note/)
    expect(confirm).not.toMatch(/'#[0-9a-fA-F]{3,6}'/)
  })
})

describe('Bỏ thay đổi khi rời màn', () => {
  it('UU23 chặn mọi cách rời màn (vuốt back, nút back) khi còn thay đổi chưa lưu', () => {
    expect(screen).toMatch(/usePreventRemove\(\s*hasChanges && !isSubmitting/)
    // Một hộp hỏi duy nhất; chọn bỏ thì thực hiện đúng lệnh rời màn ban đầu
    expect(screen).toMatch(/navigation\.dispatch\(data\.action\)/)
    expect(screen).not.toMatch(/const handleHeaderBack/)
  })

  it('UU24 app tự rời màn (đơn đã trả / huỷ) thì không hỏi', () => {
    const poll = screen.slice(
      screen.indexOf("'toast.orderNoLongerEditable'") - 300,
    )
    expect(poll.slice(0, 500)).toMatch(/allowLeaveRef\.current = true/)
    expect(screen).toMatch(/if \(allowLeaveRef\.current\)/)
  })
})

it('UU25 khay tab (đè lên header) không nuốt chạm của nút back / đồng hồ', () => {
  // Khay ngoài phủ từ mép trên (đệm STATIC_TOP_INSET + 60) và zIndex cao hơn
  // header — phần đệm trong suốt phải cho chạm đi xuyên qua
  expect(screen).toMatch(
    /<View\s+pointerEvents="box-none"\s+style=\{\[s\.segmentWrap/,
  )
})
