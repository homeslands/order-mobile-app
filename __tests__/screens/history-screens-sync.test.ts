// Ví xu đầy đủ và điểm tích luỹ đồng bộ với tab Thẻ quà: header nổi, thẻ số
// dư gradient dùng chung, danh sách dòng kiểu nhóm iOS (InsetListItem) thay
// cho khối cam cao + thẻ giao dịch rời; màu từ token.
import * as fs from 'fs'
import * as path from 'path'

const read = (rel: string) =>
  fs
    .readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

describe.each([
  ['ví xu', 'app/profile/coin-hub.tsx'],
  ['điểm tích luỹ', 'app/profile/loyalty-point-hub.tsx'],
])('%s', (_name, file) => {
  const src = read(file)

  // Trang chủ đã có thẻ ví to — màn lịch sử chỉ còn một dòng số dư
  it('header nổi + số dư một dòng (không lặp thẻ to của Trang chủ)', () => {
    expect(src).toMatch(/<FloatingHeader/)
    expect(src).toMatch(/<BalanceSummaryRow/)
    expect(src).not.toMatch(/BalanceHeroCard/)
    expect(src).not.toMatch(/HERO_HEIGHT|s\.hero\b/)
  })

  it('dòng giao dịch kiểu nhóm iOS, không thẻ rời + khoảng cách', () => {
    expect(src).toMatch(/<InsetListItem/)
    expect(src).not.toMatch(/ItemSeparatorComponent/)
  })

  // Góp ý trên máy (so với tab Thẻ quà): thẻ số dư dính dải mờ của header,
  // danh sách thụt sâu hơn thẻ số dư, thanh lọc thành dải có kẻ riêng, thiếu
  // tiêu đề danh sách
  it('bố cục khớp tab Thẻ quà', () => {
    expect(src).toMatch(/paddingTop: STATIC_TOP_INSET \+ 84/)
    const listStyle =
      src.match(/const listContentStyle = useMemo\([\s\S]*?\[bottom\]/)?.[0] ??
      ''
    expect(listStyle).toBeTruthy()
    expect(listStyle).not.toMatch(/paddingHorizontal/)
    const filterBar = src.match(/ {2}filterBar: \{[^}]*\}/)?.[0] ?? ''
    expect(filterBar).not.toMatch(/borderBottomWidth/)
    expect(src).toMatch(/<ListTitle/)
  })

  // Khung chờ cùng dáng danh sách mới (trước: 6 khối thẻ rời bo tròn)
  it('khung chờ là các dòng gom trong thẻ trắng', () => {
    expect(src).toMatch(/<InsetListSkeleton/)
    expect(src).not.toMatch(/className="w-full rounded-2xl"/)
  })

  it('không mã màu hex viết tay', () => {
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
  })
})

// Sheet chi tiết (điểm, xu) khớp danh sách mới: màu loại lấy cùng nguồn với
// dòng danh sách, dòng thông tin kẻ thụt, không style dạng hàm (mất bố cục
// trên máy thật), không mã hex / fontWeight
describe.each([
  [
    'sheet chi tiết điểm',
    'app/profile/loyalty-point-detail-dialog.tsx',
    /loyaltyTxLook\(/,
  ],
  [
    'sheet chi tiết xu',
    'app/profile/coin-transaction-detail-sheet.tsx',
    /coinTxLook\(/,
  ],
])('%s', (_name, file, look) => {
  const src = read(file)

  it('dùng khối chung và cùng màu với dòng danh sách', () => {
    expect(src).toMatch(/<DetailHero/)
    expect(src).toMatch(/<DetailRow/)
    expect(src).toMatch(look)
  })

  it('không style dạng hàm, không hex, không fontWeight', () => {
    expect(src).not.toMatch(/style=\{\(\{ pressed \}\)/)
    expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g)).toBeNull()
    expect(src).not.toMatch(/fontWeight/)
  })
})
