import { IApiResponse, ICoinPolicy } from '@/types'
import { http } from '@/utils'

/** Chính sách xu (GET /coin-policy) — khách đọc được, dùng để biết trần số dư. */
export async function getCoinPolicies(): Promise<IApiResponse<ICoinPolicy[]>> {
  const response = await http.get<IApiResponse<ICoinPolicy[]>>('/coin-policy')
  return response.data
}
