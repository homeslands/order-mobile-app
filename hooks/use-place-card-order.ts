/**
 * Đặt đơn thẻ (spec 5.4): tạo đơn → tạo luôn mã QR chuyển khoản → mở màn
 * thanh toán có sẵn QR. Tạo QR lỗi vẫn mở màn thanh toán — ở đó có nút tạo
 * lại. Chặn đặt trùng khi khách bấm liên tiếp.
 *
 * Lỗi tạo đơn: 158806 (loại đơn bị khoá) → báo + `onTypeLocked` (màn tải lại
 * cờ); 159707 (vượt số dư tối đa) → `onExceedMax` để màn báo tại chỗ; mã
 * khác → toast theo mã; không có mã → lỗi chung.
 */
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CardOrderPaymentMethod } from '@/constants/payment.constant'
import {
  useCreateCardOrder,
  useInitiateCardOrderPayment,
} from '@/hooks/use-card-order'
import { navigateNative } from '@/lib/navigation'
import type { ICardOrderRequest } from '@/types'
import { showErrorToast, showErrorToastMessage } from '@/utils/toast'

const TYPE_LOCKED = 158806
const EXCEED_MAX_BALANCE = 159707

type ApiError = Error & {
  response?: { data?: { statusCode?: number; code?: number } }
}

function errorCode(error: unknown): number | undefined {
  const data = (error as ApiError)?.response?.data
  return data?.statusCode ?? data?.code
}

export function usePlaceCardOrder({
  onTypeLocked,
  onExceedMax,
}: {
  onTypeLocked: () => void
  onExceedMax: () => void
}) {
  const { t } = useTranslation('giftCard')
  const { mutateAsync: createOrder } = useCreateCardOrder()
  const { mutateAsync: initiatePayment } = useInitiateCardOrderPayment()
  // Ref chặn ngay trong cùng khung hình — state cập nhật trễ một lượt render
  const busy = useRef(false)
  const [isPending, setPending] = useState(false)

  const place = useCallback(
    async (req: ICardOrderRequest) => {
      if (busy.current) return
      busy.current = true
      setPending(true)
      try {
        const res = await createOrder(req)
        const slug = res.result?.slug
        if (!slug) {
          showErrorToastMessage(t('checkout.error.orderFailed'))
          return
        }
        try {
          await initiatePayment({
            cardorderSlug: slug,
            paymentMethod: CardOrderPaymentMethod.BANK_TRANSFER,
          })
        } catch {
          // Màn thanh toán tự hiện nút tạo lại QR khi đơn chưa có QR
        }
        navigateNative.push(
          `/gift-card/checkout/${slug}` as Parameters<
            typeof navigateNative.push
          >[0],
        )
      } catch (error) {
        const code = errorCode(error)
        if (code === TYPE_LOCKED) {
          showErrorToastMessage(t('checkout.error.typeLocked'))
          onTypeLocked()
        } else if (code === EXCEED_MAX_BALANCE) {
          onExceedMax()
        } else if (code) {
          showErrorToast(code)
        } else {
          showErrorToastMessage(t('checkout.error.orderFailed'))
        }
      } finally {
        busy.current = false
        setPending(false)
      }
    },
    [createOrder, initiatePayment, onTypeLocked, onExceedMax, t],
  )

  return { place, isPending }
}
