/**
 * Số điện thoại lấy từ một liên hệ trong danh bạ: chuẩn hoá (+84 → 0, bỏ
 * khoảng / gạch), bỏ số không hợp lệ (không phải số di động VN), bỏ trùng.
 */
import { normalizePhone } from '@/utils/recipient-display'

const PHONE_REGEX = /^0[0-9]{9,10}$/

export function phonesFromContact(
  contact: { phoneNumbers?: { number?: string }[] } | null,
): string[] {
  const out: string[] = []
  for (const p of contact?.phoneNumbers ?? []) {
    const phone = normalizePhone(p.number ?? '')
    if (PHONE_REGEX.test(phone) && !out.includes(phone)) out.push(phone)
  }
  return out
}
