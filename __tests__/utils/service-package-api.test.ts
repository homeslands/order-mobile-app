// Gói của tôi — /service-package/me và /me/{slug}/usages (BE order).
// Swagger ghi `result` là mảng nhưng endpoint nhận page/size: lớp api nhận cả
// mảng lẫn dạng phân trang và luôn trả IPaginationResponse.
import {
  getMyServicePackages,
  getMyServicePackageUsages,
} from '@/api/service-package'

const mockGet = jest.fn()
jest.mock('@/utils', () => ({
  http: { get: (...args: unknown[]) => mockGet(...args) },
}))

beforeEach(() => mockGet.mockReset())

describe('getMyServicePackages', () => {
  it('gọi /service-package/me với page / size', async () => {
    mockGet.mockResolvedValue({ data: { result: [] } })
    await getMyServicePackages({ page: 1, size: 100 })
    expect(mockGet).toHaveBeenCalledWith('/service-package/me', {
      params: { page: 1, size: 100 },
    })
  })

  it('result là mảng ⇒ quy về một trang', async () => {
    mockGet.mockResolvedValue({
      data: { statusCode: 200, result: [{ slug: 'p1' }, { slug: 'p2' }] },
    })
    const res = await getMyServicePackages({ page: 1, size: 100 })
    expect(res.result.items).toEqual([{ slug: 'p1' }, { slug: 'p2' }])
    expect(res.result.total).toBe(2)
    expect(res.result.hasNext).toBe(false)
    expect(res.result.totalPages).toBe(1)
  })

  it('result đã phân trang ⇒ giữ nguyên', async () => {
    const page = {
      items: [{ slug: 'p1' }],
      total: 1,
      page: 1,
      pageSize: 100,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    }
    mockGet.mockResolvedValue({ data: { result: page } })
    const res = await getMyServicePackages({ page: 1, size: 100 })
    expect(res.result).toEqual(page)
  })

  it('result rỗng / null ⇒ trang rỗng, không văng', async () => {
    mockGet.mockResolvedValue({ data: { result: null } })
    const res = await getMyServicePackages({ page: 1, size: 100 })
    expect(res.result.items).toEqual([])
    expect(res.result.hasNext).toBe(false)
  })
})

describe('getMyServicePackageUsages', () => {
  it('gọi /service-package/me/{slug}/usages', async () => {
    mockGet.mockResolvedValue({ data: { result: [] } })
    await getMyServicePackageUsages({ slug: 'pk 1', page: 2, size: 20 })
    expect(mockGet).toHaveBeenCalledWith('/service-package/me/pk%201/usages', {
      params: { page: 2, size: 20 },
    })
  })

  it('mảng đủ size ⇒ còn trang sau; thiếu ⇒ hết', async () => {
    mockGet.mockResolvedValue({
      data: {
        result: Array.from({ length: 20 }, (_, i) => ({ slug: `u${i}` })),
      },
    })
    const full = await getMyServicePackageUsages({
      slug: 'p',
      page: 2,
      size: 20,
    })
    expect(full.result.hasNext).toBe(true)
    expect(full.result.page).toBe(2)
    expect(full.result.totalPages).toBe(3)

    mockGet.mockResolvedValue({ data: { result: [{ slug: 'u1' }] } })
    const last = await getMyServicePackageUsages({
      slug: 'p',
      page: 3,
      size: 20,
    })
    expect(last.result.hasNext).toBe(false)
    expect(last.result.totalPages).toBe(3)
  })
})
