/**
 * Thẻ gói kiểu thẻ hội viên + khối thông tin bên dưới.
 *
 *   PackageSummaryCard  nền tối, mộc TREND chìm ở góc: tên + trạng thái, số
 *                       ly còn lại + vòng ly, đường đục lỗ, rồi các cột
 *                       (hôm nay / hạn dùng / còn mấy ngày — gói đã hết thì
 *                       hạn dùng / đã dùng).
 *   PackageInfoCard     khối trắng: giá mỗi ly, món áp dụng, dòng "Lịch sử
 *                       dùng" (khi có onHistoryPress). Màn mua ẩn dòng giá vì
 *                       thẻ xem trước đã có.
 *
 * Dùng ở đầu màn Gói của tôi (gói đang dùng, bấm sang chi tiết) và ở màn
 * chi tiết. Thẻ nền tối ở cả chế độ sáng lẫn tối.
 */
import { Image } from 'expo-image'
import { ChevronRight, CupSoda } from 'lucide-react-native'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Circle, Line } from 'react-native-svg'

import { Images } from '@/assets/images'
import { statusLook } from '@/components/service-package/service-package-rows'
import { Text } from '@/components/ui/text'
import { colors, ServicePackageStatus } from '@/constants'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import type { ICustomerServicePackage } from '@/types'
import { formatCurrency } from '@/utils/format'
import {
  daysLeft,
  itemLabel,
  lastUsableDay,
  SERVICE_PACKAGE_DATE,
} from '@/utils/service-package'

const RING_SIZE = 96
const RING_STROKE = 8
const RING_R = (RING_SIZE - RING_STROKE) / 2
const RING_C = 2 * Math.PI * RING_R
const NOTCH = 20

const CARD_BG = colors.card.dark
const CARD_TEXT = colors.white.light
const CARD_SUB = colors.gray[400]
const RING_TRACK = 'rgba(255,255,255,0.12)'
const DASH = 'rgba(255,255,255,0.16)'

/** Mộc TREND chìm tràn mép góc trên trái, như vé voucher bên web: vòng ngoài
 *  liền, vòng trong nét đứt, logo ở giữa — tô trắng vì thẻ nền tối. */
export const CardStamp = memo(function CardStamp({
  testID,
}: {
  testID?: string
}) {
  return (
    <View style={s.stamp} pointerEvents="none">
      <View style={s.stampInner}>
        <Image
          testID={testID ? `${testID}-logo` : undefined}
          source={Images.Brand.LogoIcon}
          style={s.stampLogo}
          contentFit="contain"
          tintColor={colors.white.light}
          accessible={false}
        />
      </View>
    </View>
  )
})

/** Đường đục lỗ: nét đứt vẽ bằng SVG (viền dashed một cạnh trên iOS ra nét
 *  liền), hai vết khuyết tô màu nền màn hình — như thẻ voucher. */
export const CardPerforation = memo(function CardPerforation({
  screenBg,
}: {
  screenBg: string
}) {
  return (
    <View style={s.perforation}>
      <View style={[s.notch, s.notchLeft, { backgroundColor: screenBg }]} />
      <View style={s.dashWrap}>
        <Svg height={2} width="100%">
          <Line
            x1="0"
            y1="1"
            x2="100%"
            y2="1"
            stroke={DASH}
            strokeWidth={2}
            strokeDasharray="6 5"
          />
        </Svg>
      </View>
      <View style={[s.notch, s.notchRight, { backgroundColor: screenBg }]} />
    </View>
  )
})

export const PackageSummaryCard = memo(function PackageSummaryCard({
  pkg,
  isDark,
  onPress,
  onOrderPress,
  testID,
}: {
  pkg: ICustomerServicePackage
  isDark: boolean
  /** Có thì cả thẻ bấm được. */
  onPress?: () => void
  /** Có thì gói đang dùng có nút "Đặt món bằng gói" ở cuối thẻ. */
  onOrderPress?: () => void
  testID?: string
}) {
  const { t } = useTranslation('profile')
  const primary = usePrimaryColor()
  const isActive = pkg.status === ServicePackageStatus.ACTIVE
  const accent = isActive ? primary : CARD_SUB
  // Thẻ luôn nền tối: lấy màu trạng thái bản tối
  const status = statusLook(pkg.status, true)
  // Vết khuyết tô màu nền màn hình để trông như cắt vào thẻ
  const screenBg = isDark ? colors.background.dark : colors.background.light

  const ratio =
    pkg.quantity > 0
      ? Math.min(1, Math.max(0, pkg.remainingQuantity / pkg.quantity))
      : 0
  // Ngày dùng cuối (endAt là 00:00 ngày sau)
  const lastDay = lastUsableDay(pkg.endAt).format(SERVICE_PACKAGE_DATE)

  const columns = isActive
    ? [
        {
          label: t('profile.servicePackage.todayLeft'),
          value: t('profile.servicePackage.todayLeftValue', {
            left: pkg.remainingToday,
            limit: pkg.dailyLimit,
          }),
          accent: false,
        },
        {
          label: t('profile.servicePackage.validUntil'),
          value: lastDay,
          accent: false,
        },
        {
          label: t('profile.servicePackage.timeLeft'),
          value: t('profile.servicePackage.daysLeft', {
            count: daysLeft(pkg.endAt),
          }),
          accent: true,
        },
      ]
    : [
        {
          label: t('profile.servicePackage.validUntil'),
          value: lastDay,
          accent: false,
        },
        {
          label: t('profile.servicePackage.used'),
          value: t('profile.servicePackage.usedOfTotal', {
            used: pkg.usedQuantity,
            total: pkg.quantity,
          }),
          accent: false,
        },
      ]

  const surfaceStyle = [
    s.card,
    isDark ? s.cardBorder : s.cardShadow,
    { backgroundColor: CARD_BG },
  ]
  const surfaceID = testID ? `${testID}-surface` : undefined

  const body = (
    <>
      <CardStamp testID={testID} />
      <View style={s.top}>
        <View style={s.head}>
          <Text
            className="font-sans-bold"
            style={[s.name, { color: CARD_TEXT }]}
            numberOfLines={2}
          >
            {pkg.name}
          </Text>
          <View style={[s.pill, { backgroundColor: `${status.color}24` }]}>
            <View style={[s.pillDot, { backgroundColor: status.color }]} />
            <Text style={[s.pillText, { color: status.color }]}>
              {t(status.labelKey)}
            </Text>
          </View>
        </View>

        <View style={s.countRow}>
          <View style={s.countCol}>
            <View style={s.countLine}>
              <Text
                className="font-sans-bold"
                style={[s.count, { color: CARD_TEXT }]}
              >
                {pkg.remainingQuantity}
              </Text>
              <Text style={[s.countUnit, { color: CARD_SUB }]}>
                {t('profile.servicePackage.remaining', { total: pkg.quantity })}
              </Text>
            </View>
            <Text style={[s.countCaption, { color: CARD_SUB }]}>
              {t('profile.servicePackage.remainingCaption')}
            </Text>
          </View>
          <View style={s.ring}>
            <Svg width={RING_SIZE} height={RING_SIZE}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                stroke={RING_TRACK}
                strokeWidth={RING_STROKE}
                fill="none"
              />
              <Circle
                testID={testID ? `${testID}-ring` : undefined}
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                stroke={accent}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={`${RING_C} ${RING_C}`}
                strokeDashoffset={RING_C * (1 - ratio)}
                fill="none"
                transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
              />
            </Svg>
            <View style={s.ringIcon}>
              <CupSoda size={24} color={accent} />
            </View>
          </View>
        </View>
      </View>

      <CardPerforation screenBg={screenBg} />

      <View style={s.columns}>
        {columns.map((col) => (
          <View key={col.label} style={s.column}>
            <Text style={[s.colLabel, { color: CARD_SUB }]}>{col.label}</Text>
            <Text
              className="font-sans-semibold"
              style={[s.colValue, { color: col.accent ? accent : CARD_TEXT }]}
              numberOfLines={1}
            >
              {col.value}
            </Text>
          </View>
        ))}
      </View>

      {isActive && onOrderPress && (
        <View style={s.orderWrap}>
          {pkg.remainingToday > 0 ? (
            <Pressable onPress={onOrderPress} accessibilityRole="button">
              {({ pressed }) => (
                <View
                  style={[
                    s.orderButton,
                    { backgroundColor: primary },
                    pressed && s.pressed,
                  ]}
                >
                  <Text
                    className="font-sans-semibold"
                    style={[s.orderText, { color: colors.white.light }]}
                  >
                    {t('profile.servicePackage.orderWithPackage')}
                  </Text>
                </View>
              )}
            </Pressable>
          ) : (
            <Text style={[s.usedUpText, { color: CARD_SUB }]}>
              {t('profile.servicePackage.usedUpToday')}
            </Text>
          )}
        </View>
      )}
    </>
  )

  // Không đưa style dạng hàm cho Pressable: NativeWind bỏ cả style đó (thẻ mất
  // nền, đệm, khoảng cách). Nền nằm ở View con, độ mờ khi bấm qua children.
  return onPress ? (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <View testID={surfaceID} style={[surfaceStyle, pressed && s.pressed]}>
          {body}
        </View>
      )}
    </Pressable>
  ) : (
    <View testID={testID} style={surfaceStyle}>
      {body}
    </View>
  )
})

export const PackageInfoCard = memo(function PackageInfoCard({
  pkg,
  isDark,
  onHistoryPress,
  showUnitPrice = true,
  loading = false,
}: {
  pkg: Pick<ICustomerServicePackage, 'unitPrice' | 'items'>
  isDark: boolean
  showUnitPrice?: boolean
  /** Khung chờ: giữ dáng viên món, ẩn chữ. */
  loading?: boolean
  /** Có thì thêm dòng "Lịch sử dùng" ở cuối khối. */
  onHistoryPress?: () => void
}) {
  const { t } = useTranslation('profile')
  const fg = isDark ? colors.foreground.dark : colors.foreground.light
  const sub = isDark ? colors.gray[400] : colors.gray[500]
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const chipBg = isDark ? colors.border.dark : colors.background.light
  const sep = isDark ? colors.separator.dark : colors.separator.light

  // Nhiều size của cùng món là nhiều dòng ở BE — gộp nhãn trùng
  const itemLabels = useMemo(
    () => [...new Set(pkg.items.map(itemLabel).filter(Boolean))],
    [pkg.items],
  )

  if (!showUnitPrice && !itemLabels.length && !onHistoryPress) return null

  return (
    <View
      style={[
        s.info,
        {
          backgroundColor: cardBg,
          borderColor: border,
          borderWidth: isDark ? 1 : 0,
        },
      ]}
    >
      {showUnitPrice && (
        <View style={s.infoRow}>
          <Text style={[s.infoLabel, { color: sub }]}>
            {t('profile.servicePackage.unitPrice')}
          </Text>
          <Text
            className="font-sans-semibold"
            style={[s.infoValue, { color: fg }]}
          >
            {formatCurrency(pkg.unitPrice)}
          </Text>
        </View>
      )}

      {itemLabels.length > 0 && (
        <>
          {showUnitPrice && <View style={[s.sep, { backgroundColor: sep }]} />}
          <View style={s.itemsWrap}>
            <Text style={[s.infoLabel, { color: sub }]}>
              {t('profile.servicePackage.appliesTo')}
            </Text>
            <View style={s.chips}>
              {itemLabels.map((label) => (
                <View key={label} style={[s.chip, { backgroundColor: chipBg }]}>
                  <Text
                    style={[
                      s.chipText,
                      { color: loading ? 'transparent' : fg },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </>
      )}

      {onHistoryPress && (
        <>
          <View style={[s.sep, { backgroundColor: sep }]} />
          <Pressable
            onPress={onHistoryPress}
            accessibilityRole="button"
            style={s.historyRow}
          >
            <Text style={[s.historyText, { color: fg }]}>
              {t('profile.servicePackage.usageHistory')}
            </Text>
            <ChevronRight size={18} color={sub} />
          </Pressable>
        </>
      )}
    </View>
  )
})

const s = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden' },
  cardShadow: {
    // Ghi rõ 0: đổi tối → sáng mà bỏ trống, Android nhận NaN và cắt mất cả
    // nội dung thẻ (overflow hidden)
    borderWidth: 0,
    shadowColor: colors.gray[900],
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  cardBorder: { borderWidth: 1, borderColor: colors.border.dark },
  pressed: { opacity: 0.85 },
  stamp: {
    position: 'absolute',
    top: -40,
    left: -32,
    width: 208,
    height: 208,
    borderRadius: 104,
    borderWidth: 4,
    borderColor: colors.white.light,
    opacity: 0.08,
    transform: [{ rotate: '-15deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampInner: {
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.white.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampLogo: { width: 160, height: 160 },
  top: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontSize: 22 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 12, fontWeight: '600' },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  countCol: { flex: 1, gap: 4 },
  countLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  count: { fontSize: 64, lineHeight: 70, fontVariant: ['tabular-nums'] },
  countUnit: { fontSize: 16 },
  countCaption: { fontSize: 14 },
  ring: { width: RING_SIZE, height: RING_SIZE },
  ringIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  perforation: { flexDirection: 'row', alignItems: 'center', height: NOTCH },
  notch: { width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2 },
  // Nửa vết khuyết thò ra ngoài mép thẻ, nên lề âm bằng nửa đường kính
  notchLeft: { marginLeft: -NOTCH / 2 },
  notchRight: { marginRight: -NOTCH / 2 },
  dashWrap: { flex: 1, marginHorizontal: 10 },
  columns: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 20,
  },
  column: { flex: 1, gap: 4 },
  orderWrap: { paddingHorizontal: 20, paddingBottom: 20 },
  orderButton: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  orderText: { fontSize: 15 },
  usedUpText: { fontSize: 14, textAlign: 'center', paddingVertical: 4 },
  colLabel: { fontSize: 12 },
  colValue: { fontSize: 15 },
  info: { borderRadius: 16 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  infoLabel: { fontSize: 14 },
  infoValue: { fontSize: 15 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  itemsWrap: { gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '500' },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  historyText: { fontSize: 15, fontWeight: '500' },
})
