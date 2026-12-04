export enum PointTransactionObjectType {
  ORDER = 'order',
  GIFT_CARD = 'gift-card',
  CARD_ORDER = 'card-order',
  // Xu tặng từ chiến dịch (vd. thành viên mới) — BE PointTransactionObjectTypeEnum
  CAMPAIGN = 'campaign',
}

export enum PointTransactionType {
  IN = 'in',
  OUT = 'out',
  ALL = 'all',
}
