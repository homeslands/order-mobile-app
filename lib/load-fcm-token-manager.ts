/**
 * Nạp trễ `fcm-token-manager` (kéo theo firebase messaging) — chỉ khi cần.
 * Tách thành module riêng để test mock được: jest ở repo này không chạy
 * `import()` động (thiếu --experimental-vm-modules).
 */
export const loadFcmTokenManager = () => import('@/lib/fcm-token-manager')
