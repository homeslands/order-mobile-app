import { PaymentMethod } from '@/constants'
import i18n from '@/i18n'
import { getPaymentMethodLabel } from '@/utils/enum-labels'

describe('getPaymentMethodLabel', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('vi')
  })

  it('SERVICE_PACKAGE ⇒ "Trả bằng gói"', () => {
    expect(getPaymentMethodLabel(PaymentMethod.SERVICE_PACKAGE)).toBe(
      'Trả bằng gói',
    )
  })
})
