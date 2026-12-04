const mockRefresh = jest.fn()
const mockRemove = jest.fn()
const mockAddEventListener = jest.fn()
let mockServerListeners: Array<() => void> = []
const mockOff = jest.fn()

jest.mock('react-native', () => ({
  AppState: {
    addEventListener: (...args: unknown[]) => mockAddEventListener(...args),
  },
}))

jest.mock('@/lib/auth/server-clock', () => ({
  onServerTimeRecorded: (l: () => void) => {
    mockServerListeners.push(l)
    return mockOff
  },
}))

jest.mock('@/stores/seasonal-theme.store', () => ({
  useSeasonalThemeStore: { getState: () => ({ refresh: mockRefresh }) },
}))

const loadSetup = () =>
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/lib/seasonal-theme/setup')
  })

describe('seasonal-theme setup', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockServerListeners = []
    mockAddEventListener.mockReturnValue({ remove: mockRemove })
  })

  it('AppState active → refresh, trạng thái khác thì không', () => {
    loadSetup()
    const handler = mockAddEventListener.mock.calls[0][1] as (s: string) => void
    handler('background')
    expect(mockRefresh).not.toHaveBeenCalled()
    handler('active')
    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })

  it('có giờ server → refresh một lần rồi tự huỷ', () => {
    loadSetup()
    mockServerListeners[0]()
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(mockOff).toHaveBeenCalled()
  })

  it('nạp lại module gỡ đăng ký lần trước (idempotent)', () => {
    loadSetup()
    mockRemove.mockClear()
    loadSetup()
    expect(mockRemove).toHaveBeenCalledTimes(1)
  })
})
