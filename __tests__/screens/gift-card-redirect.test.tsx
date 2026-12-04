// /gift-card (tab Thẻ quà cũ) → Trang chủ. <Redirect> là replace ở root stack:
// app đang chạy thì dựng thêm bộ tab (vuốt back lộ bộ cũ). dismissTo (POP_TO)
// lùi về bộ tab đang có, mở app từ đầu thì thay màn hiện tại.
import * as fs from 'fs'
import * as path from 'path'

import { render } from '@testing-library/react-native'

import GiftCardRedirect from '@/app/gift-card/index'

const mockDismissTo = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ dismissTo: mockDismissTo }),
  Redirect: () => null,
}))

it('về Trang chủ bằng dismissTo, không Redirect (replace)', () => {
  render(<GiftCardRedirect />)
  expect(mockDismissTo).toHaveBeenCalledWith('/(tabs)/home')
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../app/gift-card/index.tsx'),
    'utf-8',
  )
  expect(src).not.toMatch(/<Redirect/)
})
