/**
 * Khung chờ của màn mua gói và màn đơn mua chờ: chính các khối thật, giá trị
 * chưa có thì che đi — nên dữ liệu về không làm lệch bố cục.
 */
import { memo } from 'react'
import { StyleSheet, View } from 'react-native'

import { PackagePayMethods } from '@/components/service-package/package-pay-methods'
import { PackagePreviewCard } from '@/components/service-package/package-preview-card'
import { PackageInfoCard } from '@/components/service-package/package-summary-card'

/** Chỉ để lấy kích thước chữ, không hiện ra. */
const PLACEHOLDER = {
  name: 'Gói cà phê 30 ngày',
  unitPrice: 25000,
  quantity: 30,
  durationDays: 30,
  dailyLimit: 2,
  items: ['Cà phê sữa', 'Cà phê đen', 'Bạc xỉu'].map((name) => ({
    slug: name,
    product: { slug: name, name },
  })),
}
const noop = () => {}

export const PackageBuySkeleton = memo(function PackageBuySkeleton({
  isDark,
  primaryColor,
  statusLabel,
}: {
  isDark: boolean
  primaryColor: string
  statusLabel?: string
}) {
  return (
    <View
      testID="package-buy-skeleton"
      style={s.wrap}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <PackagePreviewCard
        template={PLACEHOLDER}
        isDark={isDark}
        statusLabel={statusLabel}
        loading
      />
      <PackageInfoCard
        pkg={PLACEHOLDER}
        isDark={isDark}
        showUnitPrice={false}
        loading
      />
      <PackagePayMethods
        method={null}
        onPick={noop}
        price={0}
        balance={undefined}
        isBalanceError={false}
        disabled
        primaryColor={primaryColor}
      />
    </View>
  )
})

const s = StyleSheet.create({ wrap: { gap: 16 } })
