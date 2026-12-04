// Bỏ tab Thẻ quà (spec remove-gift-card-tab 4.2–4.3): thanh tab còn Trang
// chủ, Thực đơn, Tài khoản (+ giỏ) ở cả thanh tab gốc iOS 26 lẫn thanh tab tự
// vẽ; ô chia theo số mục thật (không cứng 4); link cũ /gift-card về Trang chủ.
import * as fs from 'fs'
import * as path from 'path'

const abs = (rel: string) => path.resolve(__dirname, '../../..', rel)
const read = (rel: string) => fs.readFileSync(abs(rel), 'utf-8')

import { activeTabIndex } from '@/components/navigation/tab-index'

it('không còn màn / khai báo tab Thẻ quà', () => {
  expect(fs.existsSync(abs('app/(tabs)/gift-card.tsx'))).toBe(false)
  expect(read('app/(tabs)/_layout.tsx')).not.toMatch(/name="gift-card"/)
  const nav = read('components/navigation/custom-tabs-navigator.tsx')
  expect(nav).not.toMatch(/gift-card|giftCard|GIFT_CARD/)
  expect(read('constants/navigation.config.ts')).not.toMatch(/GIFT_CARD/)
})

it('thanh tab tự vẽ: 3 mục, ô chia theo số mục', () => {
  const bar = read('components/navigation/animated-tab-bar.tsx')
  expect(bar).not.toMatch(/giftCard|GiftCard/)
  expect(bar).not.toMatch(/\/ 4\b/)
  expect(bar).toMatch(/tabConfigs\.length/)
})

it('ô đang chọn đúng vị trí: Trang chủ 0, Thực đơn 1, Tài khoản 2', () => {
  const none = {
    isHomeActive: false,
    isMenuActive: false,
    isProfileActive: false,
  }
  expect(activeTabIndex({ ...none, isHomeActive: true })).toBe(0)
  expect(activeTabIndex({ ...none, isMenuActive: true })).toBe(1)
  expect(activeTabIndex({ ...none, isProfileActive: true })).toBe(2)
  expect(activeTabIndex(none)).toBe(-1)
})

// Góp ý trên máy: với ba tab, iOS không còn tách giỏ thành nút tròn mà để
// nó trong thanh với nhãn hệ thống "Search" (tiếng Anh, sai nghĩa) — giỏ là
// tab thường, nhãn "Giỏ hàng".
it('iOS 26: giỏ là tab thường, không role="search", nhãn Giỏ hàng', () => {
  const src = read('app/(tabs)/_layout.tsx')
  expect(src).not.toMatch(/Trigger name="cart" role=/)
  expect(src).toMatch(
    /<NativeTabs\.Trigger name="cart">[\s\S]*?t\('tabs\.cart', 'Giỏ hàng'\)/,
  )
})

it('link cũ /gift-card về Trang chủ (dismissTo — xem gift-card-redirect)', () => {
  expect(read('app/gift-card/index.tsx')).toMatch(
    /dismissTo\('\/\(tabs\)\/home'\)/,
  )
})
