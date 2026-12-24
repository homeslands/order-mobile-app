import type {
  IApiResponse,
  ICustomerServicePackage,
  IPaginationResponse,
  IServicePackageOrder,
  IServicePackagePageQuery,
  IServicePackageTemplate,
  IServicePackageUsage,
  IServicePackageUsageQuery,
  ServicePackageBuyMethod,
  ServicePackageOrderStatus,
} from '@/types'
import { http } from '@/utils'

type ListResult<T> = T[] | IPaginationResponse<T> | null | undefined

/**
 * Swagger ghi `result` là mảng nhưng endpoint nhận page / size, còn các danh
 * sách khác của BE trả dạng phân trang. Nhận cả hai, luôn trả về một trang.
 * Mảng: còn trang sau khi đủ `size` dòng.
 */
export function toPage<T>(
  result: ListResult<T>,
  { page, size }: IServicePackagePageQuery,
): IPaginationResponse<T> {
  if (result && !Array.isArray(result)) return result
  const items = result ?? []
  const hasNext = items.length >= size
  return {
    items,
    total: (page - 1) * size + items.length,
    page,
    pageSize: size,
    totalPages: hasNext ? page + 1 : page,
    hasNext,
    hasPrevious: page > 1,
  }
}

/** Các gói khách đã mua (khách lấy từ token), mới nhất trước. */
export async function getMyServicePackages(
  params: IServicePackagePageQuery,
): Promise<IApiResponse<IPaginationResponse<ICustomerServicePackage>>> {
  const response = await http.get<
    IApiResponse<ListResult<ICustomerServicePackage>>
  >('/service-package/me', { params })
  return {
    ...response.data,
    result: toPage(response.data.result, params),
  }
}

/** Từng ly đã dùng của một gói, mới nhất trước. Lỗi 161210: không phải gói của khách. */
export async function getMyServicePackageUsages({
  slug,
  ...params
}: IServicePackageUsageQuery): Promise<
  IApiResponse<IPaginationResponse<IServicePackageUsage>>
> {
  const response = await http.get<
    IApiResponse<ListResult<IServicePackageUsage>>
  >(`/service-package/me/${encodeURIComponent(slug)}/usages`, { params })
  return {
    ...response.data,
    result: toPage(response.data.result, params),
  }
}

/** Gói mẫu đang bán. */
export async function getServicePackagesForSale(
  params: IServicePackagePageQuery,
): Promise<IApiResponse<IPaginationResponse<IServicePackageTemplate>>> {
  const response = await http.get<
    IApiResponse<ListResult<IServicePackageTemplate>>
  >('/service-package', { params })
  return {
    ...response.data,
    result: toPage(response.data.result, params),
  }
}

export async function getServicePackageTemplate(
  slug: string,
): Promise<IApiResponse<IServicePackageTemplate>> {
  const response = await http.get<IApiResponse<IServicePackageTemplate>>(
    `/service-package/${encodeURIComponent(slug)}`,
  )
  return response.data
}

/** Tạo đơn mua gói (chờ thanh toán). Khách lấy từ token. */
export async function createMyServicePackageOrder(
  servicePackageSlug: string,
): Promise<IApiResponse<IServicePackageOrder>> {
  const response = await http.post<IApiResponse<IServicePackageOrder>>(
    '/service-package-order/me',
    { servicePackageSlug },
  )
  return response.data
}

export async function getMyServicePackageOrders(
  params: IServicePackagePageQuery & { status?: ServicePackageOrderStatus },
): Promise<IApiResponse<IPaginationResponse<IServicePackageOrder>>> {
  const response = await http.get<
    IApiResponse<ListResult<IServicePackageOrder>>
  >('/service-package-order/me', { params })
  return {
    ...response.data,
    result: toPage(response.data.result, params),
  }
}

export async function getMyServicePackageOrder(
  slug: string,
): Promise<IApiResponse<IServicePackageOrder>> {
  const response = await http.get<IApiResponse<IServicePackageOrder>>(
    `/service-package-order/me/${encodeURIComponent(slug)}`,
  )
  return response.data
}

/**
 * Trả đơn mua gói: `point` = xu, `bank-transfer` = QR. Tạo QR phải chờ ngân
 * hàng nên cho 30 giây thay vì 10 giây chung.
 */
export async function payMyServicePackageOrder(
  slug: string,
  paymentMethod: ServicePackageBuyMethod,
): Promise<IApiResponse<IServicePackageOrder>> {
  const response = await http.post<IApiResponse<IServicePackageOrder>>(
    `/service-package-order/me/${encodeURIComponent(slug)}/payment`,
    { paymentMethod },
    { timeout: 30000 },
  )
  return response.data
}

export async function cancelMyServicePackageOrder(
  slug: string,
): Promise<IApiResponse<IServicePackageOrder>> {
  const response = await http.post<IApiResponse<IServicePackageOrder>>(
    `/service-package-order/me/${encodeURIComponent(slug)}/cancel`,
  )
  return response.data
}
