// Tạm dừng / huỷ hiệu ứng khi mất focus hoặc app ra nền, và khi unmount.
let mockActive = true
const mockListeners = new Set<() => void>()
const mockCancel = jest.fn()

const setActive = (value: boolean) => {
  mockActive = value
  mockListeners.forEach((l) => l())
}

jest.mock('react-native-reanimated', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ...require('react-native-reanimated/mock'),
  cancelAnimation: (...args: unknown[]) => mockCancel(...args),
}))

jest.mock('@/hooks/use-effect-active', () => ({
  useEffectActive: () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useSyncExternalStore } = require('react')
    return useSyncExternalStore(
      (l: () => void) => {
        mockListeners.add(l)
        return () => mockListeners.delete(l)
      },
      () => mockActive,
    ) as boolean
  },
}))

import { act, render } from '@testing-library/react-native'

import { FireworksEffect } from '@/components/seasonal/fireworks-effect'
import { SnowEffect } from '@/components/seasonal/snow-effect'

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

beforeEach(() => {
  mockActive = true
  mockListeners.clear()
  mockCancel.mockClear()
})

describe('SnowEffect', () => {
  it('đang active: không huỷ vòng lặp', () => {
    render(<SnowEffect />)
    expect(mockCancel).not.toHaveBeenCalled()
  })

  it('mất focus / ra nền: huỷ vòng lặp', () => {
    render(<SnowEffect />)
    act(() => setActive(false))
    expect(mockCancel).toHaveBeenCalledTimes(1)
  })

  it('unmount: huỷ vòng lặp', () => {
    const { unmount } = render(<SnowEffect />)
    unmount()
    expect(mockCancel).toHaveBeenCalledTimes(1)
  })

  it('quay lại active: chạy lại, mất active lần nữa thì huỷ lần nữa', () => {
    render(<SnowEffect />)
    act(() => setActive(false))
    act(() => setActive(true))
    act(() => setActive(false))
    expect(mockCancel).toHaveBeenCalledTimes(2)
  })
})

describe('FireworksEffect', () => {
  it('đang active: không gọi onDone ngay', () => {
    const onDone = jest.fn()
    render(<FireworksEffect onDone={onDone} />)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('mất active giữa chừng: gọi onDone sớm và huỷ các chùm', () => {
    const onDone = jest.fn()
    render(<FireworksEffect onDone={onDone} />)
    act(() => setActive(false))
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(mockCancel).toHaveBeenCalledTimes(5)
  })
})
