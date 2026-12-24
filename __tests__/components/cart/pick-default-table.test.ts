// Giỏ tại bàn: tự chọn bàn trống có số nhỏ nhất (tên sắp theo số: 2 trước 10).
import { pickSmallestAvailableTable } from '@/components/cart/pick-default-table'
import { TableStatus } from '@/constants/table.constant'
import type { ITable } from '@/types'

const table = (name: string, status = TableStatus.AVAILABLE) =>
  ({ slug: `t-${name}`, name, location: '', status }) as ITable

it('chọn bàn trống có số nhỏ nhất, sắp theo số chứ không theo chữ', () => {
  const picked = pickSmallestAvailableTable([
    table('Bàn 10'),
    table('Bàn 2'),
    table('Bàn 1', TableStatus.RESERVED),
    table('Bàn 3'),
  ])
  expect(picked?.name).toBe('Bàn 2')
})

it('không còn bàn trống thì không chọn', () => {
  expect(
    pickSmallestAvailableTable([table('1', TableStatus.RESERVED)]),
  ).toBeUndefined()
  expect(pickSmallestAvailableTable([])).toBeUndefined()
})
