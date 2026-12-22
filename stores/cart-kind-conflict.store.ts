import { create } from 'zustand'

import { useOrderFlowStore } from './order-flow.store'
import type { CartKind } from './order-flow.types'

export interface ICartKindConflict {
  /** Loại món khách đang thêm (khác loại giỏ hiện tại). */
  kind: CartKind
  /** Giỏ gói: số ly; giỏ thường: số món (dòng) — sẽ bị xoá nếu khách đồng ý. */
  itemCount: number
  packageSlug?: string
  /** Thêm món, chạy sau khi giỏ đã đổi loại. */
  run: () => void
}

interface ICartKindConflictStore {
  pending: ICartKindConflict | null
  request: (conflict: ICartKindConflict) => void
  /** Xoá giỏ, đổi loại giỏ rồi thêm món đang chờ. */
  confirm: () => void
  /** Giữ giỏ, bỏ món đang chờ. */
  cancel: () => void
}

/** Hỏi trước khi xoá giỏ vì khách thêm món khác loại. Không persist. */
export const useCartKindConflictStore = create<ICartKindConflictStore>(
  (set, get) => ({
    pending: null,
    request: (conflict) => set({ pending: conflict }),
    confirm: () => {
      const { pending } = get()
      if (!pending) return
      set({ pending: null })
      useOrderFlowStore
        .getState()
        .startCartKind(pending.kind, pending.packageSlug)
      pending.run()
    },
    cancel: () => set({ pending: null }),
  }),
)
