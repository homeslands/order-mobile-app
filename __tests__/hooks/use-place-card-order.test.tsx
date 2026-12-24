// Đặt đơn thẻ (spec 5.4): tạo đơn → tạo luôn mã QR → mở màn thanh toán. Tạo
// QR lỗi vẫn mở màn thanh toán (ở đó có nút tạo lại). Không đặt trùng khi
// bấm hai lần, kể cả lúc đang chuyển sang màn thanh toán.
import { act, renderHook } from '@testing-library/react-native'

import { usePlaceCardOrder } from '@/hooks/use-place-card-order'

const mockCreate = jest.fn()
const mockInitiate = jest.fn()
jest.mock('@/hooks/use-card-order', () => ({
  useCreateCardOrder: () => ({ mutateAsync: mockCreate }),
  useInitiateCardOrderPayment: () => ({ mutateAsync: mockInitiate }),
}))
// Giữ callback focus để giả lập khách quay lại màn mua
let mockFocus: () => void = () => {}
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void) => {
    mockFocus = cb
  },
}))
const mockPush = jest.fn()
jest.mock('@/lib/navigation', () => ({
  navigateNative: { push: (...a: unknown[]) => mockPush(...a) },
}))
const mockToastMsg = jest.fn()
const mockToastCode = jest.fn()
jest.mock('@/utils/toast', () => ({
  showErrorToastMessage: (...a: unknown[]) => mockToastMsg(...a),
  showErrorToast: (...a: unknown[]) => mockToastCode(...a),
}))
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

const REQ = {
  customerSlug: 'u1',
  cardSlug: 'c1',
  cardOrderType: 'SELF',
  quantity: 1,
  totalAmount: 200000,
  cardVersion: 1,
  receipients: [],
}
const apiError = (code: number) =>
  Object.assign(new Error('x'), { response: { data: { statusCode: code } } })

const setup = () => {
  const onTypeLocked = jest.fn()
  const onExceedMax = jest.fn()
  const { result } = renderHook(() =>
    usePlaceCardOrder({ onTypeLocked, onExceedMax }),
  )
  return { result, onTypeLocked, onExceedMax }
}

beforeEach(() => jest.clearAllMocks())

it('tạo đơn + tạo QR → mở màn thanh toán của đơn', async () => {
  mockCreate.mockResolvedValue({ result: { slug: 'co1' } })
  mockInitiate.mockResolvedValue({})
  const { result } = setup()
  await act(() => result.current.place(REQ))
  expect(mockInitiate).toHaveBeenCalledWith({
    cardorderSlug: 'co1',
    paymentMethod: 'bank-transfer',
  })
  expect(mockPush).toHaveBeenCalledWith('/gift-card/checkout/co1?from=buy')
})

it('tạo QR lỗi vẫn mở màn thanh toán', async () => {
  mockCreate.mockResolvedValue({ result: { slug: 'co2' } })
  mockInitiate.mockRejectedValue(new Error('qr'))
  const { result } = setup()
  await act(() => result.current.place(REQ))
  expect(mockPush).toHaveBeenCalledWith('/gift-card/checkout/co2?from=buy')
})

it('loại đơn bị khoá (158806): báo, gọi onTypeLocked, không mở màn', async () => {
  mockCreate.mockRejectedValue(apiError(158806))
  const { result, onTypeLocked } = setup()
  await act(() => result.current.place(REQ))
  expect(mockToastMsg).toHaveBeenCalledWith('checkout.error.typeLocked')
  expect(onTypeLocked).toHaveBeenCalled()
  expect(mockPush).not.toHaveBeenCalled()
})

it('vượt số dư tối đa (159707): để màn báo tại chỗ, không toast', async () => {
  mockCreate.mockRejectedValue(apiError(159707))
  const { result, onExceedMax } = setup()
  await act(() => result.current.place(REQ))
  expect(onExceedMax).toHaveBeenCalled()
  expect(mockToastCode).not.toHaveBeenCalled()
  expect(mockToastMsg).not.toHaveBeenCalled()
})

it('mã lỗi khác → toast theo mã; không mã → lỗi chung', async () => {
  mockCreate.mockRejectedValueOnce(apiError(1234))
  const { result } = setup()
  await act(() => result.current.place(REQ))
  expect(mockToastCode).toHaveBeenCalledWith(1234)
  mockCreate.mockRejectedValueOnce(new Error('net'))
  await act(() => result.current.place(REQ))
  expect(mockToastMsg).toHaveBeenCalledWith('checkout.error.orderFailed')
})

it('bấm hai lần khi đang đặt → chỉ một đơn', async () => {
  let resolve: (v: unknown) => void = () => {}
  mockCreate.mockReturnValue(new Promise((r) => (resolve = r)))
  mockInitiate.mockResolvedValue({})
  const { result } = setup()
  let first: Promise<void> = Promise.resolve()
  act(() => {
    first = result.current.place(REQ)
    void result.current.place(REQ)
  })
  await act(async () => {
    resolve({ result: { slug: 'co3' } })
    await first
  })
  expect(mockCreate).toHaveBeenCalledTimes(1)
})

it('đặt xong, đang chuyển màn: bấm nữa không ra đơn thứ hai; quay lại mới đặt tiếp được', async () => {
  mockCreate.mockResolvedValue({ result: { slug: 'co4' } })
  mockInitiate.mockResolvedValue({})
  const { result } = setup()
  await act(() => result.current.place(REQ))
  expect(result.current.isPending).toBe(true)
  await act(() => result.current.place(REQ))
  expect(mockCreate).toHaveBeenCalledTimes(1)

  act(() => mockFocus())
  expect(result.current.isPending).toBe(false)
  await act(() => result.current.place(REQ))
  expect(mockCreate).toHaveBeenCalledTimes(2)
})

it('rời màn rồi quay lại khi đơn chưa tạo xong → vẫn khoá', async () => {
  let resolve: (v: unknown) => void = () => {}
  mockCreate.mockReturnValue(new Promise((r) => (resolve = r)))
  mockInitiate.mockResolvedValue({})
  const { result } = setup()
  let first: Promise<void> = Promise.resolve()
  act(() => {
    first = result.current.place(REQ)
  })
  act(() => mockFocus())
  expect(result.current.isPending).toBe(true)
  act(() => void result.current.place(REQ))
  await act(async () => {
    resolve({ result: { slug: 'co5' } })
    await first
  })
  expect(mockCreate).toHaveBeenCalledTimes(1)
})

it('đặt lỗi → mở khoá ngay để thử lại', async () => {
  mockCreate.mockRejectedValue(new Error('net'))
  const { result } = setup()
  await act(() => result.current.place(REQ))
  expect(result.current.isPending).toBe(false)
  await act(() => result.current.place(REQ))
  expect(mockCreate).toHaveBeenCalledTimes(2)
})
