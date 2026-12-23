/**
 * Danh sách "Gói đang bán" ở màn Mua gói. Chỉ vài gói nên map thẳng, không cần
 * FlashList. Mỗi thẻ: ảnh sát viền + tên + giá, rồi một hàng bốn thông số.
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
import { usePrimaryColor } from '@/hooks/use-primary-color'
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
  const primaryColor = usePrimaryColor()
  const { image } = template
  const uri =
    !image || /^https?:\/\//.test(image)
      ? image
      : `${publicFileURL}/${image.replace(/^\//, '')}`

  const specs = [
    {
      label: t('profile.servicePackage.buy.specCups'),
      value: t('profile.servicePackage.buy.cups', { count: template.quantity }),
    },
    {
      label: t('profile.servicePackage.buy.specUnitPrice'),
      value: formatCurrency(template.unitPrice),
    },
    {
      label: t('profile.servicePackage.buy.duration'),
      value: t('profile.servicePackage.daysLeft', {
        count: template.durationDays,
      }),
    },
    {
      label: t('profile.servicePackage.buy.specPerDay'),
      value: t('profile.servicePackage.buy.cups', {
        count: template.dailyLimit,
      }),
    },
  ]

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={() => onPress(template.slug)}
    >
      <View
        style={[
          s.card,
          {
            backgroundColor: isDark ? colors.card.dark : colors.card.light,
            borderColor: isDark ? colors.border.dark : colors.border.light,
          },
        ]}
      >
        <View style={s.top}>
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
              <Package size={32} color={colors.gray[400]} />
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
              className="font-sans-bold"
              style={[s.price, { color: primaryColor }]}
              numberOfLines={1}
            >
              {formatCurrency(template.price)}
            </Text>
          </View>
          <View style={s.chevron}>
            <ChevronRight size={18} color={subColor} />
          </View>
        </View>
        <View
          style={[
            s.specs,
            {
              borderTopColor: isDark
                ? colors.separator.dark
                : colors.separator.light,
            },
          ]}
        >
          {specs.map((spec) => (
            <View key={spec.label} style={s.spec}>
              <Text
                style={[s.specLabel, { color: subColor }]}
                numberOfLines={1}
              >
                {spec.label}
              </Text>
              <Text
                className="font-sans-semibold"
                style={[s.specValue, { color: textColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {spec.value}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Pressable>
  )
})

const THUMB = 92

const s = StyleSheet.create({
  rows: { marginHorizontal: 16, gap: 12 },
  card: { padding: 6, borderRadius: 18, borderWidth: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 8,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: 13,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: THUMB, height: THUMB },
  info: { flex: 1, gap: 6 },
  // Mũi tên ở góc trên phải thẻ, không canh giữa theo ảnh
  chevron: { alignSelf: 'flex-start', marginTop: 6 },
  name: { fontSize: 16, lineHeight: 22 },
  price: { fontSize: 18 },
  specs: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    marginHorizontal: 6,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  spec: { flex: 1, gap: 2 },
  specLabel: { fontSize: 11 },
  specValue: { fontSize: 13 },
})
