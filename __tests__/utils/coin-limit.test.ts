// Giới hạn mua xu theo chính sách MAX_BALANCE của BE (GET /coin-policy) —
// thay trần 5.000.000đ viết cứng (spec 5.3, quyết định 2a).
import {
  maxBalanceFromPolicies,
  maxSelfQuantity,
  QTY_HARD_CAP,
} from '@/utils/coin-limit'

const policy = (over: object = {}) =>
  ({
    slug: 'p1',
    key: 'MAX_BALANCE',
    name: 'Số dư tối đa',
    description: '',
    value: '5000000',
    isActive: true,
    ...over,
  }) as never

it('MAX_BALANCE đang bật → con số', () => {
  expect(maxBalanceFromPolicies([policy()])).toBe(5000000)
})

it('tắt / giá trị hỏng / không có → không giới hạn (null)', () => {
  expect(maxBalanceFromPolicies([policy({ isActive: false })])).toBeNull()
  expect(maxBalanceFromPolicies([policy({ value: 'abc' })])).toBeNull()
  expect(maxBalanceFromPolicies([policy({ value: '0' })])).toBeNull()
  expect(maxBalanceFromPolicies([policy({ key: 'KHAC' })])).toBeNull()
  expect(maxBalanceFromPolicies([])).toBeNull()
  expect(maxBalanceFromPolicies(undefined)).toBeNull()
})

it('số thẻ tối đa khi nạp cho mình: số dư + xu mua ≤ trần', () => {
  expect(maxSelfQuantity(500000, 4200000, 5000000)).toBe(1)
  expect(maxSelfQuantity(500000, 4800000, 5000000)).toBe(0)
  expect(maxSelfQuantity(500000, 5200000, 5000000)).toBe(0)
  expect(maxSelfQuantity(10000, 0, 5000000)).toBe(QTY_HARD_CAP)
})

it('không có trần / chưa biết số dư → chỉ chặn ở trần chống gõ nhầm', () => {
  expect(QTY_HARD_CAP).toBe(99)
  expect(maxSelfQuantity(200000, undefined, 5000000)).toBe(99)
  expect(maxSelfQuantity(100000, 0, null)).toBe(99)
})
