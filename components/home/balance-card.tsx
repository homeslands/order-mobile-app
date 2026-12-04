/**
 * BalanceCard — thẻ ví trên Home (spec home-wallet-merge).
 *
 * Đã đăng nhập: một thẻ gradient màu thương hiệu, hai cột Xu | Điểm tích luỹ;
 * mỗi cột có con số, dòng tỉ lệ và "Lịch sử ›" — chạm cột mở lịch sử của
 * chính con số đó. Một nút mắt ẩn cả hai số; trạng thái ẩn do Trang chủ giữ
 * (che luôn giao dịch gần đây). Chưa đăng nhập: một thẻ mời đăng nhập.
 *
 * "Đã đăng nhập" quyết bằng userInfo — cùng tín hiệu Profile dùng để chọn
 * LoginPanel — chứ KHÔNG bằng isAuthenticated(): hàm đó trả false suốt lúc
 * refresh token đang bay, nên thẻ sẽ nháy lời mời đăng nhập mỗi lần mở app
 * sau khi access token hết hạn.
 *
 * Mọi màu, cỡ chữ, khoảng cách, bo góc đi từ hệ thống thiết kế của app —
 * __tests__/components/home/home-design-system.test.ts quét để giữ điều đó.
 */
import { useFocusEffect } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { ChevronRight, Eye, EyeOff, Info } from 'lucide-react-native'
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
} from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'

import { WalletInfoSheet } from '@/components/home/wallet-info-sheet'
import { Skeleton } from '@/components/ui'
import { Text } from '@/components/ui/text'
import { MOTION, SPRING_CONFIGS, colors } from '@/constants'
import { useCoinBalance, useLoyaltyPoints } from '@/hooks'
import { useSeasonalThemeKey } from '@/hooks/use-seasonal-theme-key'
import { navigateNative } from '@/lib/navigation'
import { hexToRgba } from '@/lib/utils'
import { useUserStore } from '@/stores'
import { formatPoints } from '@/utils'

/**
 * Hiện khi lần tải đầu lỗi và chưa có dữ liệu. Hai hook trả `?? 0` lúc đó —
 * hiện số 0 ra là nói dối khách rằng họ hết Xu. Đang tải thì hiện skeleton.
 */
const NO_VALUE = '—'
/** Cùng cách che số của hai màn hub. */
const HIDDEN_VALUE = '••••••'
/** Icon mắt 16pt + hitSlop 14 mỗi phía = vùng chạm 44pt (Apple HIG). */
const EYE_HIT_SLOP = 14
const CARD_RADIUS = 16
/** Góc phải trên thẻ, thẳng hàng với nhãn cột (đệm 20). */
const EYE_POSITION = { position: 'absolute', top: 20, right: 20 } as const

type CardTheme = {
  /** Hai màu trùng nhau là nền đặc. */
  gradient: readonly [string, string]
  label: string
  text: string
  footerBg: string
  footerText: string
  /** Đường kẻ mảnh giữa thân và dải chân, khi dải chân cùng màu thân thẻ. */
  divider?: string
  skeleton: string
}

// Mọi màu đi từ design token — thẻ ví mang màu thương hiệu (primary). Chữ
// phụ trắng đặc: trắng mờ trên cam càng khó đọc.
// Hàm, không phải hằng: màu chính đổi theo chủ đề lễ (Noel/Tết) nên phải đọc
// lúc vẽ — hằng cấp module đóng băng màu cam.
const getCoinThemes = (): Record<'light' | 'dark', CardTheme> => ({
  light: {
    gradient: [colors.primary.light, colors.primary.dark],
    label: colors.white.light,
    text: colors.white.light,
    footerBg: hexToRgba(colors.foreground.light, 0.08),
    footerText: colors.white.light,
    skeleton: hexToRgba(colors.white.light, 0.35),
  },
  dark: {
    gradient: [colors.primary.dark, colors.primary.dark],
    label: colors.white.light,
    text: colors.white.light,
    footerBg: hexToRgba(colors.foreground.light, 0.16),
    footerText: colors.white.light,
    skeleton: hexToRgba(colors.white.light, 0.3),
  },
})

function useCoinTheme(isDark: boolean): CardTheme {
  // themeKey: chủ đề lễ bật / tắt lúc app đang mở thì tính lại màu
  const themeKey = useSeasonalThemeKey()
  return useMemo(
    () => getCoinThemes()[isDark ? 'dark' : 'light'],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- themeKey: chủ đề lễ
    [isDark, themeKey],
  )
}

/**
 * Khung chung của một thẻ: nền, thân, dải chân có `›`, và phản hồi thu nhỏ
 * khi chạm (MOTION.pressScale + SPRING_CONFIGS.press, chuẩn của repo).
 *
 * Dùng Pressable của RN chứ không NativeGesturePressable: thẻ Xu có nút mắt
 * lồng bên trong, và responder của RN cho Pressable trong cùng nhận cú chạm
 * — Tap của gesture handler ở thẻ cha sẽ bắt luôn cú chạm vào mắt.
 */
const BalanceTile = memo(function BalanceTile({
  theme,
  flex,
  onPress,
  footer,
  footerTestID,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
  children,
}: {
  theme: CardTheme
  flex: number
  onPress: () => void
  footer: string
  footerTestID?: string
  /** Gồm cả con số: nhãn này ghi đè nội dung con khi trình đọc màn hình đọc. */
  accessibilityLabel: string
  accessibilityActions?: AccessibilityActionInfo[]
  onAccessibilityAction?: (e: AccessibilityActionEvent) => void
  children: ReactNode
}) {
  // Shared value chỉ được đổi trong useEffect (cùng cách components/ui/
  // checkbox.tsx) — đổi nó trong useCallback vi phạm react-hooks/immutability.
  const [pressed, setPressed] = useState(false)
  const scale = useSharedValue(1)
  useEffect(() => {
    scale.value = withSpring(
      pressed ? MOTION.pressScale : 1,
      SPRING_CONFIGS.press,
    )
  }, [pressed, scale])
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))
  const onPressIn = useCallback(() => setPressed(true), [])
  const onPressOut = useCallback(() => setPressed(false), [])

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={{ flex }}
    >
      <Animated.View style={pressStyle}>
        <LinearGradient
          colors={theme.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: CARD_RADIUS, overflow: 'hidden' }}
        >
          <View className="px-4 pb-3 pt-3">{children}</View>
          <View
            testID={footerTestID}
            className="flex-row items-center justify-between px-4 py-3"
            style={{
              backgroundColor: theme.footerBg,
              borderTopWidth: theme.divider ? StyleSheet.hairlineWidth : 0,
              borderTopColor: theme.divider,
            }}
          >
            <Text
              className="font-sans-medium"
              style={{ fontSize: 14, color: theme.footerText }}
              numberOfLines={1}
            >
              {footer}
            </Text>
            <ChevronRight
              size={16}
              color={theme.footerText}
              strokeWidth={2.4}
            />
          </View>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  )
})

const CardLabel = memo(function CardLabel({
  children,
  color,
}: {
  children: string
  color: string
}) {
  return (
    <Text className="font-sans" style={{ fontSize: 12, color }}>
      {children}
    </Text>
  )
})

const CardNumber = memo(function CardNumber({
  value,
  unit,
  theme,
  loading,
  size = 24,
}: {
  value: string
  unit?: string
  theme: CardTheme
  loading: boolean
  /** Cỡ chữ con số — hai cột truyền cùng một cỡ để không lệch nhau. */
  size?: number
}) {
  if (loading) {
    return (
      <Skeleton
        className="mt-1 h-7 w-24 rounded-xl"
        style={{ backgroundColor: theme.skeleton }}
      />
    )
  }
  return (
    <View className="mt-1 flex-row" style={{ alignItems: 'baseline' }}>
      <Text
        className="shrink font-sans-bold"
        style={{
          fontSize: size,
          color: theme.text,
          // Chữ số cùng bề rộng: số dư đổi thì các chữ số không xô lệch nhau.
          fontVariant: ['tabular-nums'],
        }}
        numberOfLines={1}
        // Số dư dài (hàng chục triệu) không được bị cắt "…" — một con số ví
        // bị cắt rất dễ đọc nhầm. Thu nhỏ chữ cho vừa thay vì cắt.
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
      {unit ? (
        <Text
          className="ml-1 font-sans-medium"
          style={{ fontSize: 14, color: theme.label }}
        >
          {unit}
        </Text>
      ) : null}
    </View>
  )
})

// Đệm cột thẻ ví — rộng hơn thẻ cũ (góp ý trên máy: cột chật)
const COLUMN_PAD = { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 }

const SignedInBalance = memo(function SignedInBalance({
  slug,
  isDark,
  hidden,
  onToggleHidden,
}: {
  slug: string
  isDark: boolean
  hidden: boolean
  onToggleHidden: () => void
}) {
  const { t } = useTranslation('home')
  const coin = useCoinBalance()
  const points = useLoyaltyPoints(slug)
  const refetchCoin = coin.refetch
  const refetchPoints = points.refetch

  // Làm mới mỗi lần quay lại Home: refetchOnWindowFocus đang tắt toàn cục và
  // tab Home không unmount, nên không có gì khác kéo số mới về sau khi khách
  // vừa trả bằng Xu ở quầy. Bỏ lần focus đầu — lúc đó query đang tự tải.
  const isFirstFocus = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false
        return
      }
      void refetchCoin()
      void refetchPoints()
    }, [refetchCoin, refetchPoints]),
  )

  // "Lịch sử ›" mỗi cột — tạm mở hai màn hiện có (spec home-wallet-merge)
  const openCoinHistory = useCallback(() => {
    navigateNative.push('/profile/coin-hub')
  }, [])
  const openPointsHistory = useCallback(() => {
    navigateNative.push('/profile/loyalty-point-hub')
  }, [])
  const [infoOpen, setInfoOpen] = useState(false)
  const openInfo = useCallback(() => setInfoOpen(true), [])
  const closeInfo = useCallback(() => setInfoOpen(false), [])
  const retryCoin = useCallback(() => void refetchCoin(), [refetchCoin])
  const retryPoints = useCallback(() => void refetchPoints(), [refetchPoints])

  const theme = useCoinTheme(isDark)
  const EyeIcon = hidden ? EyeOff : Eye

  // Thao tác ẩn / hiện đặt trên cột (cột `accessible` gộp cây con trên iOS —
  // nút mắt lồng bên trong không focus được bằng VoiceOver)
  const a11yActions = useMemo<AccessibilityActionInfo[]>(
    () => [
      {
        name: 'toggleBalance',
        label: hidden ? t('balance.show') : t('balance.hide'),
      },
    ],
    [hidden, t],
  )
  const onA11yAction = useCallback(
    (e: AccessibilityActionEvent) => {
      if (e.nativeEvent.actionName === 'toggleBalance') onToggleHidden()
    },
    [onToggleHidden],
  )

  // Hai số cùng cỡ: số dài nhất quá 7 ký tự ("9.999.999" trở lên) thì cả
  // hai cùng xuống 18 — cột ~140pt trên iPhone 6.1" không đủ chỗ ở cỡ 24
  const longest = hidden
    ? 0
    : Math.max(
        coin.hasData ? formatPoints(coin.balance).length : 0,
        points.hasData ? formatPoints(points.totalPoints).length : 0,
      )
  const numberSize = longest > 7 ? 18 : 24

  return (
    <View className="mx-4 mt-3">
      <LinearGradient
        testID="home-wallet-card"
        colors={theme.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: CARD_RADIUS, overflow: 'hidden' }}
      >
        <View className="flex-row">
          <WalletColumn
            testID="home-wallet-coin"
            label={t('balance.coin')}
            unit={t('balance.coinUnit')}
            value={coin.balance}
            hasData={coin.hasData}
            loading={!coin.hasData && coin.isLoading}
            error={!coin.hasData && coin.isError}
            hidden={hidden}
            theme={theme}
            onPress={openCoinHistory}
            onRetry={retryCoin}
            accessibilityActions={a11yActions}
            onAccessibilityAction={onA11yAction}
            numberSize={numberSize}
          />
          <View
            style={{
              width: StyleSheet.hairlineWidth,
              marginVertical: 16,
              backgroundColor: hexToRgba(colors.white.light, 0.35),
            }}
          />
          <WalletColumn
            testID="home-wallet-points"
            label={t('balance.points')}
            unit={t('balance.pointUnit')}
            value={points.totalPoints}
            hasData={points.hasData}
            loading={!points.hasData && points.isLoading}
            error={!points.hasData && !points.isLoading}
            hidden={hidden}
            theme={theme}
            onPress={openPointsHistory}
            onRetry={retryPoints}
            accessibilityActions={a11yActions}
            onAccessibilityAction={onA11yAction}
            numberSize={numberSize}
          />
        </View>
        {/* Nút mắt ở góc thẻ, ngoài hai cột: nó che cả hai số và giao dịch
            bên dưới — nằm trong cột Xu thì dễ hiểu nhầm là chỉ che xu */}
        <Pressable
          testID="home-wallet-eye"
          onPress={onToggleHidden}
          hitSlop={EYE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={hidden ? t('balance.show') : t('balance.hide')}
          style={EYE_POSITION}
        >
          <EyeIcon size={16} color={theme.label} strokeWidth={2} />
        </Pressable>
        {/* Chân thẻ: lối mở chú thích — xu và điểm là gì, quy đổi ra sao */}
        <Pressable
          testID="home-wallet-info"
          onPress={openInfo}
          accessibilityRole="button"
          className="flex-row items-center gap-2 px-5 py-3"
          style={{ backgroundColor: theme.footerBg }}
        >
          <Info size={14} color={theme.label} strokeWidth={2.2} />
          <Text
            className="flex-1 font-sans-medium"
            style={{ fontSize: 12, color: theme.label }}
          >
            {t('balance.infoLink')}
          </Text>
          <ChevronRight size={14} color={theme.label} strokeWidth={2.4} />
        </Pressable>
      </LinearGradient>
      <WalletInfoSheet visible={infoOpen} onDismiss={closeInfo} />
    </View>
  )
})

/**
 * Một cột của thẻ ví: nhãn, con số + đơn vị. Chạm cột mở lịch sử của chính
 * con số đó. Lần tải đầu lỗi thì "—" + Thử lại riêng cột này.
 */
const WalletColumn = memo(function WalletColumn({
  testID,
  label,
  unit,
  value,
  hasData,
  loading,
  error,
  hidden,
  theme,
  onPress,
  onRetry,
  accessibilityActions,
  onAccessibilityAction,
  numberSize,
}: {
  testID: string
  label: string
  unit: string
  value: number
  hasData: boolean
  loading: boolean
  error: boolean
  hidden: boolean
  theme: CardTheme
  onPress: () => void
  onRetry: () => void
  accessibilityActions: AccessibilityActionInfo[]
  onAccessibilityAction: (e: AccessibilityActionEvent) => void
  numberSize: number
}) {
  const { t } = useTranslation('home')
  const shown = !hasData
    ? NO_VALUE
    : hidden
      ? HIDDEN_VALUE
      : formatPoints(value)
  // Trình đọc màn hình: nhãn cột ghi đè nội dung con, nên phải tự chứa con
  // số; khi số bị ẩn thì nói "đã ẩn" chứ không đọc chuỗi chấm tròn
  const a11yLabel = !hasData
    ? label
    : hidden
      ? `${label}, ${t('balance.hiddenA11y')}`
      : `${label}, ${shown} ${unit}`

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={{ flex: 1 }}
    >
      <View testID={`${testID}-body`} style={COLUMN_PAD}>
        <CardLabel color={theme.label}>{label}</CardLabel>
        <CardNumber
          value={shown}
          unit={hasData && !hidden ? unit : undefined}
          theme={theme}
          loading={loading}
          size={numberSize}
        />
        {error ? (
          <Pressable
            onPress={onRetry}
            hitSlop={8}
            accessibilityRole="button"
            className="mt-1 self-start"
          >
            <Text
              className="font-sans-medium"
              style={{ fontSize: 12, color: theme.text }}
            >
              {t('balance.retry')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  )
})

const SignInPrompt = memo(function SignInPrompt({
  isDark,
}: {
  isDark: boolean
}) {
  const { t } = useTranslation('home')
  const theme = useCoinTheme(isDark)
  const openLogin = useCallback(() => {
    navigateNative.push('/auth/login')
  }, [])

  return (
    <View className="mx-4 mt-3 flex-row">
      <BalanceTile
        theme={theme}
        flex={1}
        onPress={openLogin}
        footer={t('balance.loginAction')}
        accessibilityLabel={t('balance.loginCta')}
      >
        <Text
          className="font-sans-semibold"
          style={{ fontSize: 16, color: colors.white.light }}
        >
          {t('balance.loginCta')}
        </Text>
      </BalanceTile>
    </View>
  )
})

export const BalanceCard = memo(function BalanceCard({
  hidden,
  onToggleHidden,
}: {
  /** Ẩn số dư — Trang chủ giữ, che luôn giao dịch gần đây. */
  hidden: boolean
  onToggleHidden: () => void
}) {
  const isDark = useColorScheme() === 'dark'
  const hasUser = useUserStore((s) => !!s.userInfo)
  const slug = useUserStore((s) => s.userInfo?.slug)

  return hasUser && slug ? (
    <SignedInBalance
      slug={slug}
      isDark={isDark}
      hidden={hidden}
      onToggleHidden={onToggleHidden}
    />
  ) : (
    <SignInPrompt isDark={isDark} />
  )
})
