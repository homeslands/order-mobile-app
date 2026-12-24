// Tám icon hai tông vẽ riêng cho Home: render được, và dùng đủ cả ba màu
// (nét khung, nét nhấn, mảng lót) — mất một màu là mất chất "hai tông".
import { render } from '@testing-library/react-native'

import * as Icons from '@/components/home/home-icons'

const TONE = { stroke: '#111111', accent: '#d9861c', fill: '#fbe7cd' }

/** react-native-svg đổi màu hex thành số ARGB trước khi xuống native. */
function argb(hex: string): string {
  return String((0xff000000 | parseInt(hex.slice(1), 16)) >>> 0)
}
const NAMES = [
  'MemberIdIcon',
  'ScanPayIcon',
  'CoinPaymentIcon',
  'GiftCardIcon',
  'OrderIcon',
  'RedeemGiftIcon',
  'OrderHistoryIcon',
  'HotlineIcon',
  'ServicePackageIcon',
] as const

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe('home-icons', () => {
  it.each(NAMES)('%s dùng đủ nét khung, nét nhấn và mảng lót', (name) => {
    const Icon = Icons[name]
    const { toJSON } = render(<Icon size={28} {...TONE} />)
    const json = JSON.stringify(toJSON())
    expect(json).toContain(argb(TONE.stroke))
    expect(json).toContain(argb(TONE.accent))
    expect(json).toContain(argb(TONE.fill))
  })
})

// Góp ý trên máy (chọn phương án 1): Quét trả = khung quét ScanLine (4 góc +
// vạch quét), Trả bằng xu = bàn tay đưa đồng xu, Nạp xu = ví có dấu cộng
describe('icon tấm nút quầy — phương án 1', () => {
  const shape = (name: keyof typeof Icons) => {
    const Icon = Icons[name] as React.ComponentType<Icons.HomeIconProps>
    return JSON.stringify(render(<Icon size={28} {...TONE} />).toJSON())
  }

  it('Quét trả: 4 góc khung + vạch quét ngang (ScanLine)', () => {
    const json = shape('ScanPayIcon')
    expect(json).toContain('M3 7V5a2 2 0 0 1 2-2h2')
    expect(json).toContain('M7 12h10')
  })

  it('Trả bằng xu: bàn tay đưa đồng xu', () => {
    const json = shape('CoinPaymentIcon')
    expect(json).toContain('m2 16 6 6')
    expect(json).toContain('M11 15h2a2 2 0 1 0 0-4h-3')
  })

  it('Nạp xu: ví có dấu cộng; dùng đủ ba màu', () => {
    const json = shape('TopUpCoinIcon')
    expect(json).toContain('M3 5v14a2 2 0 0 0 2 2h15')
    expect(json).toContain('M9 11v5')
    expect(json).toContain(argb(TONE.stroke))
    expect(json).toContain(argb(TONE.accent))
    expect(json).toContain(argb(TONE.fill))
  })
})
