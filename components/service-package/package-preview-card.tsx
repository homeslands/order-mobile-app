/**
 * Thẻ xem trước gói đang bán, cùng dáng thẻ hội viên (PackageSummaryCard) nhưng
 * lấy từ gói mẫu hoặc đơn mua chờ: chưa mua nên không có số ly còn lại hay ngày
 * hết hạn.
 */
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'

import {
  CardPerforation,
  CardStamp,
} from '@/components/service-package/package-summary-card'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import type { IServicePackageTemplate } from '@/types'
import { formatCurrency } from '@/utils/format'

const CARD_TEXT = colors.white.light
const CARD_SUB = colors.gray[400]

export const PackagePreviewCard = memo(function PackagePreviewCard({
  template,
  isDark,
  statusLabel,
  loading = false,
}: {
  template: Pick<
    IServicePackageTemplate,
    'name' | 'unitPrice' | 'quantity' | 'durationDays' | 'dailyLimit'
  >
  isDark: boolean
  /** Mặc định "Chưa mua". */
  statusLabel?: string
  /** Khung chờ: cùng bố cục, giá trị chưa có thì che thành vạch xám. */
  loading?: boolean
}) {
  const { t } = useTranslation('profile')
  const ghost = loading && s.ghost
  const columns = [
    {
      label: t('profile.servicePackage.unitPrice'),
      value: formatCurrency(template.unitPrice),
    },
    {
      label: t('profile.servicePackage.buy.duration'),
      value: t('profile.servicePackage.daysLeft', {
        count: template.durationDays,
      }),
    },
    {
      label: t('profile.servicePackage.buy.dailyLimit'),
      value: t('profile.servicePackage.buy.cups', {
        count: template.dailyLimit,
      }),
    },
  ]

  return (
    <View style={[s.card, isDark ? s.cardBorder : s.cardShadow]}>
      <CardStamp />
      <View style={s.top}>
        <View style={s.head}>
          <Text
            className="font-sans-bold"
            style={[s.name, ghost, loading && s.ghostName]}
            numberOfLines={2}
          >
            {template.name}
          </Text>
          <View style={s.pill}>
            <Text style={s.pillText}>
              {statusLabel ?? t('profile.servicePackage.buy.notPurchased')}
            </Text>
          </View>
        </View>
        <View>
          <View style={s.countLine}>
            <Text className="font-sans-bold" style={[s.count, ghost]}>
              {template.quantity}
            </Text>
            <Text style={s.countUnit}>
              {t('profile.servicePackage.buy.cupsUnit')}
            </Text>
          </View>
          <Text style={s.countCaption}>
            {t('profile.servicePackage.buy.cupsCaption')}
          </Text>
        </View>
      </View>
      <CardPerforation
        screenBg={isDark ? colors.background.dark : colors.background.light}
      />
      <View style={s.columns}>
        {columns.map((col) => (
          <View key={col.label} style={s.column}>
            <Text style={s.colLabel}>{col.label}</Text>
            <Text
              className="font-sans-semibold"
              style={[s.colValue, ghost]}
              numberOfLines={1}
            >
              {col.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
})

const s = StyleSheet.create({
  card: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.card.dark,
  },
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
  top: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontSize: 22, color: CARD_TEXT },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CARD_SUB,
  },
  pillText: { fontSize: 12, fontWeight: '600', color: CARD_SUB },
  countLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  count: {
    fontSize: 64,
    lineHeight: 70,
    fontVariant: ['tabular-nums'],
    color: CARD_TEXT,
  },
  countUnit: { fontSize: 16, color: CARD_SUB },
  countCaption: { fontSize: 14, color: CARD_SUB },
  columns: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 20,
  },
  column: { flex: 1, gap: 4 },
  colLabel: { fontSize: 12, color: CARD_SUB },
  colValue: { fontSize: 15, color: CARD_TEXT },
  ghost: {
    color: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 6,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  ghostName: { flex: 0, marginRight: 'auto' },
})
