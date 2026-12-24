// Lõi đăng xuất dùng chung (spec profile-info-merge 4.4): dọn mọi cache gắn
// tài khoản (giữ thực đơn / banner), giỏ giữ món nhưng gỡ chủ đơn + voucher +
// nháp thanh toán / sửa đơn, gỡ FCM bằng device token đọc TRƯỚC khi xoá user;
// xoá tài khoản không chờ FCM.
import { QueryClient } from '@tanstack/react-query'

import { OrderFlowStep } from '@/constants/order-flow.constant'
import { QUERYKEY } from '@/constants/query.constant'

const mockClient = new QueryClient()
jest.mock('@/lib/query-client', () => ({
  get queryClient() {
    return mockClient
  },
}))
const mockCleanup = jest.fn()
jest.mock('@/lib/load-fcm-token-manager', () => ({
  loadFcmTokenManager: () =>
    Promise.resolve({
      cleanupTokenOnLogout: (t?: string) => mockCleanup(t),
    }),
}))
const mockResetHttp = jest.fn()
jest.mock('@/utils/http', () => ({ resetHttpState: () => mockResetHttp() }))

const mockCalls: string[] = []
const mockOrder = {
  currentStep: OrderFlowStep.PAYMENT as OrderFlowStep,
  orderingData: null as { servicePackageSlug?: string } | null,
  clearOrderingData: jest.fn(() => mockCalls.push('clearOrdering')),
  removeOrderingCustomer: jest.fn(() => mockCalls.push('removeCustomer')),
  removeOrderingVoucher: jest.fn(() => mockCalls.push('removeVoucher')),
  clearPaymentData: jest.fn(() => mockCalls.push('clearPayment')),
  clearUpdatingData: jest.fn(() => mockCalls.push('clearUpdating')),
  clearAllData: jest.fn(() => mockCalls.push('clearAll')),
  setCurrentStep: jest.fn((s: OrderFlowStep) => mockCalls.push(`step:${s}`)),
}
const mockUser = {
  deviceToken: 'tok-A' as string | undefined,
  setEmailVerificationStatus: jest.fn(),
  setPhoneNumberVerificationStatus: jest.fn(),
  removeUserInfo: jest.fn(() => {
    mockCalls.push('removeUserInfo')
    mockUser.deviceToken = undefined
  }),
}
const mockAuth = { setLogout: jest.fn(() => mockCalls.push('setLogout')) }
const mockNotif = {
  clearAll: jest.fn(() => mockCalls.push('clearNotifications')),
}
jest.mock('@/stores', () => ({
  useOrderFlowStore: { getState: () => mockOrder },
  useUserStore: { getState: () => mockUser },
  useAuthStore: { getState: () => mockAuth },
}))
jest.mock('@/stores/notification.store', () => ({
  useNotificationStore: { getState: () => mockNotif },
}))

import {
  USER_SCOPED_QUERY_KEYS,
  clearAccountData,
  endSession,
} from '@/lib/end-session'

beforeEach(() => {
  jest.clearAllMocks()
  mockCalls.length = 0
  mockUser.deviceToken = 'tok-A'
  mockOrder.currentStep = OrderFlowStep.PAYMENT
  mockOrder.orderingData = null
  mockCleanup.mockResolvedValue(undefined)
  mockClient.clear()
})

const seed = (key: readonly unknown[]) => mockClient.setQueryData(key, 1)
const has = (key: readonly unknown[]) =>
  mockClient.getQueryData(key) !== undefined

it('xoá mọi cache gắn tài khoản, giữ thực đơn / banner', async () => {
  const gone = [
    [QUERYKEY.profile, 'balance', 'u1'],
    ['profile'],
    [QUERYKEY.loyaltyPoints, 'total', { slug: 'u1' }],
    [QUERYKEY.pointTransactions, 'recent', 'u1'],
    [QUERYKEY.cardOrder, { page: 1 }],
    [QUERYKEY.userGiftCards, {}],
    [QUERYKEY.giftCardDetail, 'u1', 'g1'],
    [QUERYKEY.vouchersForOrder, {}],
    ['notifications', 'list'],
    ['orders', 'history', {}],
    ['order', 'o1'],
    ['order-invoice', {}],
    // Voucher riêng tra bằng token tài khoản — không để lọt sang tài khoản sau
    [QUERYKEY.specificVoucher, 'private', { code: 'VIP' }],
  ]
  const kept = [['specific-menu', {}], [QUERYKEY.banners]]
  ;[...gone, ...kept].forEach(seed)
  await endSession({ awaitFcm: true })
  for (const k of gone) expect(has(k)).toBe(false)
  for (const k of kept) expect(has(k)).toBe(true)
  expect(USER_SCOPED_QUERY_KEYS.length).toBeGreaterThan(0)
})

it('giỏ: giữ món — gỡ chủ đơn + voucher, xoá nháp, bước về ORDERING', async () => {
  await endSession({ awaitFcm: true })
  expect(mockOrder.removeOrderingCustomer).toHaveBeenCalled()
  expect(mockOrder.removeOrderingVoucher).toHaveBeenCalled()
  expect(mockOrder.clearPaymentData).toHaveBeenCalled()
  expect(mockOrder.clearUpdatingData).toHaveBeenCalled()
  expect(mockOrder.setCurrentStep).toHaveBeenCalledWith(OrderFlowStep.ORDERING)
  expect(mockOrder.clearAllData).not.toHaveBeenCalled()
})

it('giỏ thường ⇒ giữ món (không dọn giỏ)', async () => {
  mockOrder.orderingData = {}
  await endSession({ awaitFcm: true })
  expect(mockOrder.clearOrderingData).not.toHaveBeenCalled()
})

// Giỏ gói gắn với gói của tài khoản — hook dọn giỏ gói cũ không chạy khi chưa
// đăng nhập, nên đăng xuất / hết phiên phải bỏ hẳn giỏ
it('giỏ gói ⇒ bỏ hẳn giỏ', async () => {
  mockOrder.orderingData = { servicePackageSlug: 'pk1' }
  await endSession({ awaitFcm: true })
  expect(mockOrder.clearOrderingData).toHaveBeenCalledTimes(1)
})

it('hết phiên (clearAccountData giữ userInfo) cũng bỏ giỏ gói', () => {
  mockOrder.orderingData = { servicePackageSlug: 'pk1' }
  clearAccountData({ keepUserInfo: true })
  expect(mockOrder.clearOrderingData).toHaveBeenCalledTimes(1)
  expect(mockUser.removeUserInfo).not.toHaveBeenCalled()
})

it('đang ở bước đặt món: không đổi bước', async () => {
  mockOrder.currentStep = OrderFlowStep.ORDERING
  await endSession({ awaitFcm: true })
  expect(mockOrder.setCurrentStep).not.toHaveBeenCalled()
})

it('đọc device token trước khi xoá mockUser; dọn http, thông báo, phiên', async () => {
  await endSession({ awaitFcm: true })
  expect(mockCleanup).toHaveBeenCalledWith('tok-A')
  expect(mockResetHttp).toHaveBeenCalled()
  expect(mockCalls).toEqual(
    expect.arrayContaining([
      'clearNotifications',
      'setLogout',
      'removeUserInfo',
    ]),
  )
})

it('awaitFcm:false trả về ngay dù gỡ FCM chưa xong', async () => {
  mockCleanup.mockReturnValue(new Promise(() => {}))
  await endSession({ awaitFcm: false })
  expect(mockCalls).toContain('removeUserInfo')
  // gỡ FCM chạy nền, vẫn nhận token đọc trước khi xoá user
  await Promise.resolve()
  await Promise.resolve()
  expect(mockCleanup).toHaveBeenCalledWith('tok-A')
})

it('awaitFcm:true chờ tối đa 3s', async () => {
  jest.useFakeTimers()
  mockCleanup.mockReturnValue(new Promise(() => {}))
  let done = false
  const p = endSession({ awaitFcm: true }).then(() => {
    done = true
  })
  await jest.advanceTimersByTimeAsync(2999)
  expect(done).toBe(false)
  await jest.advanceTimersByTimeAsync(1)
  await p
  expect(done).toBe(true)
  jest.useRealTimers()
})

// Trạng thái mã xác minh đang chờ được lưu trên máy — không xoá thì người
// đăng nhập sau thấy màn nhập mã của người trước
it('xoá trạng thái mã xác minh email / SĐT đang chờ', async () => {
  await endSession({ awaitFcm: true })
  expect(mockUser.setEmailVerificationStatus).toHaveBeenCalledWith(null)
  expect(mockUser.setPhoneNumberVerificationStatus).toHaveBeenCalledWith(null)
})
