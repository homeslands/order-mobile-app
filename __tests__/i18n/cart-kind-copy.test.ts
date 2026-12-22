// Số và danh từ phải khớp: giỏ gói đếm "ly", giỏ thường đếm "món"; tiếng Anh
// có dạng số ít.
import i18next from 'i18next'

import enMenu from '@/i18n/en/menu.json'
import enToast from '@/i18n/en/toast.json'
import viMenu from '@/i18n/vi/menu.json'
import viToast from '@/i18n/vi/toast.json'

const make = async (lng: 'vi' | 'en') => {
  const i = i18next.createInstance()
  await i.init({
    lng,
    resources: {
      vi: { menu: viMenu, toast: viToast },
      en: { menu: enMenu, toast: enToast },
    },
    interpolation: { escapeValue: false },
  })
  return i
}

it('CC1 vi: giỏ thường "món", giỏ gói "ly", toast "ly"', async () => {
  const i = await make('vi')
  expect(
    i.t('menu.cartKindConflict.regularBody', { ns: 'menu', count: 2 }),
  ).toMatch(/Xoá 2 món thường/)
  expect(
    i.t('menu.cartKindConflict.packageBody', { ns: 'menu', count: 2 }),
  ).toMatch(/Xoá 2 ly gói/)
  expect(
    i.t('toast.servicePackage.dailyLimit', { ns: 'toast', count: 1 }),
  ).toBe('Hôm nay gói chỉ còn 1 ly')
})

it('CC2 en: số ít / số nhiều', async () => {
  const i = await make('en')
  const reg = (count: number) =>
    i.t('menu.cartKindConflict.regularBody', { ns: 'menu', count })
  const pkg = (count: number) =>
    i.t('menu.cartKindConflict.packageBody', { ns: 'menu', count })
  const lim = (count: number) =>
    i.t('toast.servicePackage.dailyLimit', { ns: 'toast', count })
  expect(reg(1)).toMatch(/Remove 1 regular item from/)
  expect(reg(2)).toMatch(/Remove 2 regular items from/)
  expect(pkg(1)).toMatch(/Remove 1 package drink from/)
  expect(pkg(2)).toMatch(/Remove 2 package drinks from/)
  expect(lim(1)).toBe('Only 1 package drink left for today')
  expect(lim(2)).toBe('Only 2 package drinks left for today')
})
