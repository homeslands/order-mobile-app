// Thanh trạng thái trên cảnh lễ hội (spec §6.3): chữ sáng khi Home đang focus
// và cảnh còn dưới giờ/pin; trả về kiểu thường khi lớp nền thanh trạng thái đã
// đục hẳn (cuộn qua cảnh) hoặc Home mất focus.
import { act, render, screen } from '@testing-library/react-native'
import { Platform } from 'react-native'

import { SeasonalStatusBar } from '@/components/seasonal/seasonal-status-bar'
import { useHomeStatusBarStore } from '@/stores/home-status-bar.store'

let mockFocused = true
const mockToJs = jest.fn()
let mockRunReaction: () => void = () => {}

jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockFocused,
}))

jest.mock('expo-status-bar', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { createElement: h } = require('react')
  const { View } = require('react-native')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    StatusBar: ({ style }: { style: string }) =>
      h(View, { testID: 'status-bar', accessibilityHint: style }),
  }
})

// useAnimatedReaction giả: chạy khi mount và mỗi lần test "cuộn" (như worklet
// thật chạy mỗi khi scrollY đổi); runOnJS đếm số lần gọi về JS.
jest.mock('react-native-reanimated', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { useEffect, useRef } = require('react') as typeof import('react')
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    useAnimatedReaction: <T,>(
      prepare: () => T,
      react: (cur: T, prev: T | null) => void,
    ) => {
      const prev = useRef<T | null>(null)
      useEffect(() => {
        mockRunReaction = () => {
          const cur = prepare()
          react(cur, prev.current)
          prev.current = cur
        }
        mockRunReaction()
      })
    },
    runOnJS:
      (fn: (...a: unknown[]) => void) =>
      (...a: unknown[]) => {
        mockToJs()
        fn(...a)
      },
  }
})

const THRESHOLD = 200
const scrollY = { value: 0 }

const renderBar = () =>
  render(<SeasonalStatusBar scrollY={scrollY as never} threshold={THRESHOLD} />)

const scrollTo = (y: number) =>
  act(() => {
    scrollY.value = y
    mockRunReaction()
  })

const barStyle = () =>
  screen.queryByTestId('status-bar')?.props.accessibilityHint as
    | string
    | undefined

describe('SeasonalStatusBar', () => {
  beforeEach(() => {
    mockFocused = true
    scrollY.value = 0
    mockToJs.mockClear()
  })

  it('ở đầu trang, Home đang focus: thanh trạng thái chữ sáng', () => {
    renderBar()
    expect(barStyle()).toBe('light')
  })

  it('Home mất focus: không ghi đè (về kiểu thường của app)', () => {
    mockFocused = false
    renderBar()
    expect(barStyle()).toBeUndefined()
  })

  it('cuộn tới lúc lớp nền đục hẳn: bỏ ghi đè; cuộn lên lại: chữ sáng', () => {
    renderBar()
    scrollTo(THRESHOLD)
    expect(barStyle()).toBeUndefined()
    scrollTo(THRESHOLD - 1)
    expect(barStyle()).toBe('light')
  })

  it('chỉ gọi về JS khi trạng thái đổi, không mỗi khung hình', () => {
    renderBar()
    const afterMount = mockToJs.mock.calls.length
    scrollTo(10)
    scrollTo(20)
    expect(mockToJs.mock.calls.length).toBe(afterMount)
    scrollTo(THRESHOLD + 50)
    scrollTo(THRESHOLD + 80)
    expect(mockToJs.mock.calls.length).toBe(afterMount + 1)
  })
})

// Android: native stack (react-native-screens) tự đặt kiểu thanh trạng thái
// theo option `statusBarStyle` của màn trong stack gốc và đè <StatusBar>.
// Báo "cảnh lễ đang dưới giờ / pin" qua store; stack gốc đè option của màn
// (tabs) chỉ khi đó, còn lại theo theme — không ghi cứng giá trị nào lại
// (ghi cứng thì đổi sáng / tối sau đó sẽ kẹt sai màu). iOS không đụng tới.
describe('SeasonalStatusBar — Android', () => {
  const setOS = (os: 'ios' | 'android') =>
    Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true })
  const light = () => useHomeStatusBarStore.getState().lightOverScene

  beforeEach(() => {
    mockFocused = true
    scrollY.value = 0
    useHomeStatusBarStore.setState({ lightOverScene: false })
  })
  afterAll(() => setOS('ios'))

  it('trên cảnh: báo chữ sáng; cuộn qua: thôi', () => {
    setOS('android')
    renderBar()
    expect(light()).toBe(true)
    scrollTo(THRESHOLD)
    expect(light()).toBe(false)
  })

  it('rời Home (gỡ): thôi báo', () => {
    setOS('android')
    const r = renderBar()
    expect(light()).toBe(true)
    r.unmount()
    expect(light()).toBe(false)
  })

  it('iOS: không báo', () => {
    setOS('ios')
    renderBar()
    expect(light()).toBe(false)
  })
})

it('stack gốc: màn (tabs) đè chữ sáng chỉ khi store báo', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path')
  const src = fs.readFileSync(
    path.resolve(
      __dirname,
      '../../../layouts/stack-with-master-transition.tsx',
    ),
    'utf-8',
  )
  expect(src).toMatch(/useHomeStatusBarStore\(\(s\) => s\.lightOverScene\)/)
  expect(src).toMatch(
    /name="\(tabs\)"[\s\S]{0,200}lightOverScene \? \{ statusBarStyle: 'light' \}/,
  )
})
