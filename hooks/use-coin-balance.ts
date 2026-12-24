import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { getBalance } from '@/api'
import { QUERYKEY } from '@/constants'
import { extractStatusCode } from '@/lib/global-error-gate'
import { useUserStore } from '@/stores'

/** BE: khách chưa từng có xu nên chưa có dòng số dư. */
const BALANCE_NOT_FOUND = 158202

export function useCoinBalance(enabled = true) {
  const userSlug = useUserStore((s) => s.userInfo?.slug)

  const query = useQuery({
    queryKey: [QUERYKEY.profile, 'balance', userSlug],
    queryFn: async () => {
      try {
        return await getBalance(userSlug!)
      } catch (error) {
        // Chưa có số dư là 0 xu, không phải lỗi để báo khách
        if (extractStatusCode(error) === BALANCE_NOT_FOUND) return null
        throw error
      }
    },
    select: (data) => data?.result?.points ?? 0,
    enabled: !!userSlug && enabled,
    placeholderData: keepPreviousData,
  })

  return {
    balance: query.data ?? 0,
    /** false khi chưa có dữ liệu — `balance` lúc đó là 0 giả, không phải số dư thật. */
    hasData: query.data !== undefined,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  }
}
