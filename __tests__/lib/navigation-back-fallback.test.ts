// Mở thẳng một màn bằng link lúc app tắt (sau khi sửa SceneDelegate): màn đó
// là màn duy nhất trong stack gốc, router.back() không có chỗ quay về và bị
// bỏ qua — bấm Back không có gì xảy ra, khách kẹt. Không quay về được thì về
// Home.
import {
  navigateNative,
  setNavigationRouter,
} from '@/lib/navigation/navigation-engine'
import { unlockNavigation } from '@/lib/navigation/navigation-lock'

const makeRouter = (canGoBack: boolean) => ({
  push: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => canGoBack),
})

afterEach(() => {
  setNavigationRouter(null)
  unlockNavigation()
})

it('còn màn phía dưới thì back như thường', () => {
  const r = makeRouter(true)
  setNavigationRouter(r)
  navigateNative.back()
  expect(r.back).toHaveBeenCalledTimes(1)
  expect(r.replace).not.toHaveBeenCalled()
})

it('không còn màn phía dưới (mở bằng link) thì về Home', () => {
  const r = makeRouter(false)
  setNavigationRouter(r)
  navigateNative.back()
  expect(r.back).not.toHaveBeenCalled()
  expect(r.replace).toHaveBeenCalledWith('/(tabs)/home')
})
