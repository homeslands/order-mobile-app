// Phương thức "Trả bằng gói": có prop `servicePackage` ⇒ đứng đầu danh sách,
// kèm "{tên} · còn {n} ly hôm nay"; không có prop ⇒ danh sách như cũ.
import { fireEvent, render, screen } from '@testing-library/react-native'

import PaymentMethodRadioGroup from '@/components/radio/payment-method-radio-group'
import { PaymentMethod } from '@/constants'
import i18n from '@/i18n'
import { useUserStore } from '@/stores/user.store'
import type { IOrder, IUserInfo } from '@/types'

jest.mock('@/stores', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ...require('@/stores/user.store'),
}))
// Hai barrel kéo cả module cần runtime expo — chỉ lấy phần radio dùng
jest.mock('@/utils', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ...require('@/utils/formatCurrency'),
}))
jest.mock('@/components/ui', () => ({
  /* eslint-disable @typescript-eslint/no-require-imports */
  ...require('@/components/ui/radio'),
  ...require('@/components/ui/label'),
  ...require('@/components/ui/input'),
  /* eslint-enable @typescript-eslint/no-require-imports */
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))

const order = { subtotal: 50000, voucher: null } as unknown as IOrder
const PACKAGE = 'Trả bằng gói'
const BANK = 'Chuyển khoản ngân hàng'
const COIN = 'Trả bằng xu'

beforeAll(() => i18n.changeLanguage('vi'))

beforeEach(() => {
  useUserStore.setState({
    userInfo: {
      slug: 'u1',
      phonenumber: '0900000000',
      balance: { points: 100000 },
    } as unknown as IUserInfo,
  })
})

const labels = () =>
  screen
    .getAllByText(new RegExp(`^(${PACKAGE}|${BANK}|${COIN})$`))
    .map((n) => n.props.children as string)

it('có gói ⇒ "Trả bằng gói" đứng đầu, kèm tên gói và số ly còn hôm nay', () => {
  render(
    <PaymentMethodRadioGroup
      order={order}
      defaultValue={null}
      servicePackage={{ name: 'Gói Sáng', remainingToday: 3 }}
    />,
  )
  expect(labels()).toEqual([PACKAGE, BANK, COIN])
  expect(screen.getByText('Gói Sáng · còn 3 ly hôm nay')).toBeTruthy()
})

it('không có gói ⇒ danh sách như cũ', () => {
  render(<PaymentMethodRadioGroup order={order} defaultValue={null} />)
  expect(labels()).toEqual([BANK, COIN])
  expect(screen.queryByText(/ly hôm nay/)).toBeNull()
})

it('chọn gói ⇒ onSelect nhận SERVICE_PACKAGE', () => {
  const onSelect = jest.fn()
  render(
    <PaymentMethodRadioGroup
      order={order}
      defaultValue={null}
      onSelect={onSelect}
      servicePackage={{ name: 'Gói Sáng', remainingToday: 3 }}
    />,
  )
  fireEvent.press(screen.getByText(PACKAGE))
  expect(onSelect).toHaveBeenLastCalledWith(PaymentMethod.SERVICE_PACKAGE)
})

it('tự chọn lúc mở màn không chọn gói (trả gói phải do khách chọn)', () => {
  const onSelect = jest.fn()
  render(
    <PaymentMethodRadioGroup
      order={order}
      defaultValue={null}
      onSelect={onSelect}
      servicePackage={{ name: 'Gói Sáng', remainingToday: 3 }}
    />,
  )
  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(onSelect).toHaveBeenCalledWith(PaymentMethod.BANK_TRANSFER)
})
