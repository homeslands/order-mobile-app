import { useQuery } from '@tanstack/react-query'

import { getCoinPolicies } from '@/api/coin-policy'
import { QUERYKEY } from '@/constants/query.constant'
import { maxBalanceFromPolicies } from '@/utils/coin-limit'

/**
 * Số dư tối đa theo chính sách của BE. Lỗi / chưa tải → null (không giới
 * hạn): BE vẫn là chốt cuối, không khoá màn mua vì một lời gọi phụ.
 */
export function useMaxBalance(enabled: boolean) {
  const query = useQuery({
    queryKey: [QUERYKEY.coinPolicy],
    queryFn: getCoinPolicies,
    select: (d) => maxBalanceFromPolicies(d.result),
    staleTime: 5 * 60_000,
    enabled,
  })
  return {
    maxBalance: query.data ?? null,
    isLoaded: query.isFetched,
  }
}
