/**
 * Order-level note input — displayed at end of cart list.
 * Memo'd + debounced to avoid re-renders on every keystroke.
 * Giao diện ở OrderNoteCard — dùng chung với màn sửa đơn.
 */
import { cartActions } from '@/stores/cart.store'
import { useOrderFlowStore } from '@/stores'
import { memo, useCallback, useEffect, useRef, useState } from 'react'

import { OrderNoteCard } from './order-note-card'

const DEBOUNCE_MS = 400

export const CartOrderNote = memo(function CartOrderNote({
  isDark,
  primaryColor,
}: {
  isDark: boolean
  primaryColor: string
}) {
  const initialNote = useOrderFlowStore(
    (s) => s.orderingData?.description ?? '',
  )
  const [localNote, setLocalNote] = useState(initialNote)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleChange = useCallback((text: string) => {
    setLocalNote(text)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      cartActions.setDescription(text)
      debounceRef.current = null
    }, DEBOUNCE_MS)
  }, [])

  // Rời giỏ khi còn lượt ghi đang chờ: ghi luôn (trước chỉ huỷ hẹn giờ —
  // gõ xong rời màn trong 400ms là mất ghi chú).
  const latestNoteRef = useRef(initialNote)
  useEffect(() => {
    latestNoteRef.current = localNote
  }, [localNote])
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
        debounceRef.current = null
        cartActions.setDescription(latestNoteRef.current)
      }
    }
  }, [])

  return (
    <OrderNoteCard
      value={localNote}
      onChangeText={handleChange}
      isDark={isDark}
      primaryColor={primaryColor}
    />
  )
})
