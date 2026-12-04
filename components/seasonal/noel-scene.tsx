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
} from 'react-native-svg'

import { SEASONAL_SCENE_COLORS } from '@/constants/seasonal-theme.constant'

import { CoffeeCart, range } from './scene-parts'

const C = SEASONAL_SCENE_COLORS.noel

const GONDOLAS = [C.gondolaGreen, C.gold, C.gondolaBlue, C.white]
const BUNTING_COLORS = [C.red, C.green, C.gold, C.white]
const ORNAMENTS: [number, number, string][] = [
  [-8, -58, C.ornamentRed],
  [9, -40, C.gold],
  [-14, -34, C.ornamentBlue],
  [2, -30, C.ornamentRed],
  [18, -14, C.gold],
  [-20, -10, C.ornamentRed],
  [-4, -12, C.ornamentPink],
  [24, -4, C.ornamentBlue],
  [-26, -2, C.gold],
]

const Smoke = ({ x, y }: { x: number; y: number }) => (
  <G fill={C.white} opacity={0.55}>
    <Circle cx={x} cy={y} r={2.6} />
    <Circle cx={x + 3} cy={y - 5} r={3.2} />
    <Circle cx={x + 1} cy={y - 11} r={3.8} />
  </G>
)

const Lamp = ({ x, y }: { x: number; y: number }) => (
  <G transform={`translate(${x} ${y})`}>
    <Rect x={-1} y={-30} width={2} height={30} fill={C.lampPost} />
    <Rect x={-4} y={-36} width={8} height={7} rx={1.5} fill={C.lampPost} />
    <Rect x={-2.6} y={-34.6} width={5.2} height={4.2} fill={C.gold} />
    <Circle cx={0} cy={-32} r={7} fill={C.gold} opacity={0.22} />
  </G>
)

const OrnTree = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path
      d="M0 -78 L18 -50 H10 L26 -26 H16 L34 0 H-34 L-16 -26 H-26 L-10 -50 H-18Z"
      fill={C.treeGreen}
    />
    <Path
      d="M0 -78 L18 -50 H10 L26 -26 H16 L34 0 H0Z"
      fill={C.treeGreenShade}
    />
    <Path
      d="M-14 -50 Q0 -44 14 -50 M-22 -26 Q0 -18 22 -26 M-30 -3 Q0 6 30 -3"
      stroke={C.gold}
      strokeWidth={1.6}
      fill="none"
    />
    {ORNAMENTS.map(([cx, cy, c]) => (
      <G key={`${cx},${cy}`}>
        <Circle cx={cx} cy={cy} r={2.6} fill={c} />
        <Circle
          cx={cx - 0.8}
          cy={cy - 0.8}
          r={0.8}
          fill={C.white}
          opacity={0.7}
        />
      </G>
    ))}
    <Path
      d="M0 -92 l3.2 7 7.6 .7 -5.8 5 1.8 7.4 -6.8 -4 -6.8 4 1.8 -7.4 -5.8 -5 7.6 -.7Z"
      fill={C.star}
    />
    <Rect x={-5} y={0} width={10} height={8} fill={C.trunk} />
  </G>
)

interface CottageProps {
  x: number
  y: number
  w: number
  h: number
  wall: string
  shade: string
  roof: string
  chimney?: boolean
  wreath?: boolean
}

const Cottage = ({
  x,
  y,
  w,
  h,
  wall,
  shade,
  roof,
  chimney,
  wreath,
}: CottageProps) => (
  <G transform={`translate(${x} ${y})`}>
    {chimney ? (
      <>
        <Rect
          x={w * 0.66}
          y={-h - w * 0.5}
          width={5}
          height={12}
          fill={C.deepRed}
        />
        <Smoke x={w * 0.66 + 2.5} y={-h - w * 0.5 - 4} />
      </>
    ) : null}
    <Rect x={0} y={-h} width={w} height={h} fill={wall} />
    <Rect x={w * 0.58} y={-h} width={w * 0.42} height={h} fill={shade} />
    <Path
      d={`M-5 ${-h} L${w / 2} ${-h - w * 0.58} L${w + 5} ${-h}Z`}
      fill={roof}
    />
    <Path
      d={`M-6 ${-h} L${w / 2} ${-h - w * 0.58} L${w + 6} ${-h} L${w + 4} ${-h + 4} Q${w * 0.82} ${-h + 1} ${w * 0.7} ${-h + 5} Q${w * 0.5} ${-h} ${w * 0.3} ${-h + 4} Q${w * 0.15} ${-h + 1} ${-4} ${-h + 4}Z`}
      fill={C.white}
    />
    {range(2).map((i) => (
      <G key={i}>
        <Rect
          x={w * (0.14 + i * 0.46)}
          y={-h * 0.66}
          width={w * 0.24}
          height={h * 0.28}
          rx={1.5}
          fill={i ? C.sparkGold : C.gold}
        />
        <Path
          d={`M${w * (0.26 + i * 0.46)} ${-h * 0.66} V${-h * 0.38} M${w * (0.14 + i * 0.46)} ${-h * 0.52} H${w * (0.38 + i * 0.46)}`}
          stroke={roof}
          strokeWidth={0.8}
        />
      </G>
    ))}
    <Rect
      x={w * 0.4}
      y={-h * 0.4}
      width={w * 0.2}
      height={h * 0.4}
      rx={2}
      fill={roof}
    />
    {wreath ? (
      <>
        <Circle
          cx={w * 0.5}
          cy={-h * 0.5}
          r={3.2}
          fill="none"
          stroke={C.green}
          strokeWidth={1.8}
        />
        <Circle cx={w * 0.5} cy={-h * 0.5 + 3} r={1} fill={C.ornamentRed} />
      </>
    ) : null}
  </G>
)

const Church = ({ x, y }: { x: number; y: number }) => (
  <G transform={`translate(${x} ${y})`}>
    <Rect x={0} y={-34} width={26} height={34} fill={C.wallLight} />
    <Rect x={15} y={-34} width={11} height={34} fill={C.wallShade} />
    <Path d="M-4 -34 L13 -48 L30 -34Z" fill={C.churchRoof} />
    <Path d="M-5 -34 L13 -48 L31 -34 L29 -31 Q13 -38 -3 -31Z" fill={C.white} />
    <Rect x={5} y={-74} width={16} height={30} fill={C.wallLight} />
    <Rect x={13} y={-74} width={8} height={30} fill={C.wallShade} />
    <Path d="M3 -74 L13 -96 L23 -74Z" fill={C.churchRoof} />
    <Path d="M13 -96 V-103 M10 -100 H16" stroke={C.gold} strokeWidth={1.4} />
    <Circle
      cx={13}
      cy={-62}
      r={4.4}
      fill={C.churchBellFace}
      stroke={C.churchRoof}
      strokeWidth={1}
    />
    <Path
      d="M13 -62 V-65 M13 -62 H15.4"
      stroke={C.churchRoof}
      strokeWidth={0.8}
    />
    <Path d="M9 0 V-14 Q13 -20 17 -14 V0Z" fill={C.churchRoof} />
    <Rect x={3} y={-26} width={5} height={8} rx={2.5} fill={C.gold} />
    <Rect x={18} y={-26} width={5} height={8} rx={2.5} fill={C.sparkGold} />
  </G>
)

const Bunting = ({
  x1,
  y1,
  x2,
  y2,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
}) => {
  const n = 9
  return (
    <>
      <Path
        d={`M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 16} ${x2} ${y2}`}
        stroke={C.lampPost}
        strokeWidth={0.6}
        fill="none"
      />
      {range(n).map((i) => {
        const t = (i + 0.5) / n
        const x = x1 + (x2 - x1) * t
        const y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 8
        return (
          <Path
            key={i}
            d={`M${x - 3.4} ${y} H${x + 3.4} L${x} ${y + 6}Z`}
            fill={BUNTING_COLORS[i % BUNTING_COLORS.length]}
          />
        )
      })}
    </>
  )
}

export const NoelScene = memo(function NoelScene() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 300 280"
      preserveAspectRatio="xMidYMid slice"
    >
      <Defs>
        <LinearGradient id="noelSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.skyTop} />
          <Stop offset="0.65" stopColor={C.skyMiddle} />
          <Stop offset="1" stopColor={C.skyBottom} />
        </LinearGradient>
        <RadialGradient id="noelGlow" cx="0.55" cy="0.52" r="0.45">
          <Stop offset="0" stopColor={C.glow} stopOpacity={0.75} />
          <Stop offset="1" stopColor={C.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={300} height={280} fill="url(#noelSky)" />
      <Rect width={300} height={280} fill="url(#noelGlow)" />
      <Circle cx={166} cy={150} r={40} fill={C.moonHalo} opacity={0.45} />
      <Circle cx={166} cy={150} r={27} fill={C.moonDisc} opacity={0.95} />
      <G fill={C.white} opacity={0.45}>
        <Path d="M24 104 q8 -10 20 -4 q6 -8 16 -2 q10 0 10 8 h-50Z" />
        <Path d="M222 86 q7 -9 17 -3 q6 -7 14 -1 q9 0 9 7 h-44Z" />
      </G>
      {/* xe tuần lộc */}
      <G transform="translate(196 58) scale(.9)" fill={C.white} opacity={0.92}>
        <Path d="M-46 14 q-2 -6 4 -7 l3 -6 l2 5 l6 1 l5 -4 l2 3 l-4 4 l6 2 l-2 6 l-5 -2 l-3 6 h-3 l1 -6 l-6 0 l-3 5 h-3 l2 -6Z" />
        <Path d="M-22 12 q-2 -6 4 -7 l3 -6 l2 5 l6 1 l5 -4 l2 3 l-4 4 l6 2 l-2 6 l-5 -2 l-3 6 h-3 l1 -6 l-6 0 l-3 5 h-3 l2 -6Z" />
        <Path d="M0 4 h22 q6 0 6 6 v4 h-30 q-4 0 -4 -4Z" />
        <Circle cx={12} cy={-1} r={5} />
        <Path d="M-26 14 L-1 9" stroke={C.white} strokeWidth={0.8} />
        <Path
          d="M-4 18 h34"
          stroke={C.white}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </G>
      {range(9).map((i) => (
        <Circle
          key={`sp${i}`}
          cx={92 + i * 11}
          cy={74 - i * 1.4 + Math.sin(i) * 2}
          r={0.6 + ((i * 7) % 3) * 0.4}
          fill={C.sparkGold}
          opacity={0.4 + i * 0.06}
        />
      ))}
      {/* đồi xa + rừng thông nhỏ */}
      <Path
        d="M0 178 Q46 150 96 166 T196 156 T300 164 V280 H0Z"
        fill={C.farHill}
      />
      {range(14).map((i) => (
        <Path
          key={`pine${i}`}
          d={`M${8 + i * 21} ${166 - (i % 3) * 3} l5 -12 l5 12Z`}
          fill={C.farPine}
        />
      ))}
      {/* vòng quay */}
      <G transform="translate(54 150)">
        <Path
          d="M-20 38 L0 0 L20 38"
          stroke={C.white}
          strokeWidth={3}
          fill="none"
        />
        <Circle r={30} fill="none" stroke={C.white} strokeWidth={3} />
        <Circle
          r={22}
          fill="none"
          stroke={C.wheelInnerRing}
          strokeWidth={1.4}
        />
        {range(16).map((i) => {
          const a = (i * Math.PI) / 8
          return (
            <Circle
              key={`rim${i}`}
              cx={Math.cos(a) * 30}
              cy={Math.sin(a) * 30}
              r={1.1}
              fill={C.sparkGold}
            />
          )
        })}
        {range(8).map((i) => {
          const a = (i * Math.PI) / 4
          const px = Math.cos(a) * 30
          const py = Math.sin(a) * 30
          return (
            <G key={`spoke${i}`}>
              <Line
                x1={0}
                y1={0}
                x2={px}
                y2={py}
                stroke={C.white}
                strokeWidth={1.3}
              />
              <G transform={`translate(${px} ${py})`}>
                <Rect
                  x={-4.5}
                  y={0}
                  width={9}
                  height={7}
                  rx={2}
                  fill={GONDOLAS[i % 4]}
                />
                <Rect x={-0.5} y={-2} width={1} height={2.4} fill={C.white} />
              </G>
            </G>
          )
        })}
        <Circle r={4.2} fill={C.gold} />
      </G>
      {/* hải đăng */}
      <G transform="translate(232 96)">
        <Path d="M14 6 L64 -8 L64 22Z" fill={C.beam} opacity={0.35} />
        <Path d="M-10 84 L-6 12 H6 L10 84Z" fill={C.white} />
        <Path
          d="M-9.3 66 H9.3 L9.9 78 H-9.9Z M-8 40 H8 L8.7 53 H-8.7Z M-6.8 16 H6.8 L7.3 27 H-7.3Z"
          fill={C.red}
        />
        <Rect x={-9} y={2} width={18} height={10} rx={2} fill={C.gold} />
        <Rect x={-11} y={11} width={22} height={2.4} rx={1} fill={C.deepRed} />
        <Path d="M-10 2 L0 -10 L10 2Z" fill={C.deepRed} />
        <Circle cx={0} cy={-11} r={1.6} fill={C.deepRed} />
      </G>
      <Path d="M0 204 Q70 184 140 198 T300 190 V280 H0Z" fill={C.midHill} />
      {/* thị trấn */}
      <Cottage
        x={84}
        y={220}
        w={30}
        h={28}
        wall={C.wallLight}
        shade={C.wallShade}
        roof={C.darkRed}
        chimney
        wreath
      />
      <Church x={118} y={226} />
      <Cottage
        x={150}
        y={224}
        w={26}
        h={22}
        wall={C.wallShade}
        shade={C.wallPinkShade}
        roof={C.green}
        wreath
      />
      <Cottage
        x={196}
        y={226}
        w={30}
        h={26}
        wall={C.wallLight}
        shade={C.wallShade}
        roof={C.darkRed}
        chimney
      />
      <Cottage
        x={250}
        y={226}
        w={26}
        h={24}
        wall={C.wallShade}
        shade={C.wallPinkShade}
        roof={C.green}
        wreath
      />
      <OrnTree x={30} y={236} s={0.62} />
      <Path d="M0 230 Q80 214 170 226 T300 220 V280 H0Z" fill={C.white} />
      <Lamp x={100} y={252} />
      <Lamp x={186} y={250} />
      <Bunting x1={100} y1={218} x2={186} y2={216} />
      <CoffeeCart x={124} y={254} awning1={C.red} awning2={C.white} />
      {/* người tuyết */}
      <G transform="translate(212 236)">
        <Ellipse cx={0} cy={22} rx={20} ry={4} fill={C.snowmanShadow} />
        <Circle cx={0} cy={8} r={15} fill={C.white} />
        <Circle cx={0} cy={-12} r={10.5} fill={C.white} />
        <Path d="M-9 -2 Q0 4 9 -2 L11 3 Q0 9 -11 3Z" fill={C.red} />
        <Path d="M6 1 L13 14 L8 15 L3 3Z" fill={C.darkRed} />
        <Path d="M7 11 l2 2 m-1 -4 l2 2" stroke={C.white} strokeWidth={0.8} />
        <Rect
          x={-8}
          y={-27}
          width={16}
          height={9}
          rx={1.5}
          fill={C.snowmanInk}
        />
        <Rect
          x={-12}
          y={-19}
          width={24}
          height={3}
          rx={1.5}
          fill={C.snowmanInk}
        />
        <Rect x={-8} y={-22} width={16} height={2.5} fill={C.red} />
        <Path d="M4 -27 l3 -4" stroke={C.green} strokeWidth={1.6} />
        <Circle cx={7.6} cy={-31.6} r={1.4} fill={C.ornamentRed} />
        <Circle cx={-3.5} cy={-13} r={1.3} fill={C.snowmanInk} />
        <Circle cx={3.5} cy={-13} r={1.3} fill={C.snowmanInk} />
        <Path d="M0 -10 L9 -8.5 L0 -7.5Z" fill={C.carrot} />
        <Circle cx={-6} cy={-9} r={1.6} fill={C.blush} opacity={0.7} />
        <Circle cx={6} cy={-9} r={1.6} fill={C.blush} opacity={0.7} />
        <Circle cx={0} cy={4} r={1.4} fill={C.snowmanInk} />
        <Circle cx={0} cy={10} r={1.4} fill={C.snowmanInk} />
        <Path
          d="M-14 2 L-26 -8 M-26 -8 l-4 -3 M-26 -8 l-1 -5 M14 2 L25 -6"
          stroke={C.trunk}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </G>
      {/* quà + kẹo gậy */}
      <G transform="translate(244 250)">
        <Rect width={18} height={15} rx={2} fill={C.green} />
        <Rect x={8} width={2.6} height={15} fill={C.gold} />
        <Path
          d="M9 0 q-6 -6 -8 -1 q4 2 8 1 q6 -6 8 -1 q-4 2 -8 1"
          fill={C.gold}
        />
        <Rect x={20} y={4} width={14} height={11} rx={2} fill={C.red} />
        <Rect x={26} y={4} width={2} height={11} fill={C.white} />
        <Rect
          x={36}
          y={7}
          width={10}
          height={8}
          rx={1.5}
          fill={C.gondolaBlue}
        />
        <Rect x={40} y={7} width={2} height={8} fill={C.white} />
      </G>
      <G transform="translate(60 262)">
        <Path
          d="M0 0 V-16 q0 -6 6 -6 q6 0 6 6"
          stroke={C.white}
          strokeWidth={3.4}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M0 0 V-16 q0 -6 6 -6 q6 0 6 6"
          stroke={C.ornamentRed}
          strokeWidth={3.4}
          fill="none"
          strokeDasharray="2.4 2.4"
          strokeLinecap="round"
        />
      </G>
      <Path d="M0 262 Q90 252 180 260 T300 256 V280 H0Z" fill={C.foreground} />
      {range(12).map((i) => (
        <Path
          key={`star${i}`}
          d={`M${14 + i * 24} ${268 + (i % 3) * 3} l1.4 -3 1.4 3 -1.4 3Z`}
          fill={C.white}
        />
      ))}
      {range(7).map((i) => (
        <Ellipse
          key={`print${i}`}
          cx={150 + i * 7}
          cy={270 + (i % 2) * 3}
          rx={1.6}
          ry={1}
          fill={C.snowmanShadow}
        />
      ))}
      <G fill={C.white} opacity={0.9}>
        {range(10).map((i) => (
          <Circle
            key={`flake${i}`}
            cx={(i * 67) % 300}
            cy={30 + ((i * 41) % 120)}
            r={1 + (i % 3) * 0.5}
          />
        ))}
      </G>
    </Svg>
  )
})
