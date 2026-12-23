/**
 * HomeActionGrid — các lối tắt một-chạm trên Home, theo ngôn ngữ ZaloPay:
 *
 * 1. Tấm QR bốn ô: ba chức năng QR dùng ở quầy (qua useQrActions — cổng
 *    auth, đóng sheet, chặn chạm trùng đều nằm trong hook) và Nạp xu (màn
 *    mua theo ý định — Trang chủ gộp ví, tab Thẻ quà sẽ bỏ). Nhãn QR dùng
 *    đúng chữ của sheet chọn QR ở Profile — một chức năng không mang hai tên.
 * 2. Mục "Tiện ích" bảy ô, bốn ô mỗi hàng (thẳng cột với tấm QR): Đặt món, Mua
 *    gói, Gói của tôi, Tặng xu, Nhập mã, Lịch sử đơn, Liên hệ. Gói của tôi
 *    dùng đúng tên ở trang Tài khoản.
 *
 * Icon vẽ riêng (home-icons.tsx), hiện một màu chữ (foreground) — xem `tone`.
 *
 * "Đổi thẻ quà tặng" và "Lịch sử đơn" tự chặn đăng xuất: hai màn đích chỉ đọc
 * userSlug rỗng rồi tắt query, nên không chặn thì khách rơi vào màn trống.
 * Phiên đọc tại thời điểm chạm, cùng vị từ với useQrActions.
 *
 * Nhãn tấm QR phải vừa MỘT dòng trong ô bốn cột (81.8pt trên màn 375pt, chữ
 * 12pt): một nhãn xuống dòng thì hàng cao theo nó và các ô còn lại hở dưới
 * đáy. Nhãn Tiện ích được hai dòng. Ô KHÔNG khoá chiều cao — các ô cùng hàng
 * flex tự bằng nhau.
 */
import {
  memo,
  useCallback,
  useMemo,
  type ComponentType,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Linking, View, useColorScheme } from 'react-native'

// Import thẳng file, không qua barrel @/components/navigation: barrel kéo
// theo module native và làm vỡ test.
import { NativeGesturePressable } from '@/components/navigation/native-gesture-pressable'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { hotline } from '@/constants/env'
import { prefetchOrderHistory } from '@/hooks/use-order'
import { hasUsableSession, useQrActions } from '@/hooks/use-qr-actions'
import { queryClient } from '@/lib/query-client'
import { useUserStore } from '@/stores'
import { navigateNative } from '@/lib/navigation'
import { showToast } from '@/utils/toast'

import {
  BuyPackageIcon,
  CoinPaymentIcon,
  GiftCardIcon,
  HotlineIcon,
  MemberIdIcon,
  OrderHistoryIcon,
  OrderIcon,
  RedeemGiftIcon,
  ScanPayIcon,
  ServicePackageIcon,
  TopUpCoinIcon,
  type HomeIconProps,
} from './home-icons'

type Action = {
  key: string
  label: string
  Icon: ComponentType<HomeIconProps>
  onPress: () => void
}

type IconTone = Omit<HomeIconProps, 'size'>

/**
 * Mỗi ô bọc NativeGesturePressable của repo: thu nhỏ 0.97 bằng
 * SPRING_CONFIGS.press trên UI thread khi chạm — chuẩn phản hồi chạm của app.
 * testID và nhãn trợ năng nằm ở View bên trong vì NativeGesturePressable
 * không nhận hai prop đó.
 */
const QrActionItem = memo(function QrActionItem({
  action,
  tone,
  labelColor,
}: {
  action: Action
  tone: IconTone
  labelColor: string
}) {
  const { key, label, Icon, onPress } = action
  return (
    <NativeGesturePressable onPress={onPress} className="flex-1">
      <View
        testID={`home-action-${key}`}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        className="items-center"
      >
        <Icon size={32} {...tone} />
        <Text
          numberOfLines={2}
          className="mt-2 text-center font-sans"
          style={{ fontSize: 12, color: labelColor }}
        >
          {label}
        </Text>
      </View>
    </NativeGesturePressable>
  )
})

const UtilityItem = memo(function UtilityItem({
  action,
  tone,
  labelColor,
  boxBg,
}: {
  action: Action
  tone: IconTone
  labelColor: string
  boxBg: string
}) {
  const { key, label, Icon, onPress } = action
  return (
    <NativeGesturePressable onPress={onPress} className="w-1/4">
      <View
        testID={`home-action-${key}`}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        className="items-center px-1"
      >
        <View
          testID={`home-utility-icon-${key}`}
          className="items-center justify-center rounded-full"
          style={{ width: 56, height: 56, backgroundColor: boxBg }}
        >
          <Icon size={28} {...tone} />
        </View>
        <Text
          numberOfLines={2}
          className="mt-2 text-center font-sans"
          style={{ fontSize: 12, color: labelColor }}
        >
          {label}
        </Text>
      </View>
    </NativeGesturePressable>
  )
})

export const HomeActionGrid = memo(function HomeActionGrid({
  afterQr,
}: {
  /** Chỗ cắm giữa tấm QR và mục Tiện ích (vd. thẻ banner mùa lễ). */
  afterQr?: ReactNode
}) {
  const { t } = useTranslation('home')
  const { t: tProfile } = useTranslation('profile')
  const { t: tGift } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const { openMemberId, openScanPay, openCoinPayment } = useQrActions()

  // Nạp xu / Tặng xu vào thẳng màn mua theo ý định (spec home-wallet-merge);
  // chưa đăng nhập thì đi đăng nhập như Nhập mã / Lịch sử đơn
  const openTopUp = useCallback(() => {
    navigateNative.push(
      hasUsableSession() ? '/gift-card/buy?intent=self' : '/auth/login',
    )
  }, [])
  const openGift = useCallback(() => {
    navigateNative.push(
      hasUsableSession() ? '/gift-card/buy?intent=gift' : '/auth/login',
    )
  }, [])
  const openGiftCardRedeem = useCallback(() => {
    navigateNative.push(
      hasUsableSession() ? '/gift-card/redeem' : '/auth/login',
    )
  }, [])
  const openOrderHistory = useCallback(() => {
    if (!hasUsableSession()) {
      navigateNative.push('/auth/login')
      return
    }
    // Tải trước trang đầu ngay lúc bấm — màn chỉ tự gọi sau khi chuyển xong.
    void prefetchOrderHistory(
      queryClient,
      useUserStore.getState().userInfo?.slug,
    )
    navigateNative.push('/profile/history')
  }, [])
  const openServicePackages = useCallback(() => {
    navigateNative.push(
      hasUsableSession() ? '/profile/service-packages' : '/auth/login',
    )
  }, [])
  const openPackageShop = useCallback(() => {
    navigateNative.push(
      hasUsableSession() ? '/profile/service-package/buy' : '/auth/login',
    )
  }, [])
  const openMenu = useCallback(() => {
    navigateNative.navigate('/(tabs)/menu')
  }, [])
  const callHotline = useCallback(() => {
    if (!hotline) return
    // Máy không có chức năng gọi (iPad chạy app iPhone, máy tính bảng không
    // SIM, simulator) làm openURL("tel:") reject. Không bắt thì chạm "Liên
    // hệ" không có gì xảy ra; báo kèm số để khách gọi bằng máy khác.
    Linking.openURL(`tel:${hotline}`).catch(() => {
      showToast(t('actions.hotlineUnavailable', { phone: hotline }), 'info')
    })
  }, [t])

  const qrActions = useMemo<Action[]>(
    () => [
      {
        key: 'memberId',
        label: tProfile('profile.qr.memberId'),
        Icon: MemberIdIcon,
        onPress: openMemberId,
      },
      {
        key: 'scanPay',
        label: tProfile('profile.qr.scanPay'),
        Icon: ScanPayIcon,
        onPress: openScanPay,
      },
      {
        key: 'coinPayment',
        label: tProfile('profile.qr.coinPayment'),
        Icon: CoinPaymentIcon,
        onPress: openCoinPayment,
      },
      {
        key: 'topUp',
        label: tGift('wallet.topUp'),
        Icon: TopUpCoinIcon,
        onPress: openTopUp,
      },
    ],
    [tProfile, tGift, openMemberId, openScanPay, openCoinPayment, openTopUp],
  )

  const utilities = useMemo<Action[]>(() => {
    const list: Action[] = [
      {
        key: 'order',
        label: t('actions.order'),
        Icon: OrderIcon,
        onPress: openMenu,
      },
      {
        key: 'buyPackage',
        label: tProfile('profile.servicePackage.buy.detailTitle'),
        Icon: BuyPackageIcon,
        onPress: openPackageShop,
      },
      {
        key: 'servicePackage',
        label: tProfile('profile.servicePackage.title'),
        Icon: ServicePackageIcon,
        onPress: openServicePackages,
      },
      {
        key: 'gift',
        label: tGift('wallet.gift'),
        Icon: GiftCardIcon,
        onPress: openGift,
      },
      {
        key: 'giftCardRedeem',
        label: t('actions.giftCardRedeem'),
        Icon: RedeemGiftIcon,
        onPress: openGiftCardRedeem,
      },
      {
        key: 'orderHistory',
        label: t('actions.orderHistory'),
        Icon: OrderHistoryIcon,
        onPress: openOrderHistory,
      },
    ]
    // Bản build EAS đọc biến môi trường của EAS, không đọc .env ở máy — quên
    // khai báo thì số rỗng. Ẩn ô thay vì để một nút bấm vào không ra gì.
    if (hotline) {
      list.push({
        key: 'hotline',
        label: t('actions.hotline'),
        Icon: HotlineIcon,
        onPress: callHotline,
      })
    }
    return list
  }, [
    t,
    tProfile,
    tGift,
    openMenu,
    openPackageShop,
    openServicePackages,
    openGift,
    openGiftCardRedeem,
    openOrderHistory,
    callHotline,
  ])

  const foreground = isDark ? colors.foreground.dark : colors.foreground.light
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  // Một màu: nét và chi tiết đều màu chữ (đen, sang trắng ở chế độ tối), không
  // mảng lót — icon nét kiểu ZaloPay. Bộ icon vẫn nhận ba màu riêng
  // (home-icons.tsx) nên muốn quay lại hai tông chỉ cần đổi ở đây.
  const tone = useMemo<IconTone>(
    () => ({ stroke: foreground, accent: foreground, fill: 'none' }),
    [foreground],
  )

  return (
    <View>
      <View
        testID="home-qr-card"
        className="mx-4 mt-3 flex-row rounded-2xl px-2 py-4"
        // Phẳng, không đổ bóng: thẻ trắng trên nền xám đã tự tách khỏi nền
        // bằng độ tương phản, như thẻ số dư và ô Tiện ích. Ở chế độ tối nền
        // thẻ và nền trang gần nhau nên cần viền.
        style={{
          backgroundColor: cardBg,
          borderWidth: isDark ? 1 : 0,
          borderColor: border,
        }}
      >
        {qrActions.map((a) => (
          <QrActionItem
            key={a.key}
            action={a}
            tone={tone}
            labelColor={foreground}
          />
        ))}
      </View>

      {afterQr}

      <Text
        className="px-4 pb-3 pt-6 font-sans-semibold"
        style={{ fontSize: 18, color: foreground }}
      >
        {t('utilities')}
      </Text>
      <View
        testID="home-utilities"
        className="flex-row flex-wrap px-2"
        style={{ rowGap: 16 }}
      >
        {utilities.map((a) => (
          <UtilityItem
            key={a.key}
            action={a}
            tone={tone}
            labelColor={foreground}
            boxBg={cardBg}
          />
        ))}
      </View>
    </View>
  )
})
