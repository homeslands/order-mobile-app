// Màn Điểm / Thẻ quà tặng trong Tài khoản — các lỗi khách gặp. Kiểm trên mã nguồn.
import * as fs from 'fs'
import * as path from 'path'

import en from '../../i18n/en/profile.json'
import vi from '../../i18n/vi/profile.json'

const read = (rel: string) =>
  fs
    .readFileSync(path.resolve(__dirname, '../..', rel), 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

const pointsHub = read('app/profile/loyalty-point-hub.tsx')
const txCard = read(
  'components/loyalty-point/loyalty-point-transaction-card.tsx',
)
const redeem = read('app/gift-card/redeem.tsx')
const redeemHook = read('hooks/use-redeem-gift-card.ts')
const giftCards = read('app/profile/gift-cards.tsx')
const orders = read('app/profile/gift-card-orders.tsx')
const orderSheet = read('components/gift-card/gift-card-order-detail-sheet.tsx')
const coinHub = read('app/profile/coin-hub.tsx')

describe('Điểm tích lũy', () => {
  it('lỗi mạng: báo lỗi + thử lại, số dư "—" thay vì 0', () => {
    expect(pointsHub).toMatch(/shouldShowQueryError\(/)
    expect(pointsHub).toMatch(/<QueryErrorState/)
    // "—" khi chưa có số: BalanceHeroCard lo (balance-hero-card.test) — màn
    // truyền thẳng giá trị chưa có, không thay bằng 0
    expect(pointsHub).toMatch(/value=\{totalPoints\}/)
    expect(pointsHub).not.toMatch(/totalPoints \?\? 0/)
  })

  it('thẻ giao dịch chờ dùng key i18n có thật', () => {
    expect(txCard).toMatch(/t\('profile\.points\.pendingStatus'\)/)
    expect(vi.profile.points.pendingStatus).toBeTruthy()
    expect(en.profile.points.pendingStatus).toBeTruthy()
  })

  it('chip lọc nhanh và sheet lọc chung một nguồn (filter.types)', () => {
    expect(pointsHub).not.toMatch(/quickType/)
    expect(pointsHub).toMatch(/types: v \? \[v\] : \[\]/)
  })

  it('kéo-để-làm-mới hiện spinner tới khi tải xong', () => {
    expect(pointsHub).toMatch(/refreshing=\{userRefreshing\}/)
  })
})

describe('Thẻ quà tặng / Xu', () => {
  it('nạp thẻ xong "Tiếp tục" không dựng thêm bộ tab', () => {
    expect(redeem).not.toMatch(/router\.replace\('\/\(tabs\)/)
    expect(redeem).toMatch(/router\.canGoBack\(\)/)
  })

  it('nạp thẻ xong làm mới ví xu và chi tiết thẻ', () => {
    expect(redeemHook).toMatch(/QUERYKEY\.pointTransactions/)
    expect(redeemHook).toMatch(/QUERYKEY\.giftCardDetail/)
  })

  // Hub đã gộp vào tab ví xu — lỗi số dư của ví kiểm ở wallet-blocks.test
  it('lỗi mạng: Thẻ của tôi / Lịch sử mua có trạng thái lỗi', () => {
    expect(giftCards).toMatch(/<QueryErrorState/)
    expect(orders).toMatch(/<QueryErrorState/)
  })

  it('đơn thất bại ("fail") có nhãn, không hiện chữ thô', () => {
    expect(orders).toMatch(/upper === 'FAIL'/)
    expect(orderSheet).toMatch(/raw === 'FAIL' \? 'FAILED'/)
  })

  it('kéo-để-làm-mới hiện spinner tới khi tải xong', () => {
    expect(orders).toMatch(/refreshing=\{userRefreshing\}/)
    expect(coinHub).toMatch(/refreshing=\{userRefreshing\}/)
  })
})

describe('Đợt 2', () => {
  it('huỷ đơn / trả tiền xong làm mới cả danh sách Lịch sử mua', () => {
    const cardOrderHook = read('hooks/use-card-order.ts')
    const cancel = cardOrderHook.slice(
      cardOrderHook.indexOf('useCancelCardOrder'),
    )
    expect(cancel).toMatch(
      /invalidateQueries\(\{ queryKey: \[QUERYKEY\.cardOrder\] \}\)/,
    )
    const checkout = read('app/gift-card/checkout/[slug].tsx')
    const success = checkout.slice(checkout.indexOf('if (showSuccess && slug)'))
    expect(success).toMatch(/QUERYKEY\.cardOrder\]/)
    expect(success).toMatch(/QUERYKEY\.userGiftCards/)
  })

  it('mã thẻ được trim, lỗi form dịch qua i18n, nút là "Xong"', () => {
    expect(redeem).toMatch(/serial: z\.string\(\)\.trim\(\)/)
    expect(redeem).toMatch(/code: z\.string\(\)\.trim\(\)/)
    expect(redeem).not.toMatch(/'Nhập (serial|mã) thẻ'/)
    expect(redeem).toMatch(/t\('redeem\.doneBtn'\)/)
  })

  it('ví xu: chip Vào/Ra trống thì hiện câu "không có kết quả theo lọc"', () => {
    expect(coinHub).toMatch(/isFilterActive \|\| quickType !== null/)
  })

  it('chi tiết điểm: "Điểm đã dùng" hiện điểm, không hiện tiền', () => {
    const dialog = read('app/profile/loyalty-point-detail-dialog.tsx')
    expect(dialog).not.toMatch(/formatCurrency\(order\.accumulatedPointsToUse/)
    expect(dialog).toMatch(/formatPoints\(order\.accumulatedPointsToUse\)/)
  })

  it('sheet giao dịch xu không còn footer trống', () => {
    const sheet = read('app/profile/coin-transaction-detail-sheet.tsx')
    expect(sheet).not.toMatch(/s\.footer/)
    expect(sheet).not.toMatch(/bottom \+ 80/)
  })

  // Khung chờ màn điểm nay cùng dáng dòng thật (InsetListSkeleton) — kiểm
  // ở history-screens-sync.test

  it('màn điểm không refetch ở lần focus đầu (tránh gọi API hai lần)', () => {
    expect(pointsHub).toMatch(/isFirstFocusRef\.current = false/)
    expect(pointsHub).not.toMatch(/\[ready, refetchTotal, refetchHistory\]\),/)
  })
})

describe('Đợt 3', () => {
  it('lịch sử điểm bỏ hàng trùng slug khi ghép các trang', () => {
    expect(pointsHub).toMatch(/const seen = new Set<string>\(\)/)
    expect(pointsHub).toMatch(/if \(seen\.has\(key\)\) return false/)
  })
})

describe('Đợt 4 — giao diện', () => {
  it('Thẻ của tôi: thanh chip có lề ngang; màn trống có nút Dùng / Mua thẻ', () => {
    expect(giftCards).toMatch(/statusFilterBar: \{\s*paddingHorizontal: 16/)
    expect(giftCards).toMatch(/t\('hub\.redeem'\)/)
    // Đợt 3: mã đã mua → Tặng xu, cách "Gửi mã thẻ"
    expect(giftCards).toMatch(
      /push\(\s*'\/gift-card\/buy\?intent=gift&method=code'/,
    )
  })

  it('Lịch sử mua: list có lề trên, ngày dạng DD/MM/YYYY', () => {
    expect(orders).toMatch(/paddingTop: 12,/)
    expect(orders).not.toMatch(/toLocaleDateString/)
  })

  it('số ít / số nhiều tiếng Anh cho điểm và thẻ', () => {
    expect(en.profile.points.point_one).toBe('point')
    expect(en.profile.points.point_other).toBe('points')
    expect(txCard).toMatch(/profile\.points\.point', \{ count: item\.points \}/)
  })

  it('ví xu: đơn vị theo i18n, tiêu đề lịch sử nằm dưới thống kê', () => {
    expect(coinHub).not.toMatch(/\} xu\n/)
    expect(coinHub.indexOf('s.statsCard')).toBeLessThan(
      coinHub.indexOf("t('profile.coin.historyTitle')"),
    )
  })

  // Dòng giao dịch xu (coin-tx-row) dùng nhãn i18n theo loại — kiểm ở
  // coin-tx-row.test; thẻ giao dịch rời cũ đã bỏ
  it('có nhãn i18n cho loại giao dịch xu', () => {
    expect(vi.profile.coin.txLabel.orderPayment).toBeTruthy()
  })

  // Nút nhanh Mua / Nạp của hub cũ nay ở khối số dư của tab ví xu
  it('hero: màn điểm có dòng 1 điểm = 1đ', () => {
    expect(pointsHub).toMatch(/profile\.loyaltyPoint\.hub\.useHint/)
  })
})

describe('Đợt 1 thiết kế lại — đơn mua thẻ', () => {
  const sheet = read('components/gift-card/gift-card-order-detail-sheet.tsx')

  it('số tiền theo trạng thái: huỷ / thất bại không có dấu trừ', () => {
    expect(sheet).not.toMatch(/-\{formatCurrency\(order\.totalAmount\)\}/)
    expect(sheet).toMatch(/cardOrderAmountSign\(order\.paymentStatus\)/)
    expect(sheet).toMatch(/isCardOrderUncharged\(order\.paymentStatus\)/)
  })

  it('nút Thanh toán nhận ra trạng thái chờ không phân biệt hoa / thường', () => {
    expect(sheet).toMatch(/isCardOrderPending\(order\.paymentStatus\)/)
  })

  it('tên người gửi / nhận đi qua cleanPersonName', () => {
    // người gửi đi qua personLabel (bọc cleanPersonName + dự phòng số điện thoại)
    expect(sheet).toMatch(/personLabel\(order\.customerName/)
    expect(sheet).toMatch(/cleanPersonName\(r\.name\)/)
  })

  it('đơn tặng đã trả có nút báo người nhận qua chia sẻ', () => {
    expect(sheet).toMatch(/canNotifyRecipients\(order\)/)
    expect(sheet).toMatch(/Share\.share\(/)
    const success = read('app/gift-card/order-success/[slug].tsx')
    expect(success).toMatch(/Share\.share\(/)
    expect(success).toMatch(/cleanPersonName\(/)
  })

  it('đường kẻ kiểu iOS: thụt vào, màu separator', () => {
    expect(sheet).toMatch(/divider:\s*\{[^}]*marginLeft:/)
    expect(sheet).toMatch(/colors\.separator/)
  })

  it('sheet người nhận không ghép tên thô (sinh "null")', () => {
    // Form cũ đã thay bằng RecipientSheet; hành vi có test riêng
    // (recipient-sheet.test: tên "null Tét" → "Tét")
    const sheet2 = read('components/gift-card/recipient-sheet.tsx')
    expect(sheet2).toMatch(/cleanPersonName\(/)
  })
})

describe('Đợt 1 — sửa sau review', () => {
  it('tên người gửi trống thì hiện số điện thoại (sheet + màn kết quả)', () => {
    const sheet = read('components/gift-card/gift-card-order-detail-sheet.tsx')
    const success = read('app/gift-card/order-success/[slug].tsx')
    expect(sheet).toMatch(
      /personLabel\(order\.customerName, order\.customerPhone\)/,
    )
    expect(success).toMatch(
      /personLabel\(order\.customerName, order\.customerPhone\)/,
    )
  })
})

// Chân màn Nạp xu / Tặng xu chỉ có "Tiếp tục" (BuyFooter) — thêm người
// nhận chỉ ở danh sách; khoá nút khi chưa đủ điều kiện kiểm ở
// gift-card-buy-screen.test.tsx
describe('Người nhận — một chỗ để thêm', () => {
  it('chân màn không mở sheet thêm người nhận', () => {
    const footer = read('components/gift-card/buy/buy-footer.tsx')
    expect(footer).not.toMatch(/addRecipient|RecipientSheet/)
  })
})

// Màn mua thẻ tắt lớp mờ của header — nội dung cuộn lên lộ nguyên nét sau
// tiêu đề (lớp chuyển màu chỉ đục ~70% ở dòng tiêu đề). Như Thanh toán /
// Đơn hàng: giữ lớp mờ.
describe('Header màn mua thẻ', () => {
  it('không tắt lớp mờ khi nội dung cuộn dưới tiêu đề', () => {
    // Đợt 3: màn Nạp xu / Tặng xu thay checkout cũ
    const buy = read('app/gift-card/buy.tsx')
    const header = buy.match(/<FloatingHeader[\s\S]*?\/>/)?.[0] ?? ''
    expect(header).toMatch(/buy\.titleSelf/)
    expect(header).not.toMatch(/disableBlur/)
  })
})
