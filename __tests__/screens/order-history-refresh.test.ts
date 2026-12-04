// Đặt đơn mới / đơn đổi trạng thái thì danh sách Lịch sử đơn phải tải lại —
// trước cache còn "mới" (staleTime 30s) nên vào Lịch sử không thấy đơn vừa
// đặt, phải vuốt xuống làm mới. Kiểm trên mã nguồn.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs
    .readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

it('OH1 đặt đơn thành công thì làm mới danh sách đơn', () => {
  const hooks = read('hooks/use-order.ts')
  const create = hooks.slice(hooks.indexOf('export const useCreateOrder ='))
  expect(create.slice(0, 600)).toMatch(
    /invalidateQueries\(\{ queryKey: \['orders'\] \}\)/,
  )
})

it('OH2 thanh toán xong (đơn đổi trạng thái) thì làm mới danh sách đơn', () => {
  const pay = read('app/payment/[order].tsx')
  expect(pay).toMatch(/prevStatusRef/)
  expect(pay).toMatch(/invalidateQueries\(\{ queryKey: \['orders'\] \}\)/)
})
