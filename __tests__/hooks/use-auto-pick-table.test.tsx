// Giỏ tại bàn chưa có bàn: tự ghi bàn trống nhỏ nhất vào đơn. Đã có bàn (khách
// tự chọn, quét QR bàn) hoặc không phải tại bàn thì không đụng tới.
import { renderHook, waitFor } from '@testing-library/react-native'

import { TableStatus } from '@/constants/table.constant'
import { useAutoPickTable } from '@/hooks/use-auto-pick-table'
import type { ITable } from '@/types'

const mockSetOrderingTable = jest.fn()
let mockTables: ITable[] | undefined
const mockUseTables = jest.fn((branch?: string) => ({
  data: branch && mockTables ? { result: mockTables } : undefined,
}))

jest.mock('@/hooks/use-table', () => ({
  useTables: (branch?: string) => mockUseTables(branch),
}))
jest.mock('@/stores', () => ({
  useOrderFlowStore: {
    getState: () => ({ setOrderingTable: mockSetOrderingTable }),
  },
}))

const table = (name: string, status = TableStatus.AVAILABLE) =>
  ({ slug: `t-${name}`, name, location: '', status }) as ITable

beforeEach(() => {
  jest.clearAllMocks()
  mockTables = [
    table('Bàn 3'),
    table('Bàn 1', TableStatus.RESERVED),
    table('Bàn 2'),
  ]
})

it('tại bàn, chưa có bàn: ghi bàn trống nhỏ nhất', async () => {
  renderHook(() =>
    useAutoPickTable({
      orderType: 'at-table',
      tableName: '',
      branchSlug: 'b1',
    }),
  )
  await waitFor(() => expect(mockSetOrderingTable).toHaveBeenCalledTimes(1))
  expect(mockSetOrderingTable.mock.calls[0][0].name).toBe('Bàn 2')
  expect(mockUseTables).toHaveBeenLastCalledWith('b1')
})

it('đã có bàn: không tải bàn, không ghi đè', () => {
  renderHook(() =>
    useAutoPickTable({
      orderType: 'at-table',
      tableName: 'Bàn 9',
      branchSlug: 'b1',
    }),
  )
  expect(mockUseTables).toHaveBeenLastCalledWith(undefined)
  expect(mockSetOrderingTable).not.toHaveBeenCalled()
})

it('mang đi / giao hàng: không làm gì', () => {
  renderHook(() =>
    useAutoPickTable({
      orderType: 'take-out',
      tableName: '',
      branchSlug: 'b1',
    }),
  )
  expect(mockUseTables).toHaveBeenLastCalledWith(undefined)
  expect(mockSetOrderingTable).not.toHaveBeenCalled()
})

it('hết bàn trống: để trống, khách tự chọn như cũ', () => {
  mockTables = [table('Bàn 1', TableStatus.RESERVED)]
  renderHook(() =>
    useAutoPickTable({
      orderType: 'at-table',
      tableName: '',
      branchSlug: 'b1',
    }),
  )
  expect(mockSetOrderingTable).not.toHaveBeenCalled()
})
