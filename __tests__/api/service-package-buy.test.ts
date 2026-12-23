// Mua gói — /service-package (bán) và /service-package-order/me (đơn mua).
import {
  cancelMyServicePackageOrder,
  createMyServicePackageOrder,
  getMyServicePackageOrder,
  getMyServicePackageOrders,
  getServicePackageTemplate,
  getServicePackagesForSale,
  payMyServicePackageOrder,
} from '@/api/service-package'
import { ServicePackageOrderStatus } from '@/types'

const mockGet = jest.fn()
const mockPost = jest.fn()
jest.mock('@/utils', () => ({
  http: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}))

beforeEach(() => {
  mockGet.mockReset()
  mockPost.mockReset()
})

describe('getServicePackagesForSale', () => {
  it('GET /service-package với page / size, quy mảng về một trang', async () => {
    mockGet.mockResolvedValue({
      data: { result: [{ slug: 'a' }, { slug: 'b' }] },
    })
    const res = await getServicePackagesForSale({ page: 1, size: 10 })
    expect(mockGet).toHaveBeenCalledWith('/service-package', {
      params: { page: 1, size: 10 },
    })
    expect(res.result.items).toHaveLength(2)
    expect(res.result.hasNext).toBe(false)
  })
})

describe('getServicePackageTemplate', () => {
  it('GET /service-package/{slug}, slug được encode', async () => {
    mockGet.mockResolvedValue({ data: { result: { slug: 'a b' } } })
    await getServicePackageTemplate('a b')
    expect(mockGet).toHaveBeenCalledWith('/service-package/a%20b')
  })
})

describe('createMyServicePackageOrder', () => {
  it('POST /service-package-order/me kèm servicePackageSlug', async () => {
    mockPost.mockResolvedValue({ data: { result: { slug: 'o1' } } })
    const res = await createMyServicePackageOrder('p1')
    expect(mockPost).toHaveBeenCalledWith('/service-package-order/me', {
      servicePackageSlug: 'p1',
    })
    expect(res.result).toEqual({ slug: 'o1' })
  })
})

describe('getMyServicePackageOrders', () => {
  it('GET /service-package-order/me với status, quy mảng về trang', async () => {
    mockGet.mockResolvedValue({ data: { result: [{ slug: 'o1' }] } })
    const res = await getMyServicePackageOrders({
      page: 1,
      size: 10,
      status: ServicePackageOrderStatus.PENDING,
    })
    expect(mockGet).toHaveBeenCalledWith('/service-package-order/me', {
      params: { page: 1, size: 10, status: 'pending' },
    })
    expect(res.result.items).toEqual([{ slug: 'o1' }])
    expect(res.result.hasNext).toBe(false)
  })
})

describe('getMyServicePackageOrder', () => {
  it('GET /service-package-order/me/{slug}', async () => {
    mockGet.mockResolvedValue({ data: { result: { slug: 'o/1' } } })
    await getMyServicePackageOrder('o/1')
    expect(mockGet).toHaveBeenCalledWith('/service-package-order/me/o%2F1')
  })
})

describe('payMyServicePackageOrder', () => {
  it('POST .../{slug}/payment kèm paymentMethod, chờ tối đa 30 giây', async () => {
    mockPost.mockResolvedValue({ data: { result: { slug: 'o1' } } })
    await payMyServicePackageOrder('o1', 'point')
    expect(mockPost).toHaveBeenCalledWith(
      '/service-package-order/me/o1/payment',
      { paymentMethod: 'point' },
      { timeout: 30000 },
    )
  })
})

describe('cancelMyServicePackageOrder', () => {
  it('POST .../{slug}/cancel', async () => {
    mockPost.mockResolvedValue({ data: { result: { slug: 'o1' } } })
    await cancelMyServicePackageOrder('o1')
    expect(mockPost).toHaveBeenCalledWith('/service-package-order/me/o1/cancel')
  })
})
