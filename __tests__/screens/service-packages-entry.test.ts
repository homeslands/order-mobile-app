// Gói của tôi: lối vào ở tab Tài khoản, hai màn trong stack Hồ sơ, chuỗi vi +
// en đủ và khớp nhau, mã lỗi 161210 có câu riêng.
import * as fs from 'fs'
import * as path from 'path'

const ROOT = path.resolve(__dirname, '../..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf-8')

const keysOf = (o: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object'
      ? keysOf(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`.replace(/_(one|other)$/, '')],
  )

it('tab Tài khoản có dòng "Gói của tôi" mở /profile/service-packages', () => {
  const src = read('app/(tabs)/profile/index.tsx')
  expect(src).toMatch(/t\('profile\.servicePackage\.title'\)/)
  expect(src).toMatch(/push\('\/profile\/service-packages'\)/)
})

it('hai màn nằm trong stack Hồ sơ; danh sách mở chi tiết theo slug', () => {
  expect(
    fs.existsSync(path.join(ROOT, 'app/profile/service-packages.tsx')),
  ).toBe(true)
  expect(
    fs.existsSync(path.join(ROOT, 'app/profile/service-package/[slug].tsx')),
  ).toBe(true)
  expect(read('app/profile/service-packages.tsx')).toMatch(
    /pathname: '\/profile\/service-package\/\[slug\]'/,
  )
})

it('chuỗi vi và en cùng bộ khoá', () => {
  const vi = JSON.parse(read('i18n/vi/profile.json')).profile.servicePackage
  const en = JSON.parse(read('i18n/en/profile.json')).profile.servicePackage
  expect(vi).toBeTruthy()
  expect([...new Set(keysOf(vi))].sort()).toEqual(
    [...new Set(keysOf(en))].sort(),
  )
})

it('mã lỗi 161210 có câu vi + en', () => {
  expect(read('utils/toast.ts')).toMatch(
    /161210: 'toast\.servicePackageNotFound'/,
  )
  for (const lang of ['vi', 'en']) {
    expect(
      JSON.parse(read(`i18n/${lang}/toast.json`)).toast.servicePackageNotFound,
    ).toBeTruthy()
  }
})

it('gói là đơn vị "ly", không gọi là xu hay điểm', () => {
  const { buy, ...rest } = JSON.parse(read('i18n/vi/profile.json')).profile
    .servicePackage
  expect(JSON.stringify(rest)).not.toMatch(/\bxu\b|điểm/i)
  // Phần mua gói được nói "xu" (cách trả), vẫn không bao giờ "điểm"
  expect(JSON.stringify(buy)).not.toMatch(/điểm/i)
})
