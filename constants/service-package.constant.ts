/** Trạng thái gói của khách — BE tự tính, app hiển thị nguyên. */
export enum ServicePackageStatus {
  /** Chưa tới endAt và còn ly. */
  ACTIVE = 'active',
  /** Đã tới endAt — số ly còn lại mất. */
  EXPIRED = 'expired',
  /** Hết ly. */
  USED_UP = 'used-up',
}
