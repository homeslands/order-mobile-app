// Giỏ gói mang slug gói trong orderingData; đổi sang giỏ thường hay xoá giỏ
// đều phải gỡ slug, không thì đơn thường bị gửi như đơn gói.
import { useOrderFlowStore } from '@/stores/order-flow.store'
import { OrderTypeEnum, type IOrderItem, type IProductVariant } from '@/types'

const item = (slug: string, quantity = 1): IOrderItem =>
  ({
    id: slug,
    slug,
    name: slug,
    quantity,
    size: 'S',
    variant: { slug: `${slug}-s`, price: 30000 } as IProductVariant,
    originalPrice: 30000,
  }) as IOrderItem

beforeEach(() => {
  useOrderFlowStore.getState().clearOrderingData()
})

it('OP1 startCartKind(package) xoá món, đặt slug, về tại bàn', () => {
  const s = useOrderFlowStore.getState()
  s.addOrderingItem(item('a', 2))
  s.setOrderingType(OrderTypeEnum.DELIVERY)

  useOrderFlowStore.getState().startCartKind('package', 'pkg-1')

  const d = useOrderFlowStore.getState().orderingData
  expect(d?.orderItems).toEqual([])
  expect(d?.servicePackageSlug).toBe('pkg-1')
  expect(d?.type).toBe(OrderTypeEnum.AT_TABLE)
  expect(useOrderFlowStore.getState().orderItemTotalQuantity).toBe(0)
  expect(useOrderFlowStore.getState().orderItemsById).toEqual({})
})

it('OP2 startCartKind(regular) gỡ slug', () => {
  useOrderFlowStore.getState().startCartKind('package', 'pkg-1')
  useOrderFlowStore.getState().startCartKind('regular')
  expect(
    useOrderFlowStore.getState().orderingData?.servicePackageSlug,
  ).toBeUndefined()
})

it('OP3 clearOrderingData() không còn slug', () => {
  useOrderFlowStore.getState().startCartKind('package', 'pkg-1')
  useOrderFlowStore.getState().addOrderingItem(item('a'))
  useOrderFlowStore.getState().clearOrderingData()
  expect(
    useOrderFlowStore.getState().orderingData?.servicePackageSlug,
  ).toBeUndefined()
})
