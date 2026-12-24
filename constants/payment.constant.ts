export enum PaymentMethod {
  BANK_TRANSFER = 'bank-transfer',
  CASH = 'cash',
  POINT = 'point',
  CREDIT_CARD = 'credit-card',
  SERVICE_PACKAGE = 'service-package',
}

export enum CardOrderPaymentMethod {
  BANK_TRANSFER = 'bank-transfer',
  CASH = 'cash',
}

export enum paymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}
