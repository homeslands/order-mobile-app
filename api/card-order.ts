import { CardOrderPaymentMethod } from '@/constants'
import {
  IApiResponse,
  ICardOrderGetRequest,
  ICardOrderRequest,
  ICardOrderResponse,
  IPaginationResponse,
} from '@/types'
import { http } from '@/utils'

export async function createCardOrder(
  data: ICardOrderRequest,
): Promise<IApiResponse<ICardOrderResponse>> {
  const response = await http.post<IApiResponse<ICardOrderResponse>>(
    '/card-order',
    data,
  )
  return response.data
}

export async function getCardOrders(
  params?: ICardOrderGetRequest,
): Promise<IApiResponse<IPaginationResponse<ICardOrderResponse>>> {
  // BE nhận `size` (BaseQueryDto); `limit` bị whitelist xoá → BE dùng mặc định 10
  const { sort = 'createdAt,desc', ...rest } = params ?? {}
  const queryParams = { sort, ...rest }
  const response = await http.get<
    IApiResponse<IPaginationResponse<ICardOrderResponse>>
  >('/card-order', { params: queryParams })
  return response.data
}

export async function getCardOrderBySlug(
  slug: string,
): Promise<IApiResponse<ICardOrderResponse>> {
  const response = await http.get<IApiResponse<ICardOrderResponse>>(
    `/card-order/${slug}`,
  )
  return response.data
}

export async function cancelCardOrder(
  slug: string,
): Promise<IApiResponse<void>> {
  const response = await http.post<IApiResponse<void>>(
    `/card-order/${slug}/cancel`,
  )
  return response.data
}

export interface IInitiateCardOrderPaymentRequest {
  cardorderSlug: string
  paymentMethod: CardOrderPaymentMethod
  cashierSlug?: string
}

export async function initiateCardOrderPayment(
  data: IInitiateCardOrderPaymentRequest,
): Promise<IApiResponse<ICardOrderResponse>> {
  const { cardorderSlug, ...body } = data
  const response = await http.post<IApiResponse<ICardOrderResponse>>(
    '/card-order/payment/initiate',
    { cardorderSlug, ...body },
  )
  return response.data
}
