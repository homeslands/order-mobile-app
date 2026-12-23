/**
 * Bộ icon hai tông cho các lối tắt trên Home.
 *
 * Vẽ riêng thay cho bộ lucide có sẵn: nét khung, nét nhấn cho chi tiết nhận
 * diện, và mảng lót bên trong — màu do nơi dùng truyền vào, từ design token. Mỗi icon có một chi tiết riêng (thẻ
 * có hình người, ly có hơi nóng, hộp quà có nơ) — bộ icon nét đều nhau là thứ
 * làm màn hình trông như dựng từ template.
 *
 * Toạ độ trên khung 24×24, giống lucide, để đổi kích cỡ không lệch nét.
 */
import { memo, type ReactNode } from 'react'
import Svg, { Circle, Path, Rect } from 'react-native-svg'

export type HomeIconProps = {
  size: number
  /** Nét khung. */
  stroke: string
  /** Nét chi tiết nhận diện. */
  accent: string
  /** Mảng lót bên trong. */
  fill: string
}

const STROKE_WIDTH = 1.6

function Frame({ size, children }: { size: number; children: ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  )
}

/** Mã định danh — thẻ thành viên có hình người. */
export const MemberIdIcon = memo(function MemberIdIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Rect
        x={3}
        y={5}
        width={18}
        height={14}
        rx={3}
        fill={fill}
        stroke={stroke}
      />
      <Circle cx={9} cy={11} r={2} stroke={accent} />
      <Path d="M6.5 15.5c.6-1.3 1.5-2 2.5-2s1.9.7 2.5 2" stroke={accent} />
      <Path d="M14 10h4M14 13.5h3" stroke={stroke} />
    </Frame>
  )
})

/** Quét QR trả đơn — khung quét ScanLine: 4 góc + vạch quét ngang. */
export const ScanPayIcon = memo(function ScanPayIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Rect
        x={6}
        y={6}
        width={12}
        height={12}
        rx={2}
        fill={fill}
        stroke="none"
      />
      <Path d="M3 7V5a2 2 0 0 1 2-2h2" stroke={stroke} />
      <Path d="M17 3h2a2 2 0 0 1 2 2v2" stroke={stroke} />
      <Path d="M21 17v2a2 2 0 0 1-2 2h-2" stroke={stroke} />
      <Path d="M7 21H5a2 2 0 0 1-2-2v-2" stroke={stroke} />
      <Path d="M7 12h10" stroke={accent} />
    </Frame>
  )
})

/** Trả bằng xu — bàn tay đưa đồng xu. */
export const CoinPaymentIcon = memo(function CoinPaymentIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Path
        d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"
        stroke={stroke}
      />
      <Path
        d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"
        stroke={stroke}
      />
      <Path d="m2 16 6 6" stroke={stroke} />
      <Circle cx={16} cy={9} r={2.9} fill={fill} stroke={accent} />
      <Circle cx={6} cy={5} r={3} fill={fill} stroke={accent} />
    </Frame>
  )
})

/** Đặt món — ly có hơi nóng. */
export const OrderIcon = memo(function OrderIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Path
        d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z"
        fill={fill}
        stroke={stroke}
      />
      <Path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" stroke={stroke} />
      <Path
        d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5"
        stroke={accent}
      />
    </Frame>
  )
})

/** Đổi thẻ quà tặng — hộp quà có nơ. */
export const RedeemGiftIcon = memo(function RedeemGiftIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Rect
        x={4}
        y={11}
        width={16}
        height={9}
        rx={2}
        fill={fill}
        stroke={stroke}
      />
      <Rect x={3} y={7.5} width={18} height={4} rx={1.5} stroke={stroke} />
      <Path d="M12 7.5V20" stroke={accent} />
      <Path
        d="M12 7.5C10.5 4 7 3.8 7 6c0 1.3 1.6 1.5 5 1.5zM12 7.5c1.5-3.5 5-3.7 5-1.5 0 1.3-1.6 1.5-5 1.5z"
        stroke={accent}
      />
    </Frame>
  )
})

/** Gói của tôi — hộp gói, cùng hình với mục Gói ở trang Tài khoản. */
export const ServicePackageIcon = memo(function ServicePackageIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Path
        d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8z"
        fill={fill}
        stroke={stroke}
      />
      <Path d="M3.3 7 12 12l8.7-5M12 22V12" stroke={stroke} />
      <Path d="m7.5 4.27 9 5.15" stroke={accent} />
    </Frame>
  )
})

/** Mua gói — hộp gói kèm dấu cộng. */
export const BuyPackageIcon = memo(function BuyPackageIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Path
        d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"
        fill={fill}
        stroke={stroke}
      />
      <Path d="M3.3 7 12 12l8.7-5M12 22V12" stroke={stroke} />
      <Path d="M16 16h6M19 13v6" stroke={accent} />
    </Frame>
  )
})

/** Lịch sử đơn — bảng kẹp giấy có danh sách. */
export const OrderHistoryIcon = memo(function OrderHistoryIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Rect
        x={5}
        y={4}
        width={14}
        height={17}
        rx={2.5}
        fill={fill}
        stroke={stroke}
      />
      <Rect
        x={9}
        y={2.5}
        width={6}
        height={3.5}
        rx={1.2}
        fill={fill}
        stroke={stroke}
      />
      <Path d="M9 11h6M9 15h4" stroke={accent} />
    </Frame>
  )
})

/**
 * Thẻ quà (tab Gift Card) — tấm thẻ có dải ruy băng và nơ. Khác hộp quà của
 * "Đổi thẻ quà tặng" để hai ô về thẻ quà không mang cùng một hình.
 */
export const GiftCardIcon = memo(function GiftCardIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Rect
        x={2.5}
        y={5.5}
        width={19}
        height={13}
        rx={2.5}
        fill={fill}
        stroke={stroke}
      />
      <Path d="M9 5.5v13" stroke={accent} />
      <Path
        d="M9 10C7.8 8.2 5.5 8.3 5.5 9.6c0 1 1.4 1.2 3.5 1.2M9 10c1.2-1.8 3.5-1.7 3.5-.4 0 1-1.4 1.2-3.5 1.2"
        stroke={accent}
      />
      <Path d="M14.5 14.5h4" stroke={stroke} />
    </Frame>
  )
})

/** Liên hệ — ống nghe có sóng. */
export const HotlineIcon = memo(function HotlineIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Path
        d="M20 16.4v2.7a1.8 1.8 0 0 1-2 1.8 17.8 17.8 0 0 1-7.8-2.8 17.5 17.5 0 0 1-5.4-5.4A17.8 17.8 0 0 1 2 4.9 1.8 1.8 0 0 1 3.8 3h2.7a1.8 1.8 0 0 1 1.8 1.5c.1.9.3 1.7.6 2.5a1.8 1.8 0 0 1-.4 1.9L7.3 10.1a14.4 14.4 0 0 0 5.4 5.4l1.2-1.2a1.8 1.8 0 0 1 1.9-.4c.8.3 1.6.5 2.5.6a1.8 1.8 0 0 1 1.7 1.9z"
        fill={fill}
        stroke={stroke}
      />
      <Path
        d="M14.5 3.5a6 6 0 0 1 5.5 5.5M14.5 7a2.5 2.5 0 0 1 2 2"
        stroke={accent}
      />
    </Frame>
  )
})

/** Nạp xu — ví có dấu cộng. */
export const TopUpCoinIcon = memo(function TopUpCoinIcon({
  size,
  stroke,
  accent,
  fill,
}: HomeIconProps) {
  return (
    <Frame size={size}>
      <Path
        d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"
        fill={fill}
        stroke={stroke}
      />
      <Path
        d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"
        stroke={stroke}
      />
      <Path d="M9 11v5M6.5 13.5h5" stroke={accent} />
    </Frame>
  )
})
