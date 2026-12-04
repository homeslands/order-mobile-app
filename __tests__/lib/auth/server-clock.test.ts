const mockStorage = new Map<string, string>()

jest.mock('@/utils/storage', () => ({
  getSyncItem: (key: string) => mockStorage.get(key) ?? null,
  setSyncItem: (key: string, value: string) => {
    mockStorage.set(key, value)
  },
  getMMKV: () => ({ remove: (key: string) => mockStorage.delete(key) }),
}))

import {
  onServerTimeRecorded,
  recordServerTime,
  resetServerClock,
  serverNow,
} from '@/lib/auth/server-clock'

const T0 = Date.UTC(2026, 10, 26, 3, 0, 0)
const T10 = Date.UTC(2026, 10, 26, 3, 10, 0)

describe('server-clock', () => {
  beforeEach(() => {
    mockStorage.clear()
    resetServerClock()
    jest.restoreAllMocks()
  })

  it('bù offset từ timestamp server', () => {
    recordServerTime('2026-11-26T03:10:00.000Z', T0)
    jest.spyOn(Date, 'now').mockReturnValue(T0)
    expect(serverNow()).toBe(T10)
  })

  it('timestamp thiếu / rác → giữ offset cũ', () => {
    recordServerTime('2026-11-26T03:10:00.000Z', T0)
    jest.spyOn(Date, 'now').mockReturnValue(T0)
    recordServerTime(undefined)
    expect(serverNow()).toBe(T10)
    recordServerTime('x')
    expect(serverNow()).toBe(T10)
  })

  it('offset lưu MMKV hỏng → offset 0', () => {
    mockStorage.set('server-clock-offset', 'abc')
    jest.spyOn(Date, 'now').mockReturnValue(T0)
    expect(serverNow()).toBe(T0)
  })

  it('offset sống qua lần khởi động sau (đọc lại từ MMKV)', () => {
    recordServerTime('2026-11-26T03:10:00.000Z', T0)
    jest.spyOn(Date, 'now').mockReturnValue(T0)
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fresh = require('@/lib/auth/server-clock') as {
        serverNow: () => number
      }
      expect(fresh.serverNow()).toBe(T10)
    })
  })

  it('resetServerClock xoá offset đã lưu', () => {
    recordServerTime('2026-11-26T03:10:00.000Z', T0)
    resetServerClock()
    jest.spyOn(Date, 'now').mockReturnValue(T0)
    expect(serverNow()).toBe(T0)
    expect(mockStorage.has('server-clock-offset')).toBe(false)
  })

  describe('onServerTimeRecorded', () => {
    it('gọi listener khi ghi được offset hợp lệ', () => {
      const listener = jest.fn()
      const off = onServerTimeRecorded(listener)
      recordServerTime('2026-12-15T00:00:00.000Z', T0)
      expect(listener).toHaveBeenCalledTimes(1)
      off()
    })

    it('không gọi với giá trị rác', () => {
      const listener = jest.fn()
      const off = onServerTimeRecorded(listener)
      recordServerTime(undefined)
      recordServerTime(123)
      recordServerTime('x')
      expect(listener).not.toHaveBeenCalled()
      off()
    })

    it('listener ném lỗi không phá recordServerTime', () => {
      const bad = jest.fn(() => {
        throw new Error('boom')
      })
      const good = jest.fn()
      const offBad = onServerTimeRecorded(bad)
      const offGood = onServerTimeRecorded(good)
      expect(() =>
        recordServerTime('2026-11-26T03:10:00.000Z', T0),
      ).not.toThrow()
      expect(good).toHaveBeenCalledTimes(1)
      jest.spyOn(Date, 'now').mockReturnValue(T0)
      expect(serverNow()).toBe(T10)
      offBad()
      offGood()
    })

    it('hàm huỷ gỡ listener', () => {
      const listener = jest.fn()
      const off = onServerTimeRecorded(listener)
      off()
      recordServerTime('2026-12-15T00:00:00.000Z', T0)
      expect(listener).not.toHaveBeenCalled()
    })
  })
})
