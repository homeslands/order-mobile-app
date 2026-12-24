// Khách chưa có dòng số dư (BE 158202) là 0 xu, không phải lỗi. Lỗi khác vẫn
// là lỗi.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { getBalance } from '@/api'
import { useCoinBalance } from '@/hooks/use-coin-balance'

jest.mock('@/api', () => ({ getBalance: jest.fn() }))
jest.mock('@/stores', () => ({
  useUserStore: (sel: (s: unknown) => unknown) =>
    sel({ userInfo: { slug: 'u1' } }),
}))

const balance = getBalance as jest.Mock

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  return renderHook(() => useCoinBalance(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

const beError = (statusCode: number) => ({ response: { data: { statusCode } } })

it('chưa có số dư (158202): 0 xu, không lỗi', async () => {
  balance.mockRejectedValue(beError(158202))
  const { result } = setup()
  await waitFor(() => expect(result.current.hasData).toBe(true))
  expect(result.current.balance).toBe(0)
  expect(result.current.isError).toBe(false)
})

it('lỗi khác: vẫn là lỗi', async () => {
  balance.mockRejectedValue(beError(500))
  const { result } = setup()
  await waitFor(() => expect(result.current.isError).toBe(true))
})
