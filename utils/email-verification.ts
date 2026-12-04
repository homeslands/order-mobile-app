/**
 * Quyết định ở luồng xác minh email.
 *
 * BE (`auth.service`): mỗi tài khoản chỉ có một mã còn hiệu lực (10 phút);
 * gửi mã mới khi mã cũ còn hạn → lỗi 119017; "gửi lại" luôn gửi tới email của
 * mã cũ (`existingToken.email`) và response chỉ có `expiresAt` — không cho biết
 * email nào. Vì vậy app tự nhớ email đã gửi mã.
 */
export interface EmailVerificationStatus {
  expiresAt: string
  /** Email đã gửi mã tới (app tự nhớ — BE không trả). */
  email?: string
  slug?: string
}

const norm = (email: string) => email.trim().toLowerCase()

const isLive = (s: EmailVerificationStatus, now: number) =>
  new Date(s.expiresAt).getTime() > now

/** Đang có mã còn hiệu lực gửi tới đúng email này. */
export function isPendingFor(
  status: EmailVerificationStatus | null | undefined,
  email: string,
  now: number,
): boolean {
  return (
    !!status?.email && isLive(status, now) && norm(status.email) === norm(email)
  )
}

/** BE báo đã có mã (119017): dùng mã đang chờ nếu biết email, không thì gửi lại. */
export function onTokenExists(
  status: EmailVerificationStatus | null | undefined,
  now: number,
): { kind: 'use-pending'; email: string } | { kind: 'resend-previous' } {
  if (status?.email && isLive(status, now)) {
    return { kind: 'use-pending', email: status.email }
  }
  return { kind: 'resend-previous' }
}
