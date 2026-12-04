import { readFileSync } from 'fs'
import { join } from 'path'

import { colors } from '@/constants/colors.constant'
import {
  SEASONAL_THEMES,
  type SeasonalPalette,
} from '@/constants/seasonal-theme.constant'
import { setActivePalette } from '@/lib/seasonal-theme/active-palette'
import { getThemeColor } from '@/lib/utils'

const noel = SEASONAL_THEMES.find((t) => t.id === 'noel')
  ?.primary as SeasonalPalette

describe('colors.primary theo chủ đề', () => {
  afterEach(() => setActivePalette(null))

  it('không có chủ đề: giữ màu mặc định', () => {
    expect(colors.primary.light).toBe('#F7A737')
    expect(colors.primary.dark).toBe('#D68910')
    expect(getThemeColor(false).primary).toBe('#F7A737')
    expect(getThemeColor(true).primary).toBe('#D68910')
  })

  it('có chủ đề Noel: đọc lại màu mỗi lần truy cập', () => {
    setActivePalette(noel)
    expect(colors.primary.light).toBe('#D92D3A')
    expect(colors.primary.dark).toBe('#E5484D')
    expect(getThemeColor(false).primary).toBe('#D92D3A')
    expect(getThemeColor(true).primary).toBe('#E5484D')
  })

  it('hết chủ đề: trả về mặc định', () => {
    setActivePalette(noel)
    setActivePalette(null)
    expect(colors.primary.light).toBe('#F7A737')
  })
})

describe('màu chính không bị đóng băng trong StyleSheet.create', () => {
  const files = [
    'components/scan/qr-camera.tsx',
    'components/scan/voucher-qr-scanner.tsx',
  ]

  it.each(files)('%s', (file) => {
    const src = readFileSync(join(__dirname, '../..', file), 'utf8')
    const blocks = src.split('StyleSheet.create(').slice(1)
    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      // Mỗi khối kết thúc ở `})` đầu tiên nằm ở cột 0.
      const body = block.split(/\n\}\)/)[0]
      expect(body).not.toMatch(/colors\.primary/)
    }
  })
})

describe('không còn cam viết cứng thay cho màu chính', () => {
  const files = [
    'app/payment/point-confirm.tsx',
    'app/update-order/[slug].tsx',
    'components/delivery/delivery-info-row.tsx',
  ]

  it.each(files)('%s', (file) => {
    const src = readFileSync(join(__dirname, '../..', file), 'utf8')
    expect(src).not.toMatch(/#F7A737|#D68910/i)
    expect(src).not.toMatch(/rgba\(\s*(247,\s*167,\s*55|214,\s*137,\s*16)/)
  })
})
