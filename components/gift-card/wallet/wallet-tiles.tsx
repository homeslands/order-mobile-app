/**
 * Hai ô cuối ví: "Mã thẻ đã mua" (thẻ còn dùng được trong "Thẻ của tôi" —
 * gần như toàn mã mua để tặng) và "Đơn mua thẻ" (kèm nhãn đơn chờ). Mỗi ô
 * có vòng icon tô nhạt màu chính (icon vẽ riêng của Home) và mũi tên ở góc.
 */
import { ChevronRight } from 'lucide-react-native'
import { type ComponentType, memo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'

import {
  GiftCardIcon,
  type HomeIconProps,
  OrderHistoryIcon,
} from '@/components/home/home-icons'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

interface WalletTilesProps {
  /** undefined = chưa tải được — hiện "—". */
  boughtCodes?: number
  orders?: number
  pendingCount: number
  /** Đang tải lần đầu — khung chờ thay cho "—" (trông như lỗi). */
  loading?: boolean
  onOpenCodes: () => void
  onOpenOrders: () => void
}

export const WalletTiles = memo(function WalletTiles({
  boughtCodes,
  orders,
  pendingCount,
  loading = false,
  onOpenCodes,
  onOpenOrders,
}: WalletTilesProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const skeletonBg = isDark ? colors.border.dark : colors.gray[100]
  const pillBg = isDark ? colors.warning.bgDark : colors.warning.bgLight
  const pillText = isDark ? colors.warning.textDark : colors.warning.textLight

  const primary = isDark ? colors.primary.dark : colors.primary.light
  // Icon vẽ riêng của Home, nét màu chính, không mảng lót
  const tone: Omit<HomeIconProps, 'size'> = {
    stroke: primary,
    accent: primary,
    fill: 'none',
  }

  const tile = (
    id: string,
    Icon: ComponentType<HomeIconProps>,
    value: number | undefined,
    label: string,
    onPress: () => void,
    pill?: string,
  ) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      style={[
        s.tile,
        {
          backgroundColor: cardBg,
          borderWidth: isDark ? 1 : 0,
          borderColor: border,
        },
      ]}
    >
      <View style={s.topRow}>
        <View
          testID={`wallet-tile-icon-${id}`}
          style={[s.iconCircle, { backgroundColor: `${primary}1F` }]}
        >
          <Icon size={22} {...tone} />
        </View>
        <ChevronRight size={18} color={subColor} />
      </View>
      {loading ? (
        <View
          testID="wallet-tile-skeleton"
          style={[s.valueSkeleton, { backgroundColor: skeletonBg }]}
        />
      ) : (
        <Text
          className="font-sans-bold"
          style={[s.value, { color: textColor }]}
        >
          {value === undefined ? '—' : value}
        </Text>
      )}
      <Text
        className="font-sans-medium"
        style={[s.label, { color: subColor }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {!!pill && (
        <View style={[s.pill, { backgroundColor: pillBg }]}>
          <Text
            className="font-sans-semibold"
            style={[s.pillText, { color: pillText }]}
          >
            {pill}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  )

  return (
    <View>
      <Text
        className="font-sans-semibold"
        style={[s.heading, { color: textColor }]}
      >
        {t('wallet.cardsSection')}
      </Text>
      <View style={s.row}>
        {tile(
          'codes',
          GiftCardIcon,
          boughtCodes,
          t('wallet.boughtCodes'),
          onOpenCodes,
        )}
        {tile(
          'orders',
          OrderHistoryIcon,
          orders,
          t('wallet.orders'),
          onOpenOrders,
          pendingCount > 0
            ? t('wallet.pendingCount', { count: pendingCount })
            : undefined,
        )}
      </View>
    </View>
  )
})

const s = StyleSheet.create({
  // Như tiêu đề mục ở Home: 18, đậm qua họ font
  heading: {
    fontSize: 18,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 12,
  },
  row: { flexDirection: 'row', gap: 10, marginHorizontal: 16 },
  tile: { flex: 1, borderRadius: 16, padding: 16 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontSize: 24, marginTop: 12 },
  valueSkeleton: { height: 24, width: 40, borderRadius: 6, marginTop: 14 },
  label: { fontSize: 13, marginTop: 2 },
  pill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pillText: { fontSize: 12 },
})
