import { renderHook } from '@testing-library/react-native'

import { useServicePackageUse } from '@/hooks/use-service-package-use'

let mockUser: { slug: string } | null = null
let mockPackages: { slug: string; status: string }[] | undefined
let mockFlags: unknown

jest.mock('@/stores/user.store', () => ({
  useUserStore: (sel: (s: unknown) => unknown) => sel({ userInfo: mockUser }),
}))
jest.mock('@/hooks/use-service-package', () => ({
  useMyServicePackages: () => ({ data: mockPackages }),
}))
jest.mock('@/hooks/use-feature-lock', () => ({
  useGetSystemFeatureFlagsByGroup: () => ({ data: mockFlags }),
}))

const flags = (isLocked: boolean) => ({
  result: [{ name: 'USE', isLocked }],
})

beforeEach(() => {
  mockUser = { slug: 'u1' }
  mockPackages = [{ slug: 'p1', status: 'active' }]
  mockFlags = flags(false)
})

it('không đăng nhập ⇒ enabled false', () => {
  mockUser = null
  const { result } = renderHook(() => useServicePackageUse())
  expect(result.current.enabled).toBe(false)
})

it('có gói active + cờ mở ⇒ enabled true, đúng gói', () => {
  const { result } = renderHook(() => useServicePackageUse())
  expect(result.current.enabled).toBe(true)
  expect(result.current.pkg?.slug).toBe('p1')
  expect(result.current.useLocked).toBe(false)
})

it('cờ USE khoá ⇒ enabled false, useLocked true', () => {
  mockFlags = flags(true)
  const { result } = renderHook(() => useServicePackageUse())
  expect(result.current.enabled).toBe(false)
  expect(result.current.useLocked).toBe(true)
})

it('cờ USE nằm trong children vẫn đọc được', () => {
  mockFlags = {
    result: [
      {
        name: 'X',
        isLocked: false,
        children: [{ name: 'USE', isLocked: true }],
      },
    ],
  }
  const { result } = renderHook(() => useServicePackageUse())
  expect(result.current.useLocked).toBe(true)
})

it('chỉ có gói expired ⇒ pkg undefined', () => {
  mockPackages = [{ slug: 'p1', status: 'expired' }]
  const { result } = renderHook(() => useServicePackageUse())
  expect(result.current.pkg).toBeUndefined()
  expect(result.current.enabled).toBe(false)
})
