// Gói của tôi — ngày dùng cuối, số ngày còn lại, nhãn món.
import { daysLeft, itemLabel, lastUsableDay } from '@/utils/service-package'

// Dựng Date theo giờ máy nên test không phụ thuộc múi giờ của máy chạy.
const local = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString()

describe('lastUsableDay', () => {
  it('endAt là 00:00 ngày sau ⇒ ngày dùng cuối là hôm trước', () => {
    expect(lastUsableDay(local(2027, 1, 9)).format('DD/MM/YYYY')).toBe(
      '08/01/2027',
    )
  })
})

describe('daysLeft', () => {
  const endAt = local(2027, 1, 9) // dùng tới hết 08/01

  it('tính cả hôm nay', () => {
    expect(daysLeft(endAt, new Date(2027, 0, 8, 23, 0))).toBe(1)
    expect(daysLeft(endAt, new Date(2027, 0, 7, 8, 0))).toBe(2)
  })

  it('đã qua ngày dùng cuối ⇒ 0, không âm', () => {
    expect(daysLeft(endAt, new Date(2027, 0, 9, 0, 0))).toBe(0)
    expect(daysLeft(endAt, new Date(2027, 1, 1))).toBe(0)
  })
})

describe('itemLabel', () => {
  it('tên món · size; thiếu phần nào bỏ phần đó', () => {
    expect(
      itemLabel({
        product: { slug: 'p', name: 'Cà phê sữa' },
        variant: { slug: 'v', size: { name: 'M' } },
      }),
    ).toBe('Cà phê sữa · M')
    expect(itemLabel({ product: { slug: 'p', name: 'Trà đào' } })).toBe(
      'Trà đào',
    )
    expect(itemLabel({})).toBe('')
  })
})
