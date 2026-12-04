// Tên / dạng tham số app gửi phải khớp DTO của BE. BE dùng
// ValidationPipe({ whitelist: true }) — tham số sai tên bị xoá lặng lẽ.
import dayjs from 'dayjs'

import { getCardOrders } from '@/api/card-order'
import { getLoyaltyPointHistory } from '@/api/loyalty-point'
import { getPointTransactions } from '@/api/point-transaction'

const mockGet = jest.fn()
jest.mock('@/utils', () => ({
  http: { get: (...args: unknown[]) => mockGet(...args) },
}))

const lastParams = () =>
  (mockGet.mock.calls.at(-1)?.[1] as { params: Record<string, unknown> }).params

beforeEach(() => {
  mockGet.mockReset()
  mockGet.mockResolvedValue({ data: { result: { items: [] } } })
})

describe('Ví xu — /point-transaction', () => {
  it('gửi startDate / endDate (BE không nhận fromDate / toDate)', async () => {
    await getPointTransactions({
      userSlug: 'u1',
      page: 1,
      size: 20,
      fromDate: '2026-11-01',
      toDate: '2026-11-27',
    })
    const p = lastParams()
    expect(p.startDate).toBe('2026-11-01')
    expect(p.endDate).toBe('2026-11-27')
    expect(p).not.toHaveProperty('fromDate')
    expect(p).not.toHaveProperty('toDate')
    expect(p.userSlug).toBe('u1')
  })
})

describe('Lịch sử mua thẻ — /card-order', () => {
  it('gửi size (BE không nhận limit)', async () => {
    await getCardOrders({ size: 20, page: 1 } as Parameters<
      typeof getCardOrders
    >[0])
    const p = lastParams()
    expect(p.size).toBe(20)
    expect(p).not.toHaveProperty('limit')
    expect(p.sort).toBe('createdAt,desc')
  })
})

describe('Lịch sử điểm — /accumulated-point/user/:slug/history', () => {
  it('gửi ISO trọn ngày theo giờ máy, không gửi YYYY-MM-DD', async () => {
    await getLoyaltyPointHistory({
      slug: 'u1',
      page: 1,
      size: 20,
      types: [],
      fromDate: '2026-11-01',
      toDate: '2026-11-27',
    } as Parameters<typeof getLoyaltyPointHistory>[0])
    const p = lastParams()
    expect(p.fromDate).toBe(dayjs('2026-11-01').startOf('day').toISOString())
    expect(p.toDate).toBe(dayjs('2026-11-27').endOf('day').toISOString())
    // Giao dịch 23:30 ngày 27 (giờ máy) nằm trong khoảng
    const late = dayjs('2026-11-27T23:30:00').toDate()
    expect(late <= new Date(p.toDate as string)).toBe(true)
  })

  it('không chọn ngày thì không gửi', async () => {
    await getLoyaltyPointHistory({
      slug: 'u1',
      page: 1,
      size: 20,
      types: [],
    } as Parameters<typeof getLoyaltyPointHistory>[0])
    const p = lastParams()
    expect(p.fromDate).toBeUndefined()
    expect(p.toDate).toBeUndefined()
  })
})
