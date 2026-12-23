/**
 * Mục "Gói đang bán" ở "Gói của tôi". Chỉ vài gói nên map thẳng, không cần
 * FlashList.
 */
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { ChevronRight, Package } from 'lucide-react-native'
import { memo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import { ListTitle } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors, publicFileURL } from '@/constants'
import type { IServicePackageTemplate } from '@/types'
import { formatCurrency } from '@/utils/format'

export const PackageForSaleList = memo(function PackageForSaleList({
  templates,
  isDark,
}: {
  templates: IServicePackageTemplate[]
  isDark: boolean
}) {
  const { t } = useTranslation('profile')

  const open = useCallback((slug: string) => {
    router.push({
      pathname: '/profile/service-package/buy/[slug]',
      params: { slug },
    })
  }, [])

  return (
    <View>
      <ListTitle
        title={t('profile.servicePackage.buy.forSaleTitle')}
        isDark={isDark}
      />
      <View style={s.rows}>
        {templates.map((template, i) => (
          <ForSaleRow
            key={template.slug}
            template={template}
            isDark={isDark}
            onPress={open}
            testID={`package-for-sale-${i}`}
          />
        ))}
      </View>
    </View>
  )
})

const ForSaleRow = memo(function ForSaleRow({
  template,
  isDark,
  onPress,
  testID,
}: {
  template: IServicePackageTemplate
  isDark: boolean
  onPress: (slug: string) => void
  testID: string
}) {
  const { t } = useTranslation('profile')
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const { image } = template
  const uri =
    !image || /^https?:\/\//.test(image)
      ? image
      : `${publicFileURL}/${image.replace(/^\//, '')}`

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={() => onPress(template.slug)}
    >
      <View
        style={[
          s.row,
          {
            backgroundColor: isDark ? colors.card.dark : colors.card.light,
            borderColor: isDark ? colors.border.dark : colors.border.light,
          },
        ]}
      >
        <View
          style={[
            s.thumb,
            {
              backgroundColor: isDark ? colors.border.dark : colors.gray[100],
            },
          ]}
        >
          {uri ? (
            <Image source={{ uri }} style={s.image} contentFit="cover" />
          ) : (
            <Package size={24} color={colors.gray[400]} />
          )}
        </View>
        <View style={s.info}>
          <Text
            className="font-sans-semibold"
            style={[s.name, { color: textColor }]}
            numberOfLines={2}
          >
            {template.name}
          </Text>
          <Text
            className="font-sans-semibold"
            style={[s.price, { color: textColor }]}
          >
            {formatCurrency(template.price)}
          </Text>
          <Text style={[s.meta, { color: subColor }]}>
            {t('profile.servicePackage.buy.forSaleMeta', {
              quantity: template.quantity,
              unitPrice: formatCurrency(template.unitPrice),
              days: template.durationDays,
              limit: template.dailyLimit,
            })}
          </Text>
        </View>
        <ChevronRight size={18} color={subColor} />
      </View>
    </Pressable>
  )
})

const s = StyleSheet.create({
  rows: { marginHorizontal: 16, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: 64, height: 64 },
  info: { flex: 1, gap: 3 },
  name: { fontSize: 15 },
  price: { fontSize: 14 },
  meta: { fontSize: 12, lineHeight: 17 },
})
