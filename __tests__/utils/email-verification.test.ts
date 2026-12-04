// Quyết định gửi mã xác minh email (sửa lỗi logic luồng xác minh email):
// - Còn mã hiệu lực cho đúng email đang nhập → vào bước nhập mã, không gửi.
// - BE báo "đã có mã" (119017) — BE "gửi lại" luôn gửi tới email của mã cũ,
//   KHÔNG phải email vừa nhập: nếu app nhớ email cũ thì báo rõ và dùng mã đó;
//   không nhớ thì mới gửi lại và nói thật là gửi tới email lần trước.
import { isPendingFor, onTokenExists } from '@/utils/email-verification'

const now = Date.parse('2026-12-03T10:00:00Z')
const live = { expiresAt: '2026-12-03T10:05:00Z', email: 'a@gmail.com' }
const dead = { expiresAt: '2026-12-03T09:59:00Z', email: 'a@gmail.com' }

it('mã còn hiệu lực cho đúng email (không phân biệt hoa thường / khoảng trắng)', () => {
  expect(isPendingFor(live, ' A@Gmail.com ', now)).toBe(true)
  expect(isPendingFor(live, 'b@gmail.com', now)).toBe(false)
  expect(isPendingFor(dead, 'a@gmail.com', now)).toBe(false)
  expect(isPendingFor(null, 'a@gmail.com', now)).toBe(false)
  expect(isPendingFor({ expiresAt: live.expiresAt }, 'a@gmail.com', now)).toBe(
    false,
  )
})

it('đã có mã: nhớ email cũ còn hiệu lực → dùng mã đó, không gửi lại', () => {
  expect(onTokenExists(live, now)).toEqual({
    kind: 'use-pending',
    email: 'a@gmail.com',
  })
})

it('đã có mã: không nhớ email (hoặc đã hết hạn) → gửi lại tới email lần trước', () => {
  expect(onTokenExists(null, now)).toEqual({ kind: 'resend-previous' })
  expect(onTokenExists(dead, now)).toEqual({ kind: 'resend-previous' })
  expect(onTokenExists({ expiresAt: live.expiresAt }, now)).toEqual({
    kind: 'resend-previous',
  })
})
