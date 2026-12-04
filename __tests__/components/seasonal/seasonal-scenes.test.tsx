// Hai cảnh SVG của chủ đề lễ hội: render được, đúng khung nhìn, không chứa
// hex trong file component (mọi màu đến từ SEASONAL_SCENE_COLORS) và nằm trong
// ngân sách phần tử.
import { readFileSync } from 'fs'
import { join } from 'path'

import { render } from '@testing-library/react-native'

import { NoelScene, TetScene } from '@/components/seasonal'

const SCENES = [
  ['NoelScene', NoelScene, 'noel-scene.tsx'],
  ['TetScene', TetScene, 'tet-scene.tsx'],
] as const

interface Node {
  type: string
  props?: Record<string, unknown>
  children?: (Node | string)[] | null
}

function countNodes(node: Node | string | null | undefined): number {
  if (!node || typeof node === 'string') return 0
  return (
    1 + (node.children ?? []).reduce<number>((n, c) => n + countNodes(c), 0)
  )
}

afterEach(() => {
  // Đọc trước global lười của jest-expo khi môi trường test còn mở.
  const g = globalThis as Record<string, unknown>
  void g.__ExpoImportMetaRegistry
  void g.structuredClone
})

describe.each(SCENES)('%s', (_name, Scene, file) => {
  it('render gốc Svg với viewBox 300x280 và cắt tràn khung', () => {
    const { toJSON } = render(<Scene />)
    const json = JSON.stringify(toJSON())
    expect(json).toContain('"vbWidth":300')
    expect(json).toContain('"vbHeight":280')
    expect(json).toContain('"align":"xMidYMid"')
    expect(json).toContain('"meetOrSlice":1')
  })

  it('không vượt ngân sách ~400 phần tử SVG', () => {
    const { toJSON } = render(<Scene />)
    expect(countNodes(toJSON() as Node)).toBeLessThanOrEqual(400)
  })

  it('file component không chứa mã màu hex', () => {
    const src = readFileSync(
      join(__dirname, '../../../components/seasonal', file),
      'utf8',
    )
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })
})

it('hai cảnh dùng id gradient khác nhau', () => {
  const noel = JSON.stringify(render(<NoelScene />).toJSON())
  const tet = JSON.stringify(render(<TetScene />).toJSON())
  expect(noel).toContain('noelSky')
  expect(tet).toContain('tetSky')
  expect(noel).not.toContain('tetSky')
})
