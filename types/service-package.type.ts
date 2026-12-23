/**
 * Gói (service package) khách mua tại quầy: trả trước, được dùng `quantity`
 * ly ở giá `unitPrice` trong `durationDays` ngày, tối đa `dailyLimit` ly/ngày.
 * BE: GET /service-package/me (CustomerServicePackageResponseDto).
 */
import type { ServicePackageStatus } from '@/constants/service-package.constant'

import type { IPayment } from './dish.type'

/** Món / size trong gói. Swagger chỉ chắc `slug` — tên, ảnh, size có thể thiếu. */
export interface IServicePackageProduct {
  slug: string
  name?: string
  image?: string
}

export interface IServicePackageVariant {
  slug: string
  size?: { slug?: string; name?: string }
}

export interface IServicePackageItem {
  slug: string
  product?: IServicePackageProduct
  variant?: IServicePackageVariant
}

export interface ICustomerServicePackage {
  slug: string
  name: string
  price: number
  /** Giá mỗi ly khi dùng gói. */
  unitPrice: number
  /** Tổng số ly. */
  quantity: number
  packageFee: number
  durationDays: number
  dailyLimit: number
  /** 00:00 ngày mua. */
  startAt: string
  /** Hết hạn từ thời điểm này (00:00 ngày sau ngày dùng cuối). */
  endAt: string
  remainingQuantity: number
  usedQuantity: number
  status: ServicePackageStatus
  usedToday: number
  /** Số ly còn dùng được hôm nay — 0 khi gói không còn active. */
  remainingToday: number
  items: IServicePackageItem[]
}

/** Một ly đã dùng (ServicePackageUsageResponseDto). */
export interface IServicePackageUsage {
  slug: string
  /** x trong "ly x/N". */
  usageNumber: number
  /** Giá theo gói ghi trên đơn. */
  unitPrice: number
  /** Giá niêm yết của ly. */
  originalAmount: number
  usedAt: string
  staffName?: string
  orderSlug?: string
  orderReferenceNumber?: number
  product?: IServicePackageProduct
  variant?: IServicePackageVariant
  branch?: { slug: string; name?: string; address?: string }
}

export interface IServicePackagePageQuery {
  page: number
  size: number
}

export interface IServicePackageUsageQuery extends IServicePackagePageQuery {
  slug: string
}

/** Trạng thái đơn mua gói (BE ServicePackageOrder). */
export enum ServicePackageOrderStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  FAIL = 'fail',
}

/** Cách trả khi mua gói: `point` là xu, `bank-transfer` là QR chuyển khoản. */
export type ServicePackageBuyMethod = 'point' | 'bank-transfer'

/** Gói mẫu đang bán (ServicePackageResponseDto). */
export interface IServicePackageTemplate {
  slug: string
  name: string
  description?: string | null
  image?: string | null
  price: number
  unitPrice: number
  quantity: number
  packageFee: number
  durationDays: number
  dailyLimit: number
  isActive: boolean
  items: IServicePackageItem[]
}

/** Đơn mua gói (ServicePackageOrderResponseDto). */
export interface IServicePackageOrder {
  slug: string
  code: string
  status: ServicePackageOrderStatus
  paymentMethod?: string | null
  paidAt?: string | null
  payment?: IPayment | null
  servicePackageName: string
  price: number
  unitPrice: number
  quantity: number
  durationDays: number
  dailyLimit: number
  customerServicePackage?: ICustomerServicePackage | null
  createdAt: string
}
