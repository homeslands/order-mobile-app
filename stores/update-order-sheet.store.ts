import { create } from 'zustand'

/**
 * Sheet tuỳ chọn đơn ở màn sửa đơn đang mở — như useCartSheetStore. Khối tuỳ
 * chọn trong danh sách mở, thanh dưới giữ và hiển thị các sheet. Một sheet
 * một lúc.
 */
export type UpdateOrderSheet = 'orderType' | 'table' | 'voucher' | 'delivery'

type UpdateOrderSheetStore = {
  sheet: UpdateOrderSheet | null
  open: (sheet: UpdateOrderSheet) => void
  /** Chỉ đóng khi đang mở đúng sheet đó — sheet cũ báo đóng xong (onDismiss)
   *  sau khi sheet mới đã mở thì không đóng nhầm sheet mới. */
  close: (sheet: UpdateOrderSheet) => void
}

export const useUpdateOrderSheetStore = create<UpdateOrderSheetStore>(
  (set) => ({
    sheet: null,
    open: (sheet) => set({ sheet }),
    close: (sheet) => set((s) => (s.sheet === sheet ? { sheet: null } : s)),
  }),
)
