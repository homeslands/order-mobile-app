/**
 * Đầu tab "Thẻ quà" theo ngôn ngữ Home: thẻ số dư gradient màu chính như thẻ
 * Xu ở Home (số dư ẩn / hiện, 1 xu = 1đ), và tấm trắng phẳng bốn việc theo ý
 * định — Nạp xu, Tặng xu, Nhập mã, Trả bằng xu — như tấm QR ở Home: icon vẽ riêng
 * (home-icons), nhãn dưới icon, chạm thu nhỏ (NativeGesturePressable).
 */
import { type ComponentType, memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useColorScheme, View } from 'react-native'

import {
  CoinPaymentIcon,
  GiftCardIcon,
  type HomeIconProps,
  RedeemGiftIcon,
  TopUpCoinIcon,
} from '@/components/home/home-icons'
// Import thẳng file, không qua barrel @/components/navigation (kéo module
// native, vỡ test) — như home-action-grid
import { NativeGesturePressable } from '@/components/navigation/native-gesture-pressable'
import { BalanceHeroCard } from '@/components/ui/balance-hero-card'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

interface WalletBalanceCardProps {
  /** undefined = chưa tải được — hiện "—", không hiện 0 giả. */
  balance?: number
  loading: boolean
  error: boolean
  onRetry: () => void
  onTopUp: () => void
  onGift: () => void
  onEnterCode: () => void
  onPayWithCoins: () => void
}

type IconTone = Omit<HomeIconProps, 'size'>

export const WalletBalanceCard = memo(function WalletBalanceCard({
  balance,
  loading,
  error,
  onRetry,
  onTopUp,
  onGift,
  onEnterCode,
  onPayWithCoins,
}: WalletBalanceCardProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'

  const foreground = isDark ? colors.foreground.dark : colors.foreground.light
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  // Icon một màu chữ, không mảng lót — như tấm QR ở Home
  const tone = useMemo<IconTone>(
    () => ({ stroke: foreground, accent: foreground, fill: 'none' }),
    [foreground],
  )

  return (
    <View style={s.wrap}>
      <BalanceHeroCard
        label={t('wallet.balance')}
        value={balance}
        unit={t('wallet.unit')}
        hint={t('wallet.rateHint')}
        toggleLabel={t('wallet.toggleBalance')}
        loading={loading}
        error={error}
        onRetry={onRetry}
      />

      {/* Phẳng, không đổ bóng — thẻ trắng trên nền xám tự tách bằng độ tương
          phản như tấm QR ở Home; chế độ tối cần viền */}
      <View
        testID="wallet-actions"
        style={[
          s.actions,
          {
            backgroundColor: cardBg,
            borderWidth: isDark ? 1 : 0,
            borderColor: border,
          },
        ]}
      >
        <ActionItem
          id="topUp"
          label={t('wallet.topUp')}
          Icon={TopUpCoinIcon}
          tone={tone}
          labelColor={foreground}
          onPress={onTopUp}
        />
        <ActionItem
          id="gift"
          label={t('wallet.gift')}
          Icon={GiftCardIcon}
          tone={tone}
          labelColor={foreground}
          onPress={onGift}
        />
        <ActionItem
          id="code"
          label={t('wallet.enterCode')}
          Icon={RedeemGiftIcon}
          tone={tone}
          labelColor={foreground}
          onPress={onEnterCode}
        />
        <ActionItem
          id="pay"
          label={t('wallet.payWithCoins')}
          Icon={CoinPaymentIcon}
          tone={tone}
          labelColor={foreground}
          onPress={onPayWithCoins}
        />
      </View>
    </View>
  )
})

/** Một ô như QrActionItem ở Home: icon 32 + nhãn 12, chạm thu nhỏ. */
const ActionItem = memo(function ActionItem({
  id,
  label,
  Icon,
  tone,
  labelColor,
  onPress,
}: {
  id: string
  label: string
  Icon: ComponentType<HomeIconProps>
  tone: IconTone
  labelColor: string
  onPress: () => void
}) {
  return (
    <NativeGesturePressable onPress={onPress} className="flex-1">
      <View
        testID={`wallet-action-${id}`}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        className="items-center"
      >
        <Icon size={32} {...tone} />
        <Text
          numberOfLines={2}
          className="mt-2 text-center font-sans"
          style={{ fontSize: 13, color: labelColor }}
        >
          {label}
        </Text>
      </View>
    </NativeGesturePressable>
  )
})

const s = StyleSheet.create({
  wrap: { marginHorizontal: 16 },
  actions: {
    marginTop: 12,
    borderRadius: 16,
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 16,
  },
})
