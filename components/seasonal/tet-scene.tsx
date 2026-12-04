import { memo } from 'react'
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text,
} from 'react-native-svg'

import { SEASONAL_SCENE_COLORS } from '@/constants/seasonal-theme.constant'

import { CoffeeCart, range } from './scene-parts'

const C = SEASONAL_SCENE_COLORS.tet

const PETAL_ANGLES = [0, 72, 144, 216, 288]
const CONFETTI = [C.gold, C.lanternRed, C.flowerPink]

// Gộp các tia (một nét) và các chấm (một mảng) thành hai path để giữ cảnh
// dưới ngân sách phần tử; hình vẽ không đổi so với bản mẫu.
const Burst = ({
  cx,
  cy,
  r,
  color,
  n = 16,
}: {
  cx: number
  cy: number
  r: number
  color: string
  n?: number
}) => {
  let rays = ''
  let dots = ''
  for (const i of range(n)) {
    const a = (i / n) * 6.283
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    rays += `M${cx + cos * r * 0.3} ${cy + sin * r * 0.3} L${cx + cos * r} ${cy + sin * r} `
    const dx = cx + cos * r * 1.13
    const dy = cy + sin * r * 1.13
    dots += `M${dx - 1.2} ${dy} a1.2 1.2 0 1 0 2.4 0 a1.2 1.2 0 1 0 -2.4 0Z `
  }
  return (
    <>
      <Path
        d={rays}
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
      />
      <Path d={dots} fill={color} />
      <Circle cx={cx} cy={cy} r={r * 0.18} fill={color} opacity={0.6} />
    </>
  )
}

const Trail = ({
  x,
  y1,
  y2,
  color,
}: {
  x: number
  y1: number
  y2: number
  color: string
}) => (
  <Path
    d={`M${x} ${y1} Q${x + 2} ${(y1 + y2) / 2} ${x} ${y2}`}
    stroke={color}
    strokeWidth={1.1}
    strokeDasharray="1.5 2.4"
    fill="none"
    opacity={0.75}
  />
)

const Lantern = ({
  x,
  y,
  s,
  color = C.lanternRed,
}: {
  x: number
  y: number
  s: number
  color?: string
}) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Line
      x1={0}
      y1={-16}
      x2={0}
      y2={-6}
      stroke={C.lanternString}
      strokeWidth={1}
    />
    <Rect x={-5} y={-7} width={10} height={3} rx={1} fill={C.gold} />
    <Ellipse cx={0} cy={6} rx={11} ry={12} fill={color} />
    <Ellipse cx={-3} cy={2} rx={3} ry={6} fill={C.white} opacity={0.18} />
    <Path
      d="M-6 -4 Q-9 6 -6 16 M0 -6 V18 M6 -4 Q9 6 6 16"
      stroke={C.darkRed}
      strokeWidth={0.8}
      fill="none"
      opacity={0.55}
    />
    <Rect x={-5} y={16} width={10} height={3} rx={1} fill={C.gold} />
    <Path
      d="M-2 19 V28 M0 19 V30 M2 19 V28"
      stroke={C.gold}
      strokeWidth={0.8}
    />
    <Text
      x={0}
      y={9}
      fontSize={7}
      textAnchor="middle"
      fill={C.lanternString}
      fontWeight="700"
    >
      福
    </Text>
  </G>
)

// Năm cánh là một path (mỗi cánh là elip xoay quanh tâm hoa) thay cho năm
// <Ellipse> xoay — cùng hình, ít phần tử hơn.
const petalPath = (r: number) =>
  PETAL_ANGLES.map((deg) => {
    const rad = (deg * Math.PI) / 180
    const cx = r * Math.sin(rad)
    const cy = -r * Math.cos(rad)
    const ux = -Math.sin(rad) * r
    const uy = Math.cos(rad) * r
    const [x1, y1, x2, y2] = [cx - ux, cy - uy, cx + ux, cy + uy]
    const arc = `${r * 0.62} ${r} ${deg} 0 1`
    return `M${x1} ${y1} A${arc} ${x2} ${y2} A${arc} ${x1} ${y1}Z`
  }).join(' ')

const Flower = ({
  x,
  y,
  r,
  color,
  core = C.flowerCore,
}: {
  x: number
  y: number
  r: number
  color: string
  core?: string
}) => (
  <G transform={`translate(${x} ${y})`}>
    <Path d={petalPath(r)} fill={color} />
    <Circle r={r * 0.42} fill={core} />
  </G>
)

const PagodaRoof = ({
  x,
  y,
  w,
  color,
}: {
  x: number
  y: number
  w: number
  color: string
}) => (
  <Path
    d={`M${x} ${y} Q${x + 4} ${y - 6} ${x + 10} ${y - 6} H${x + w - 10} Q${x + w - 4} ${y - 6} ${x + w} ${y} Q${x + w - 6} ${y - 2} ${x + w - 10} ${y - 1} H${x + 10} Q${x + 6} ${y - 2} ${x} ${y}Z`}
    fill={color}
  />
)

const MAI_FLOWERS: [number, number, number][] = [
  [18, 206, 5],
  [40, 194, 5.5],
  [56, 188, 4.5],
  [74, 180, 5],
  [88, 172, 4],
  [40, 172, 4.5],
  [82, 176, 3.6],
  [28, 200, 3.8],
  [62, 186, 3],
]
const MAI_LEAVES: [number, number][] = [
  [50, 184],
  [70, 176],
  [30, 190],
]
const DAO_FLOWERS: [number, number, number][] = [
  [286, 204, 5],
  [266, 196, 5.5],
  [248, 192, 4.5],
  [230, 184, 4.5],
  [218, 176, 4],
  [260, 172, 4.2],
  [276, 200, 3.4],
]
const QUAT_FRUITS: [number, number][] = [
  [-6, -32],
  [5, -36],
  [8, -24],
  [-4, -22],
  [0, -28],
  [-9, -26],
  [3, -20],
]

export const TetScene = memo(function TetScene() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 300 280"
      preserveAspectRatio="xMidYMid slice"
    >
      <Defs>
        <LinearGradient id="tetSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.skyTop} />
          <Stop offset="1" stopColor={C.skyBottom} />
        </LinearGradient>
        <RadialGradient id="tetGlow" cx="0.5" cy="0.62" r="0.5">
          <Stop offset="0" stopColor={C.glow} stopOpacity={0.28} />
          <Stop offset="1" stopColor={C.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={300} height={280} fill="url(#tetSky)" />
      <Rect width={300} height={280} fill="url(#tetGlow)" />
      <Circle cx={248} cy={70} r={18} fill={C.sun} opacity={0.5} />
      <G fill={C.gold} opacity={0.25}>
        {range(6).map((i) => (
          <Circle key={i} cx={30 + i * 48} cy={60 + (i % 2) * 20} r={10} />
        ))}
      </G>
      <Trail x={64} y1={150} y2={98} color={C.burstGold} />
      <Burst cx={64} cy={86} r={24} color={C.burstGold} />
      <Trail x={176} y1={150} y2={74} color={C.burstPink} />
      <Burst cx={176} cy={64} r={18} color={C.burstPink} n={14} />
      <Trail x={122} y1={150} y2={124} color={C.burstTeal} />
      <Burst cx={122} cy={114} r={12} color={C.burstTeal} n={12} />
      <Burst cx={222} cy={108} r={10} color={C.burstCream} n={10} />
      {/* phố mái cong xa */}
      <Path
        d="M0 186 Q60 168 120 180 T240 172 T300 176 V280 H0Z"
        fill={C.farStreet}
      />
      {range(7).map((i) => {
        const x = -6 + i * 44
        const h = 18 + (i % 3) * 8
        return (
          <G key={`shop${i}`}>
            <Rect
              x={x + 6}
              y={178 - h}
              width={30}
              height={h}
              fill={C.shopWall}
            />
            <PagodaRoof x={x} y={178 - h} w={42} color={C.darkRed} />
            <Rect
              x={x + 12}
              y={184 - h}
              width={5}
              height={5}
              fill={C.windowWarm}
              opacity={0.85}
            />
            <Rect
              x={x + 24}
              y={184 - h}
              width={5}
              height={5}
              fill={C.windowPale}
              opacity={0.7}
            />
          </G>
        )
      })}
      {/* cổng tam quan */}
      <G transform="translate(150 214)">
        <Rect x={-38} y={-52} width={76} height={52} fill={C.gateWall} />
        <Rect x={-38} y={-52} width={76} height={6} fill={C.gateBand} />
        <Rect x={-12} y={-34} width={24} height={34} rx={12} fill={C.darkRed} />
        <Path d="M0 -34 V0" stroke={C.doorLine} strokeWidth={1} />
        <Rect x={-31} y={-42} width={9} height={34} fill={C.red} />
        <Rect x={22} y={-42} width={9} height={34} fill={C.red} />
        <Path
          d="M-29 -39 V-12 M24 -39 V-12"
          stroke={C.gold}
          strokeWidth={1}
          strokeDasharray="2 3"
        />
        <Path
          d="M-52 -52 Q-44 -62 -32 -60 H32 Q44 -62 52 -52 L44 -48 H-44Z"
          fill={C.gateRoofBase}
        />
        <Path d="M-34 -60 L0 -80 L34 -60Z" fill={C.red} />
        <Path
          d="M-30 -66 Q0 -84 30 -66"
          stroke={C.gold}
          strokeWidth={1}
          fill="none"
        />
        <Path
          d="M-46 -66 Q-38 -72 -30 -66 M46 -66 Q38 -72 30 -66 M-58 -54 Q-52 -60 -46 -54 M58 -54 Q52 -60 46 -54"
          stroke={C.gold}
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
        />
        <Circle cx={0} cy={-82} r={3} fill={C.gold} />
        <Rect x={-17} y={-56} width={34} height={9} rx={1.5} fill={C.gold} />
        <Text
          x={0}
          y={-49.5}
          fontSize={5.6}
          textAnchor="middle"
          fill={C.darkRed}
          fontWeight="800"
        >
          XUÂN 2027
        </Text>
        <Lantern x={-44} y={-36} s={0.55} />
        <Lantern x={44} y={-36} s={0.55} />
      </G>
      {/* dây đèn lồng trên cao */}
      <Path
        d="M-4 22 Q70 46 150 30 Q230 46 304 22"
        stroke={C.gold}
        strokeWidth={1}
        fill="none"
        opacity={0.85}
      />
      <Lantern x={30} y={36} s={0.9} />
      <Lantern x={84} y={46} s={0.7} color={C.lanternLight} />
      <Lantern x={150} y={38} s={0.8} />
      <Lantern x={214} y={46} s={0.7} color={C.lanternLight} />
      <Lantern x={272} y={36} s={0.9} />
      <Path d="M0 228 Q80 214 160 224 T300 218 V280 H0Z" fill={C.midGround} />
      {/* quầy hoa + cây quất */}
      <G transform="translate(66 250)">
        <Rect
          x={-26}
          y={-14}
          width={52}
          height={14}
          rx={2}
          fill={C.counterBody}
        />
        <Path d="M-30 -36 H30 L28 -28 H-28Z" fill={C.red} />
        {range(6).map((i) => (
          <Path
            key={`awn${i}`}
            d={`M${-30 + i * 10} -36 h5 l-.4 8 h-5Z`}
            fill={C.gold}
          />
        ))}
        <Rect x={-28} y={-36} width={2} height={22} fill={C.counterPole} />
        <Rect x={26} y={-36} width={2} height={22} fill={C.counterPole} />
        {range(4).map((i) => {
          const c = i % 2 ? C.flowerPink : C.gold
          return (
            <G key={`pot${i}`} transform={`translate(${-18 + i * 12} -14)`}>
              <Rect x={-4} y={-6} width={8} height={6} rx={1} fill={C.pot} />
              <Flower x={0} y={-10} r={2.8} color={c} />
              <Flower x={-3} y={-15} r={2.4} color={c} />
              <Flower x={3} y={-16} r={2.2} color={c} />
            </G>
          )
        })}
      </G>
      <G transform="translate(30 262)">
        <Rect x={-8} y={-8} width={16} height={10} rx={2} fill={C.pot} />
        <Rect x={-1} y={-20} width={2} height={12} fill={C.branch} />
        <Circle cx={0} cy={-28} r={13} fill={C.kumquatLeaf} />
        <Circle cx={4} cy={-30} r={9} fill={C.kumquatLeafLight} />
        {QUAT_FRUITS.map(([x, y]) => (
          <Circle key={`${x},${y}`} cx={x} cy={y} r={2.2} fill={C.flowerCore} />
        ))}
      </G>
      {/* linh vật dê 2027 */}
      <G transform="translate(232 252)">
        <Ellipse
          cx={0}
          cy={6}
          rx={18}
          ry={3}
          fill={C.goatShadow}
          opacity={0.15}
        />
        <Ellipse cx={0} cy={-6} rx={15} ry={10} fill={C.white} />
        {range(6).map((i) => (
          <Circle
            key={`fur${i}`}
            cx={-11 + i * 4.4}
            cy={-14 + (i % 2) * 2}
            r={4}
            fill={C.white}
          />
        ))}
        <Rect x={-10} y={0} width={3} height={7} rx={1.5} fill={C.goatLeg} />
        <Rect x={6} y={0} width={3} height={7} rx={1.5} fill={C.goatLeg} />
        <G transform="translate(14 -16)">
          <Ellipse cx={0} cy={0} rx={7} ry={8} fill={C.goatFace} />
          <Path
            d="M-5 -6 q-6 -6 -2 -10 M5 -6 q6 -6 2 -10"
            stroke={C.pot}
            strokeWidth={2.2}
            fill="none"
            strokeLinecap="round"
          />
          <Circle cx={-2.4} cy={-1} r={1.1} fill={C.goatInk} />
          <Circle cx={2.6} cy={-1} r={1.1} fill={C.goatInk} />
          <Circle cx={-4} cy={2} r={1.4} fill={C.goatCheek} opacity={0.8} />
          <Circle cx={4} cy={2} r={1.4} fill={C.goatCheek} opacity={0.8} />
          <Path
            d="M-1 4 q1 1.4 2 0"
            stroke={C.goatInk}
            strokeWidth={0.8}
            fill="none"
          />
          <Path d="M0 7 l-1.4 5 h2.8Z" fill={C.white} />
        </G>
        <Path
          d="M-6 -12 q6 4 12 0"
          stroke={C.red}
          strokeWidth={2.4}
          fill="none"
        />
        <Circle cx={0} cy={-9} r={2.2} fill={C.gold} />
      </G>
      {/* xe cà phê */}
      <CoffeeCart x={150} y={266} awning1={C.red} awning2={C.gold} />
      {/* dây pháo */}
      <G transform="translate(112 228)">
        <Path d="M0 0 V34" stroke={C.doorLine} strokeWidth={0.8} />
        {range(8).map((i) => (
          <G key={i}>
            <Rect
              x={i % 2 ? -6 : 1}
              y={4 + i * 4}
              width={5}
              height={3}
              rx={1}
              fill={C.lanternRed}
            />
            <Rect
              x={i % 2 ? -6 : 1}
              y={4 + i * 4}
              width={1.4}
              height={3}
              fill={C.gold}
            />
          </G>
        ))}
      </G>
      {/* cành mai trái / đào phải */}
      <G>
        <Path
          d="M-6 220 Q24 196 52 190 Q70 186 88 172"
          stroke={C.branch}
          strokeWidth={3.4}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M36 196 Q42 182 40 170 M66 188 Q72 178 82 176"
          stroke={C.branch}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
        />
        {MAI_FLOWERS.map(([x, y, r]) => (
          <Flower key={`${x},${y}`} x={x} y={y} r={r} color={C.gold} />
        ))}
        {MAI_LEAVES.map(([x, y]) => (
          <Ellipse
            key={`${x},${y}`}
            cx={x}
            cy={y}
            rx={3}
            ry={1.4}
            fill={C.leaf}
            transform={`rotate(-30 ${x} ${y})`}
          />
        ))}
      </G>
      <G>
        <Path
          d="M306 216 Q276 196 250 192 Q234 190 218 176"
          stroke={C.branch}
          strokeWidth={3.2}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M262 194 Q256 182 260 170"
          stroke={C.branch}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
        />
        {DAO_FLOWERS.map(([x, y, r]) => (
          <Flower
            key={`${x},${y}`}
            x={x}
            y={y}
            r={r}
            color={C.flowerPink}
            core={C.blossomCore}
          />
        ))}
      </G>
      <Path d="M0 266 Q90 256 180 264 T300 260 V280 H0Z" fill={C.nearGround} />
      {/* bánh chưng + lì xì */}
      <G transform="translate(198 262)">
        <Rect width={18} height={14} rx={2} fill={C.leaf} />
        <Path
          d="M6 0 V14 M12 0 V14 M0 5 H18 M0 9.5 H18"
          stroke={C.chungString}
          strokeWidth={1.1}
        />
      </G>
      <G transform="translate(92 262) rotate(-10)">
        <Rect width={12} height={16} rx={2} fill={C.lanternRed} />
        <Rect x={2} y={2} width={8} height={4} rx={1} fill={C.gold} />
        <Circle cx={6} cy={10} r={2.4} fill={C.gold} />
      </G>
      <G transform="translate(78 266) rotate(12)">
        <Rect width={11} height={14} rx={2} fill={C.red} />
        <Circle cx={5.5} cy={8} r={2.2} fill={C.gold} />
      </G>
      {range(14).map((i) => {
        const x = (i * 41) % 300
        const y = 262 + ((i * 7) % 14)
        return (
          <Rect
            key={`confetti${i}`}
            x={x}
            y={y}
            width={2.6}
            height={1.6}
            rx={0.6}
            fill={CONFETTI[i % 3]}
            transform={`rotate(${i * 25} ${x} ${y})`}
          />
        )
      })}
    </Svg>
  )
})
