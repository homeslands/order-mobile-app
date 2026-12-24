/**
 * Giỏ tại bàn chưa có bàn: tự ghi bàn trống nhỏ nhất của chi nhánh vào đơn.
 * Khách vẫn đổi được qua sheet chọn bàn. Đã có bàn (khách chọn, quét QR bàn)
 * thì không tải và không ghi đè; hết bàn trống thì để khách tự chọn như cũ.
 */
import { useEffect } from 'react'

import { pickSmallestAvailableTable } from '@/components/cart/pick-default-table'
import { useTables } from '@/hooks/use-table'
import { useOrderFlowStore } from '@/stores'
import { OrderTypeEnum } from '@/types'

export function useAutoPickTable({
  orderType,
  tableName,
  branchSlug,
}: {
  orderType?: string
  tableName?: string
  branchSlug?: string
}) {
  const needsTable = orderType === OrderTypeEnum.AT_TABLE && !tableName
  const { data } = useTables(needsTable ? branchSlug : undefined)
  const tables = data?.result

  useEffect(() => {
    if (!needsTable || !tables) return
    const table = pickSmallestAvailableTable(tables)
    if (table) useOrderFlowStore.getState().setOrderingTable(table)
  }, [needsTable, tables])
}
