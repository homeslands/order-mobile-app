/**
 * Hai cách tặng ngang hàng (spec 5.3): Gửi vào ví người nhận (GIFT) / Gửi mã
 * thẻ (BUY) — mỗi cách một câu nói rõ xu đi đâu. Cách bị khoá theo cờ BE hiện
 * mờ + "Tạm ngưng", không ẩn.
 */
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import type { GiftMethod } from '@/utils/buy-summary'

interface GiftMethodSwitchProps {
  value: GiftMethod
  onChange: (method: GiftMethod) => void
  locked: Record<GiftMethod, boolean>
  primaryColor: string
}

const OPTIONS: { id: GiftMethod; title: string; desc: string }[] = [
  { id: 'wallet', title: 'buy.methodWallet', desc: 'buy.methodWalletDesc' },
  { id: 'code', title: 'buy.methodCode', desc: 'buy.methodCodeDesc' },
]

export const GiftMethodSwitch = memo(function GiftMethodSwitch({
  value,
  onChange,
  locked,
  primaryColor,
}: GiftMethodSwitchProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  return (
    <View style={s.wrap}>
      {OPTIONS.map((o) => {
        const active = value === o.id
        const isLocked = locked[o.id]
        return (
          <TouchableOpacity
            key={o.id}
            testID={`method-${o.id}`}
            onPress={() => {
              if (!isLocked && !active) onChange(o.id)
            }}
            disabled={isLocked}
            activeOpacity={0.7}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, disabled: isLocked }}
            style={[
              s.option,
              {
                backgroundColor: active ? `${primaryColor}14` : cardBg,
                borderColor: active ? primaryColor : border,
              },
              isLocked && s.locked,
            ]}
          >
            <View
              style={[
                s.radio,
                { borderColor: active ? primaryColor : subColor },
              ]}
            >
              {active && (
                <View style={[s.radioDot, { backgroundColor: primaryColor }]} />
              )}
            </View>
            <View style={s.body}>
              <View style={s.titleRow}>
                <Text
                  className="font-sans-semibold"
                  style={[s.title, { color: textColor }]}
                >
                  {t(o.title)}
                </Text>
                {isLocked && (
                  <Text style={[s.lockedText, { color: subColor }]}>
                    {t('buy.locked')}
                  </Text>
                )}
              </View>
              <Text style={[s.desc, { color: subColor }]}>{t(o.desc)}</Text>
            </View>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const s = StyleSheet.create({
  wrap: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
  },
  locked: { opacity: 0.5 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15 },
  lockedText: { fontSize: 12 },
  desc: { fontSize: 13, lineHeight: 18 },
})
