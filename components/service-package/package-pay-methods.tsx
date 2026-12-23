/**
 * Chọn cách trả gói: xu hoặc chuyển khoản QR. Dùng ở màn mua gói và màn đơn
 * đang chờ thanh toán.
 *
 * Chưa có số dư thì không coi là 0: không tính "Thiếu", chưa cho chọn xu.
 */
import { Check } from 'lucide-react-native'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import type { ServicePackageBuyMethod } from '@/types'
import { formatPoints } from '@/utils/format'

export const PackagePayMethods = memo(function PackagePayMethods({
  method,
  onPick,
  price,
  balance,
  isBalanceError,
  disabled,
  primaryColor,
}: {
  /** `null`: chưa chọn gì (khung chờ). */
  method: ServicePackageBuyMethod | null
  onPick: (method: ServicePackageBuyMethod) => void
  price: number
  /** `undefined` khi chưa biết số dư. */
  balance: number | undefined
  isBalanceError: boolean
  disabled: boolean
  primaryColor: string
}) {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const canUseXu = balance !== undefined && balance >= price

  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light

  const xuDetail =
    balance === undefined ? (
      isBalanceError ? (
        <Text style={[s.sub, { color: subColor }]}>—</Text>
      ) : (
        <ActivityIndicator
          testID="xu-balance-loading"
          size="small"
          color={subColor}
          style={s.loading}
        />
      )
    ) : (
      <>
        <Text style={[s.sub, { color: subColor }]}>
          {t('profile.servicePackage.buy.xuBalance', {
            value: formatPoints(balance),
          })}
        </Text>
        {!canUseXu && (
          <Text
            style={[
              s.sub,
              {
                color: isDark
                  ? colors.destructive.dark
                  : colors.destructive.light,
              },
            ]}
          >
            {t('profile.servicePackage.buy.xuShort', {
              value: formatPoints(price - balance),
            })}
          </Text>
        )}
      </>
    )

  const row = (
    value: ServicePackageBuyMethod,
    label: string,
    detail?: React.ReactNode,
  ) => {
    const isSelected = method === value
    const unavailable = value === 'point' && !canUseXu
    const rowDisabled = unavailable || disabled
    return (
      <Pressable
        testID={`method-${value}`}
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected, disabled: rowDisabled }}
        disabled={rowDisabled}
        onPress={() => onPick(value)}
      >
        <View
          style={[
            s.row,
            {
              backgroundColor: cardBg,
              borderColor: isSelected ? primaryColor : border,
            },
            unavailable && s.dimmed,
          ]}
        >
          <View style={s.text}>
            <Text style={[s.label, { color: textColor }]}>{label}</Text>
            {detail}
          </View>
          {isSelected && <Check size={20} color={primaryColor} />}
        </View>
      </Pressable>
    )
  }

  return (
    <View style={s.wrap}>
      <Text style={[s.title, { color: textColor }]}>
        {t('profile.servicePackage.buy.methodTitle')}
      </Text>
      {row('point', t('profile.servicePackage.buy.methodXu'), xuDetail)}
      {row('bank-transfer', t('profile.servicePackage.buy.methodQr'))}
    </View>
  )
})

const s = StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontSize: 15, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
  label: { fontSize: 15, fontWeight: '600' },
  sub: { fontSize: 13 },
  loading: { alignSelf: 'flex-start' },
  dimmed: { opacity: 0.5 },
})
