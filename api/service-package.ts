import type {
  IApiResponse,
  ICustomerServicePackage,
  IPaginationResponse,
  IServicePackagePageQuery,
  IServicePackageUsage,
  IServicePackageUsageQuery,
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
