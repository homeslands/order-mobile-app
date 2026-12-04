// Người nhận gần đây (spec 5.3): từ người nhận của các đơn tặng đã trả, mới
// trước, bỏ trùng theo số, bỏ người đã có trong danh sách, tối đa 5.
import { pickRecentRecipients } from '@/utils/recent-recipients'

const r = (slug: string, phone: string, name = `Tên ${slug}`) => ({
  recipientSlug: slug,
  phone,
  name,
})
const order = (
  type: string,
  status: string,
  receipients: ReturnType<typeof r>[],
) => ({ type, status, paymentStatus: '', receipients }) as never

it('chỉ đơn tặng đã trả, giữ thứ tự mới trước', () => {
  const out = pickRecentRecipients(
    [
      order('GIFT', 'completed', [r('a', '0911111111')]),
      order('SELF', 'completed', [r('x', '0999999999')]),
      order('GIFT', 'cancelled', [r('y', '0988888888')]),
      order('GIFT', 'completed', [r('b', '0922222222'), r('c', '0933333333')]),
    ],
    [],
  )
  expect(out.map((p) => p.recipientSlug)).toEqual(['a', 'b', 'c'])
})

it('bỏ trùng theo số (+84 / 0), bỏ người đã có trong danh sách', () => {
  const out = pickRecentRecipients(
    [
      order('GIFT', 'completed', [r('a', '+84911111111')]),
      order('GIFT', 'completed', [r('a2', '0911111111'), r('b', '0922222222')]),
    ],
    ['0922222222'],
  )
  expect(out).toEqual([
    { recipientSlug: 'a', phone: '0911111111', name: 'Tên a' },
  ])
})

it('tối đa 5, bỏ người thiếu slug / số, tên sạch', () => {
  const many = Array.from({ length: 7 }, (_, i) => r(`s${i}`, `09000000${i}0`))
  const out = pickRecentRecipients(
    [
      order('GIFT', 'COMPLETED', [
        r('', '0912345678'),
        r('n', ''),
        r('t', '0384940597', 'null Tét'),
        ...many,
      ]),
    ],
    [],
  )
  expect(out).toHaveLength(5)
  expect(out[0]).toEqual({
    recipientSlug: 't',
    phone: '0384940597',
    name: 'Tét',
  })
})
