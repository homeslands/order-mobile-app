// Đợt 2 — tab "Thẻ quà" thành ví xu (spec 2026-12-02 mục 5.2, 5.9). Kiểm
// trên mã nguồn những gì render test không với tới (route, lối vào).
import { execSync } from 'child_process'
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs
    .readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

// Đợt 3: màn Nạp xu / Tặng xu thay màn tạm (danh sách + giỏ thẻ)
describe('Nạp xu / Tặng xu', () => {
  it('màn stack đọc ý định từ route, không còn giỏ thẻ', () => {
    const buy = read('app/gift-card/buy.tsx')
    expect(buy).toMatch(/useLocalSearchParams/)
    expect(buy).toMatch(/<FloatingHeader/)
    expect(buy).not.toMatch(/useGiftCardStore|TabScreenLayout/)
  })
})

describe('Tab ví xu', () => {
  it('tab không còn là cửa hàng: không giỏ thẻ, không danh sách mệnh giá', () => {
    const tab = read('app/(tabs)/gift-card.tsx')
    expect(tab).not.toMatch(/useGiftCardStore|ShoppingCart|GiftCardListItem/)
    expect(tab).toMatch(/useTabBarBottomPadding\(\)/)
  })
})

// Mọi lối vào xu trỏ về tab ví; hub "Thẻ quà tặng & Xu" bỏ — route cũ chuyển
// hướng về tab để link / màn đang giữ trong stack không gãy (spec 5.9)
describe('Lối vào ví xu', () => {
  it('Tài khoản (tab): mục Thẻ quà & Xu mở tab, không còn hub', () => {
    const src = read('app/(tabs)/profile/index.tsx')
    expect(src).not.toMatch(/gift-card-hub/)
    expect(src).toMatch(/navigateNative\.navigate\('\/\(tabs\)\/gift-card'\)/)
  })

  it('Tài khoản (stack): mục Xu về tab bằng dismissTo', () => {
    const src = read('app/profile/index.tsx')
    expect(src).not.toMatch(/push\('\/profile\/coin-hub'/)
    expect(src).toMatch(/dismissTo\(\s*'\/\(tabs\)\/gift-card'/)
  })

  it('route hub cũ chỉ còn chuyển hướng về tab', () => {
    const hub = read('app/profile/gift-card-hub.tsx')
    expect(hub).toMatch(/dismissTo\(\s*'\/\(tabs\)\/gift-card'/)
    expect(hub).not.toMatch(/<ScrollView|useCoinBalance/)
  })

  it('không chỗ nào còn mở hub', () => {
    const out = execSync(
      'grep -rln "push(\'/profile/gift-card-hub\'" app components lib hooks || true',
      { cwd: path.resolve(__dirname, '../..'), encoding: 'utf-8' },
    )
    expect(out.trim()).toBe('')
  })
})

// Review cuối: các nút "Mua thẻ" cũ trỏ tab (khi tab còn là cửa hàng) giờ
// rơi vào ví — phải tới thẳng màn Mua thẻ
describe('Lối vào Mua thẻ', () => {
  it('Thẻ của tôi (trống): Mua thẻ mở màn Mua thẻ, không về ví', () => {
    const src = read('app/profile/gift-cards.tsx')
    // Thẻ của tôi chứa mã đã mua → Tặng xu, cách "Gửi mã thẻ" (spec 5.3)
    expect(src).toMatch(
      /navigateNative\.push\(\s*'\/gift-card\/buy\?intent=gift&method=code'/,
    )
    expect(src).not.toMatch(/dismissTo\(\s*'\/\(tabs\)\/gift-card'/)
  })

  it('checkout giỏ trống: về màn Mua thẻ (route stack), không replace tab', () => {
    const src = read('app/gift-card/checkout/index.tsx')
    expect(src).toMatch(
      /<Redirect href=\{'\/gift-card\/buy\?intent=self' as Href\} \/>/,
    )
    expect(src).not.toMatch(/Redirect href="\/\(tabs\)\/gift-card"/)
  })
})

describe('Home — đơn hàng gần đây', () => {
  it('nằm sau lưới nút, trước Khám phá thực đơn; kéo làm mới tải lại', () => {
    const home = read('app/(tabs)/home.tsx')
    const at = home.indexOf('<RecentOrders')
    expect(at).toBeGreaterThan(home.indexOf('<HomeActionGrid'))
    expect(at).toBeLessThan(home.indexOf("t('exploreMenu')"))
    expect(home).toMatch(/queryKey: \['orders', 'history'\]/)
  })
})

// Đợt 3: bỏ giỏ thẻ — lựa chọn sống trong màn Nạp xu / Tặng xu (spec 5.3)
describe('Bỏ giỏ thẻ', () => {
  it('không còn file của giỏ thẻ / màn chọn loại cũ', () => {
    for (const f of [
      'stores/gift-card.store.ts',
      'components/gift-card/gift-card-exists-warning-dialog.tsx',
      'components/gift-card/gift-card-cart-item.tsx',
      'components/gift-card/gift-card-selected-sheet.tsx',
      'components/gift-card/gift-card-list-item.tsx',
      'components/gift-card/gift-card-type-selector.tsx',
      'app/gift-card/checkout/schema.ts',
    ]) {
      expect(fs.existsSync(path.resolve(__dirname, '../..', f))).toBe(false)
    }
  })

  it('không chỗ nào còn dùng giỏ thẻ hay trần 5.000.000 viết cứng', () => {
    const out = execSync(
      'grep -rlE "useGiftCardStore|GiftCardExistsWarningDialog|GIFT_CARD_MAX_ORDER_AMOUNT" app components hooks lib stores utils constants || true',
      { cwd: path.resolve(__dirname, '../..'), encoding: 'utf-8' },
    )
    expect(out.trim()).toBe('')
  })

  it('checkout cũ chỉ còn chuyển hướng', () => {
    const src = read('app/gift-card/checkout/index.tsx')
    expect(src).not.toMatch(/useZodForm|BottomSheetModal|createOrder/)
  })
})

// Review cuối: ios/ có Info.plist được theo dõi, build không qua prebuild —
// plugin expo-contacts không tự ghi câu xin quyền; thiếu thì App Store báo
// ITMS-90683
it('Info.plist có câu xin quyền danh bạ', () => {
  const plist = fs.readFileSync(
    path.resolve(__dirname, '../../ios/TRENDCoffee/Info.plist'),
    'utf-8',
  )
  expect(plist).toMatch(
    /<key>NSContactsUsageDescription<\/key>\s*<string>[^<]+<\/string>/,
  )
})
