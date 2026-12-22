/**
 * Hai nút đầu Menu: "Tất cả" | "Gói của tôi · {n} ly" — n là số ly còn thêm
 * được hôm nay (trừ ly đang có trong giỏ gói của gói này). Đang ở nguồn gói thì
 * thêm một dòng tóm tắt gói + hạn dùng. Chỉ hiện khi khách dùng được gói.
 *
 * Tự đọc giỏ ở đây (không qua màn Menu) để thêm / bớt món chỉ vẽ lại khối nhỏ
 * này, không vẽ lại cả danh sách.
 */
import { memo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { TAB_ROUTES } from '@/constants/navigation.config'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { useServicePackageUse } from '@/hooks/use-service-package-use'
import { navigateNative } from '@/lib/navigation'
import { useMenuSourceStore } from '@/stores/menu-source.store'
import { useOrderFlowStore } from '@/stores/order-flow.store'
import { lastUsableDay } from '@/utils/service-package'
import { countCups } from '@/utils/service-package-order'

/** Mở tab Menu ở nguồn "Gói của tôi" (nút trên thẻ gói). */
export function openPackageMenu() {
  useMenuSourceStore.getState().setSource('package')
  navigateNative.navigate(TAB_ROUTES.MENU)
}

export const MenuSourceTabs = memo(function MenuSourceTabs() {
  const { t } = useTranslation('menu')
  const isDark = useColorScheme() === 'dark'
  const primary = usePrimaryColor()
  const { pkg, enabled } = useServicePackageUse()
  const source = useMenuSourceStore((s) => s.source)
  const setSource = useMenuSourceStore((s) => s.setSource)
  const pkgSlug = pkg?.slug
  const cupsInCart = useOrderFlowStore((s) =>
    pkgSlug && s.orderingData?.servicePackageSlug === pkgSlug
      ? countCups(s.orderingData.orderItems ?? [])
      : 0,
  )

  const selectAll = useCallback(() => setSource('all'), [setSource])
  const selectPackage = useCallback(() => setSource('package'), [setSource])

  if (!enabled || !pkg) return null

  const remaining = Math.max(0, pkg.remainingToday - cupsInCart)
  const isPackage = source === 'package'
  const trackBg = isDark ? colors.border.dark : colors.border.light
  const allPillBg = isDark ? colors.gray[700] : colors.card.light
  const fg = isDark ? colors.foreground.dark : colors.foreground.light
  const muted = isDark
    ? colors.mutedForeground.dark
    : colors.mutedForeground.light
  const packageLabel = t('menu.sourcePackage', { count: remaining })

  return (
    <View style={s.wrap}>
      <View style={[s.track, { backgroundColor: trackBg }]}>
        <Pressable
          style={s.segment}
          onPress={selectAll}
          accessibilityRole="tab"
          accessibilityState={{ selected: !isPackage }}
        >
          <View style={[s.pill, !isPackage && { backgroundColor: allPillBg }]}>
            <Text
              className="font-sans-semibold"
              style={[s.label, { color: isPackage ? muted : fg }]}
            >
              {t('menu.sourceAll')}
            </Text>
          </View>
        </Pressable>
        <Pressable
          style={s.segment}
          onPress={selectPackage}
          accessibilityRole="tab"
          accessibilityLabel={packageLabel}
          accessibilityState={{ selected: isPackage }}
        >
          <View
            style={[s.pill, isPackage && { backgroundColor: colors.card.dark }]}
          >
            <Text
              className="font-sans-semibold"
              style={[
                s.label,
                { color: isPackage ? colors.white.light : muted },
              ]}
            >
              {t('menu.sourcePackageName')}
            </Text>
            <View style={[s.badge, { backgroundColor: primary }]}>
              <Text style={[s.badgeText, { color: colors.white.light }]}>
                {t('menu.sourcePackageCount', { count: remaining })}
              </Text>
            </View>
          </View>
        </Pressable>
      </View>

      {isPackage && (
        <View testID="menu-package-summary" style={s.summary}>
          <Text style={[s.summaryText, { color: muted }]} numberOfLines={1}>
            {t('menu.packageSummary', {
              name: pkg.name,
              left: remaining,
              remaining: pkg.remainingQuantity,
              total: pkg.quantity,
            })}
          </Text>
          <Text style={[s.summaryText, { color: muted }]}>
            {t('menu.packageExpiry', {
              date: lastUsableDay(pkg.endAt).format('DD/MM'),
            })}
          </Text>
        </View>
      )}
    </View>
  )
})

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  track: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segment: { flex: 1 },
  pill: {
    minHeight: 36,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  label: { fontSize: 14 },
  badge: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryText: { flexShrink: 1, fontSize: 12 },
})
