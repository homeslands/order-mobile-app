/**
 * Bàn mặc định cho đơn tại bàn: bàn trống có số nhỏ nhất. Tên sắp theo số
 * ("Bàn 2" trước "Bàn 10"). Không còn bàn trống thì undefined.
 */
import { TableStatus } from '@/constants/table.constant'
import type { ITable } from '@/types'

export function pickSmallestAvailableTable(
  tables: ITable[],
): ITable | undefined {
  return tables
    .filter((table) => table.status === TableStatus.AVAILABLE)
    .sort((a, b) =>
      a.name.localeCompare(b.name, 'vi', {
        numeric: true,
        sensitivity: 'base',
      }),
    )[0]
}
