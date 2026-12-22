/**
 * Thẻ tóm tắt một gói: tên + trạng thái, số ly còn lại / tổng, thanh tiến độ,
 * hôm nay còn dùng (chỉ gói đang dùng), hạn dùng, giá mỗi ly, các món áp dụng.
 * Dùng ở đầu màn Gói của tôi (gói đang dùng, bấm sang chi tiết) và ở màn chi tiết.
 */
import { ChevronRight } from 'lucide-react-native'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import { statusLook } from '@/components/service-package/service-package-rows'
import { Text } from '@/components/ui/text'
import { colors, ServicePackageStatus } from '@/constants'
import type { ICustomerServicePackage } from '@/types'
import { formatCurrency } from '@/utils/format'
import {
  daysLeft,
  itemLabel,
  lastUsableDay,
  SERVICE_PACKAGE_DATE,
} from '@/utils/service-package'

export const PackageSummaryCard = memo(function PackageSummaryCard({
  pkg,
  isDark,
  onPress,
  testID,
}: {
  pkg: ICustomerServicePackage
  isDark: boolean
  /** Có thì cả thẻ bấm được (kèm mũi tên). */
  onPress?: () => void
  testID?: string
}) {
  const { t } = useTranslation('profile')
  const isActive = pkg.status === ServicePackageStatus.ACTIVE

  const fg = isDark ? colors.foreground.dark : colors.foreground.light
  const sub = isDark ? colors.gray[400] : colors.gray[500]
  const primary = isDark ? colors.primary.dark : colors.primary.light
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const track = isDark ? colors.border.dark : colors.gray[100]
  const status = statusLook(pkg.status, isDark)

  const ratio =
    pkg.quantity > 0
      ? Math.min(1, Math.max(0, pkg.remainingQuantity / pkg.quantity))
      : 0

  // Nhiều size của cùng món là nhiều dòng ở BE — gộp nhãn trùng
  const itemLabels = useMemo(
    () => [...new Set(pkg.items.map(itemLabel).filter(Boolean))],
    [pkg.items],
  )

  // Ngày dùng cuối (endAt là 00:00 ngày sau): "08/01/2027 · còn 17 ngày"
  const lastDay = lastUsableDay(pkg.endAt).format(SERVICE_PACKAGE_DATE)
  const validValue = isActive
    ? `${lastDay} · ${t('profile.servicePackage.daysLeft', {
        count: daysLeft(pkg.endAt),
      })}`
    : lastDay

  const body = (
    <>
      <View style={s.head}>
        <Text
          className="font-sans-semibold"
          style={[s.name, { color: fg }]}
          numberOfLines={2}
        >
          {pkg.name}
        </Text>
        <View style={[s.pill, { backgroundColor: `${status.color}1A` }]}>
          <Text style={[s.pillText, { color: status.color }]}>
            {t(status.labelKey)}
          </Text>
        </View>
        {onPress && <ChevronRight size={18} color={sub} />}
      </View>

      <View style={s.countRow}>
        <Text className="font-sans-bold" style={[s.count, { color: fg }]}>
          {pkg.remainingQuantity}
        </Text>
        <Text style={[s.countUnit, { color: sub }]}>
          {t('profile.servicePackage.remaining', { total: pkg.quantity })}
        </Text>
      </View>
      <View style={[s.track, { backgroundColor: track }]}>
        <View
          testID={testID ? `${testID}-progress` : undefined}
          style={[
            s.fill,
            {
              width: `${ratio * 100}%`,
              backgroundColor: isActive ? primary : sub,
            },
          ]}
        />
      </View>

      <View style={s.lines}>
        {isActive && (
          <InfoLine
            label={t('profile.servicePackage.todayLeft')}
            value={t('profile.servicePackage.todayLeftValue', {
              left: pkg.remainingToday,
              limit: pkg.dailyLimit,
            })}
            fg={fg}
            sub={sub}
          />
        )}
        <InfoLine
          label={t('profile.servicePackage.validUntil')}
          value={validValue}
          fg={fg}
          sub={sub}
        />
        <InfoLine
          label={t('profile.servicePackage.unitPrice')}
          value={formatCurrency(pkg.unitPrice)}
          fg={fg}
          sub={sub}
        />
      </View>

      {itemLabels.length > 0 && (
        <View style={s.itemsWrap}>
          <Text style={[s.itemsTitle, { color: sub }]}>
            {t('profile.servicePackage.appliesTo')}
          </Text>
          <View style={s.chips}>
            {itemLabels.map((label) => (
              <View key={label} style={[s.chip, { backgroundColor: track }]}>
                <Text style={[s.chipText, { color: fg }]}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </>
  )

  const cardStyle = [
    s.card,
    {
      backgroundColor: cardBg,
      borderColor: border,
      borderWidth: isDark ? 1 : 0,
    },
  ]
  const surfaceID = testID ? `${testID}-surface` : undefined

  // Không đưa style dạng hàm cho Pressable: NativeWind bỏ cả style đó (thẻ mất
  // nền, đệm, khoảng cách). Nền nằm ở View con, độ mờ khi bấm qua children.
  return onPress ? (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <View testID={surfaceID} style={[cardStyle, pressed && s.pressed]}>
          {body}
        </View>
      )}
    </Pressable>
  ) : (
    <View testID={testID} style={cardStyle}>
      {body}
    </View>
  )
})

function InfoLine({
  label,
  value,
  fg,
  sub,
}: {
  label: string
  value: string
  fg: string
  sub: string
}) {
  return (
    <View style={s.line}>
      <Text style={[s.lineLabel, { color: sub }]}>{label}</Text>
      <Text style={[s.lineValue, { color: fg }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, gap: 12 },
  pressed: { opacity: 0.85 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 16 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: '600' },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  count: { fontSize: 28, fontVariant: ['tabular-nums'] },
  countUnit: { fontSize: 14 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  lines: { gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  lineLabel: { fontSize: 13 },
  lineValue: { fontSize: 13, flexShrink: 1, textAlign: 'right' },
  itemsWrap: { gap: 8 },
  itemsTitle: { fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  chipText: { fontSize: 12 },
})
