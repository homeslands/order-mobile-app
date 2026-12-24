/**
 * Khối "Bạn chưa có gói nào" ở "Gói của tôi", kèm nút sang màn Mua gói. Cờ bán
 * khoá thì không có nút, chỉ nhắc mua tại quầy.
 */
import { router } from 'expo-router'
import { Package } from 'lucide-react-native'
import { memo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { hexToRgba } from '@/lib/utils'

export const NoPackageCard = memo(function NoPackageCard({
  hasPast,
  saleLocked,
  isDark,
}: {
  /** Từng có gói, nay đã hết hạn / dùng hết. */
  hasPast: boolean
  saleLocked: boolean
  isDark: boolean
}) {
  const { t } = useTranslation('profile')
  const primaryColor = usePrimaryColor()
  const openShop = useCallback(
    () => router.push('/profile/service-package/buy'),
    [],
  )

  return (
    <View
      testID="service-package-empty"
      style={[
        s.card,
        {
          backgroundColor: isDark ? colors.card.dark : colors.card.light,
          borderColor: isDark ? colors.border.dark : colors.border.light,
        },
      ]}
    >
      <View
        style={[s.icon, { backgroundColor: hexToRgba(primaryColor, 0.12) }]}
      >
        <Package size={36} color={primaryColor} />
      </View>
      <Text
        className="font-sans-bold"
        style={[
          s.title,
          { color: isDark ? colors.gray[50] : colors.gray[900] },
        ]}
      >
        {t(
          hasPast
            ? 'profile.servicePackage.noActiveTitle'
            : 'profile.servicePackage.emptyTitle',
        )}
      </Text>
      <Text
        style={[
          s.hint,
          { color: isDark ? colors.gray[400] : colors.gray[500] },
        ]}
      >
        {t(
          saleLocked
            ? 'profile.servicePackage.emptyHint'
            : 'profile.servicePackage.emptyBuyHint',
        )}
      </Text>
      {!saleLocked && (
        <Pressable
          testID="open-package-shop"
          accessibilityRole="button"
          onPress={openShop}
          style={s.buttonWrap}
        >
          <View style={[s.button, { backgroundColor: primaryColor }]}>
            <Text className="font-sans-semibold" style={s.buttonText}>
              {t('profile.servicePackage.buy.detailTitle')}
            </Text>
          </View>
        </Pressable>
      )}
    </View>
  )
})

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    paddingHorizontal: 24,
    paddingVertical: 28,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 17, textAlign: 'center' },
  hint: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  buttonWrap: { alignSelf: 'stretch', marginTop: 12 },
  button: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 15, color: colors.white.light },
})
