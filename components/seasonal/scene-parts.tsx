import { memo } from 'react'
import { G, Circle, Path, Rect, Text } from 'react-native-svg'

import { SEASONAL_SCENE_COLORS } from '@/constants/seasonal-theme.constant'

const C = SEASONAL_SCENE_COLORS.shared

export const range = (n: number) => Array.from({ length: n }, (_, i) => i)

const Steam = ({ x, y }: { x: number; y: number }) => (
  <Path
    d={`M${x} ${y} q-3 -4 0 -8 q3 -4 0 -8 M${x + 4} ${y} q-3 -4 0 -8 q3 -4 0 -8`}
    stroke={C.white}
    strokeWidth={1.1}
    fill="none"
    opacity={0.7}
    strokeLinecap="round"
  />
)

interface CoffeeCartProps {
  x: number
  y: number
  awning1: string
  awning2: string
}

export const CoffeeCart = memo(function CoffeeCart({
  x,
  y,
  awning1,
  awning2,
}: CoffeeCartProps) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect x={0} y={-22} width={44} height={20} rx={2} fill={C.cartBody} />
      <Rect x={0} y={-22} width={44} height={5} fill={C.cartTop} />
      <Text
        x={22}
        y={-8}
        fontSize={6.4}
        fontWeight="800"
        textAnchor="middle"
        fill={C.cartLabel}
        letterSpacing={0.6}
      >
        TREND
      </Text>
      <Rect x={2} y={-46} width={2} height={24} fill={C.cartPole} />
      <Rect x={40} y={-46} width={2} height={24} fill={C.cartPole} />
      <Path d="M-4 -46 H48 L46 -38 H-2Z" fill={awning1} />
      {range(6).map((i) => (
        <Path
          key={`s${i}`}
          d={`M${-4 + i * 8.7} -46 h4.35 l-.4 8 h-4.35Z`}
          fill={awning2}
        />
      ))}
      {range(6).map((i) => (
        <Path
          key={`f${i}`}
          d={`M${-2 + i * 8} -38 q4 5 8 0`}
          fill={i % 2 ? awning2 : awning1}
        />
      ))}
      <Rect x={8} y={-30} width={6} height={8} rx={1} fill={C.white} />
      <Rect x={18} y={-31} width={6} height={9} rx={1} fill={C.cartCup} />
      <Steam x={10} y={-31} />
      <Circle cx={8} cy={0} r={4} fill={C.cartWheel} />
      <Circle cx={36} cy={0} r={4} fill={C.cartWheel} />
      <Circle cx={8} cy={0} r={1.4} fill={C.cartWheelHub} />
      <Circle cx={36} cy={0} r={1.4} fill={C.cartWheelHub} />
    </G>
  )
})
