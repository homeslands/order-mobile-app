import {
  IApiResponse,
  IAnalyzePointTransaction,
  IPaginationResponse,
  IPointTransaction,
  IPointTransactionQuery,
} from '@/types'
import { http } from '@/utils'

export async function getPointTransactions(
  params: IPointTransactionQuery,
): Promise<IApiResponse<IPaginationResponse<IPointTransaction>>> {
  // BE nhận startDate / endDate (find-all-point-transaction.dto.ts) và bỏ
  // tham số lạ (whitelist) — gửi fromDate / toDate là không lọc gì cả
  const { fromDate, toDate, ...rest } = params
  const response = await http.get<
    IApiResponse<IPaginationResponse<IPointTransaction>>
  >('/point-transaction', {
    params: { ...rest, startDate: fromDate, endDate: toDate },
  })
  return response.data
}

export async function getPointTransactionAnalysis(
  userSlug: string,
): Promise<IApiResponse<IAnalyzePointTransaction>> {
  const response = await http.get<IApiResponse<IAnalyzePointTransaction>>(
    '/point-transaction/analysis',
    { params: { userSlug } },
  )
  return response.data
}
