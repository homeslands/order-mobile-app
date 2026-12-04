/**
 * Người nhận khi tặng thẻ qua số điện thoại — hàm thuần cho dòng danh sách và
 * sheet thêm / sửa (components/gift-card/recipient-*.tsx).
 */
import { cleanPersonName } from './card-order-display'

/** "0912345123" → "09•• ••• 123" — hiện đủ để nhận ra, không lộ cả số. */
export function maskPhone(phone: string): string {
  const p = phone.trim()
  if (p.length < 7) return p
  return `${p.slice(0, 2)}•• ••• ${p.slice(-3)}`
}

/** Chữ cái avatar: hai từ cuối (tên Việt) hoặc hai chữ đầu nếu một từ. */
export function nameInitials(name: string | null | undefined): string {
  const words = cleanPersonName(name).split(' ').filter(Boolean)
  if (words.length === 0) return '#'
  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join('').toUpperCase()
  }
  return words
    .slice(-2)
    .map((w) => Array.from(w)[0])
    .join('')
    .toUpperCase()
}

/** Bỏ khoảng trắng / chấm / gạch; +84 / 84 ở đầu → 0. */
export function normalizePhone(input: string): string {
  const digits = input.replace(/[\s.\-()]/g, '')
  if (digits.startsWith('+84')) return `0${digits.slice(3)}`
  if (digits.startsWith('84') && digits.length >= 11)
    return `0${digits.slice(2)}`
  return digits
}

/** Vị trí người nhận đã có cùng số điện thoại (bỏ qua dòng đang sửa), -1 nếu chưa có. */
export function findDuplicateRecipient(
  recipients: ReadonlyArray<{ phone: string }>,
  phone: string,
  exceptIndex?: number,
): number {
  const target = normalizePhone(phone)
  return recipients.findIndex(
    (r, i) => i !== exceptIndex && normalizePhone(r.phone) === target,
  )
}

export type RecipientLookupState = 'idle' | 'searching' | 'found' | 'notFound'

export function lookupState(p: {
  phoneValid: boolean
  isFetching: boolean
  found: boolean
}): RecipientLookupState {
  if (!p.phoneValid) return 'idle'
  if (p.isFetching) return 'searching'
  return p.found ? 'found' : 'notFound'
}
