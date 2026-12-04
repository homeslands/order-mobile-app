import {
  IApiResponse,
  ILoyaltyPoint,
  ILoyaltyPointHistory,
  ILoyaltyPointHistoryQuery,
  IPaginationResponse,
  IUseLoyaltyPointResponse,
} from '@/types'
import dayjs from 'dayjs'

import { http } from '@/utils'

export async function getLoyaltyPoints(
  userSlug?: string,
): Promise<IApiResponse<ILoyaltyPoint>> {
  const url = `/accumulated-point/user/${userSlug}/points`
  const response = await http.get<IApiResponse<ILoyaltyPoint>>(url)
  return response.data
}

export async function applyLoyaltyPoint(
  orderSlug?: string,
  pointsToUse?: number,
): Promise<IApiResponse<IUseLoyaltyPointResponse>> {
  const response = await http.post<IApiResponse<IUseLoyaltyPointResponse>>(
    `/accumulated-point/order/${orderSlug}/apply-points`,
    {
      pointsToUse,
    },
  )
  return response.data
}

export async function cancelReservationForOrder(
  orderSlug: string,
): Promise<IApiResponse<void>> {
  const response = await http.post<IApiResponse<void>>(
    `/accumulated-point/order/${orderSlug}/cancel-reservation`,
  )
  return response.data
}

export async function getLoyaltyPointHistory(
  params: ILoyaltyPointHistoryQuery,
): Promise<IApiResponse<IPaginationResponse<ILoyaltyPointHistory>>> {
  const { slug, fromDate, toDate, ...rest } = params
  const url = `/accumulated-point/user/${slug}/history`
  const response = await http.get<
    IApiResponse<IPaginationResponse<ILoyaltyPointHistory>>
  >(url, {
    // BE nhận ISO datetime và parse bằng new Date() — gửi 'YYYY-MM-DD' thì
    // thành 00:00 UTC (07:00 giờ VN), lệch 7 tiếng. Gửi trọn ngày theo giờ máy.
    params: {
      ...rest,
      fromDate: fromDate
        ? dayjs(fromDate).startOf('day').toISOString()
        : undefined,
      toDate: toDate ? dayjs(toDate).endOf('day').toISOString() : undefined,
    },
    paramsSerializer: { indexes: null },
  })
  return response.data
}
