// Nút Back của Android đóng sheet nhờ nền chung GlassSheetBackground. Sheet mới
// quên gắn nền này thì Back đổi màn phía sau trong khi sheet vẫn mở.
import * as fs from 'fs'
import * as path from 'path'

const ROOT = path.resolve(__dirname, '../../..')

const tsxFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) return tsxFiles(full)
    return e.name.endsWith('.tsx') ? [full] : []
  })

const count = (src: string, re: RegExp) => (src.match(re) ?? []).length

it('mọi BottomSheetModal đều gắn GlassSheetBackground', () => {
  const sheets = ['app', 'components']
    .flatMap((d) => tsxFiles(path.join(ROOT, d)))
    .map((f) => ({ f, src: fs.readFileSync(f, 'utf-8') }))
    .filter(({ src }) => /<BottomSheetModal\s/.test(src))
  expect(sheets.length).toBeGreaterThan(30)
  const missing = sheets
    .filter(
      ({ src }) =>
        count(src, /<BottomSheetModal\s/g) >
        count(src, /backgroundComponent=\{GlassSheetBackground\}/g),
    )
    .map(({ f }) => path.relative(ROOT, f))
  expect(missing).toEqual([])
})
