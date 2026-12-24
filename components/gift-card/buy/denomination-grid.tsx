/**
 * Chọn mệnh giá (spec 5.3) — ảnh lớn + chip:
 * - Trên: ảnh thẻ đang chọn to hết bề ngang, bo góc, đổ bóng nhẹ — điểm nhấn
 *   của màn. Chưa chọn: ảnh thẻ nhỏ nhất mờ đi kèm lời mời chọn.
 * - Dưới: chip mệnh giá chia đều 3 cột, tăng dần theo giá. Chip đang chọn nền
 *   màu chính chữ trắng; chip bị chặn (vượt số dư tối đa) mờ, không chọn được.
 *
 * Ảnh thẻ là ảnh ngang — chia 3 cột thì thu nhỏ, khó nhìn (góp ý trên máy).
 * Bề ngang chip tính từ bề ngang thật (onLayout); chưa đo thì tạm 30%.
 */
import { Image } from 'expo-image'
import { Gift } from 'lucide-react-native'
import { memo, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type LayoutChangeEvent,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import type { IGiftCard } from '@/types'
import { formatCurrency } from '@/utils/format'
import { getProductImageUrl, IMAGE_PRESET } from '@/utils/product-image-url'

interface DenominationGridProps {
  cards: IGiftCard[]
  selectedSlug?: string
  /** Mệnh giá không chọn được lúc này (vượt trần…). */
  disabledSlugs?: readonly string[]
  onSelect: (card: IGiftCard) => void
  primaryColor: string
}

const COLS = 3
const GAP = 8
const NO_DISABLED: readonly string[] = []

export const DenominationGrid = memo(function DenominationGrid({
  cards,
  selectedSlug,
  disabledSlugs = NO_DISABLED,
  onSelect,
  primaryColor,
}: DenominationGridProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const chipBg = isDark ? colors.background.dark : colors.gray[50]
  const border = isDark ? colors.border.dark : colors.border.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const heroBg = isDark ? colors.background.dark : colors.gray[50]

  const sorted = useMemo(
    () => [...cards].sort((a, b) => a.price - b.price),
    [cards],
  )
  const selected = sorted.find((c) => c.slug === selectedSlug)
  const heroCard = selected ?? sorted[0]
  const heroUrl = heroCard
    ? getProductImageUrl(heroCard.image, { maxWidth: IMAGE_PRESET.HERO })
    : null

  const [width, setWidth] = useState(0)
  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width)
  }, [])
  const chipWidth: number | `${number}%` =
    width > 0 ? Math.floor((width - GAP * (COLS - 1)) / COLS) : '30%'

  return (
    <View style={s.wrap}>
      <View
        testID="denom-hero"
        accessibilityLabel={selected?.title}
        style={[
          s.hero,
          { backgroundColor: heroBg, shadowColor: colors.foreground.light },
        ]}
      >
        {heroUrl ? (
          <Image
            source={heroUrl}
            contentFit="contain"
            style={[s.heroImage, !selected && s.heroIdle]}
          />
        ) : (
          <Gift size={48} color={colors.gray[400]} />
        )}
      </View>
      {!selected && (
        <Text style={[s.prompt, { color: subColor }]}>
          {t('buy.pickPrompt')}
        </Text>
      )}

      <View testID="denom-chips" style={s.chips} onLayout={handleLayout}>
        {sorted.map((card) => (
          <DenominationChip
            key={card.slug}
            card={card}
            width={chipWidth}
            selected={card.slug === selectedSlug}
            disabled={disabledSlugs.includes(card.slug)}
            onSelect={onSelect}
            primaryColor={primaryColor}
            chipBg={chipBg}
            border={border}
            textColor={textColor}
          />
        ))}
      </View>
    </View>
  )
})

const DenominationChip = memo(function DenominationChip({
  card,
  width,
  selected,
  disabled,
  onSelect,
  primaryColor,
  chipBg,
  border,
  textColor,
}: {
  card: IGiftCard
  width: number | `${number}%`
  selected: boolean
  disabled: boolean
  onSelect: (card: IGiftCard) => void
  primaryColor: string
  chipBg: string
  border: string
  textColor: string
}) {
  const handlePress = useCallback(() => {
    if (!disabled) onSelect(card)
  }, [disabled, onSelect, card])

  return (
    <TouchableOpacity
      testID={`denom-${card.slug}`}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={[
        s.chip,
        {
          width,
          backgroundColor: selected ? primaryColor : chipBg,
          borderColor: selected ? primaryColor : border,
        },
        disabled && s.disabled,
      ]}
    >
      <Text
        className={selected ? 'font-sans-bold' : 'font-sans-semibold'}
        style={[
          s.chipText,
          { color: selected ? colors.white.light : textColor },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatCurrency(card.price)}
      </Text>
    </TouchableOpacity>
  )
})

const s = StyleSheet.create({
  wrap: { gap: 14 },
  hero: {
    width: '100%',
    aspectRatio: 1.6,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 4,
  },
  heroImage: { width: '100%', height: '100%', borderRadius: 16 },
  heroIdle: { opacity: 0.45 },
  prompt: { fontSize: 13, textAlign: 'center', marginTop: -4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  chip: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  disabled: { opacity: 0.35 },
  // textAlign: Android thu chữ (adjustsFontSizeToFit) thì chữ dồn về bên trái
  chipText: { fontSize: 15, textAlign: 'center' },
})
