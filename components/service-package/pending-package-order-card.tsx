/**
 * Đơn mua gói đang chờ thanh toán, hiện ở "Gói của tôi": thanh toán tiếp hoặc
 * huỷ đơn.
 */
import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { memo, useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import { ConfirmationDialog } from '@/components/dialog/confirmation-dialog'
import { Text } from '@/components/ui/text'
import { colors, QUERYKEY } from '@/constants'
import { usePrimaryColor } from '@/hooks/use-primary-color'
import { cancelUnpaidPackageOrder } from '@/lib/service-package-buy'
import type { IServicePackageOrder } from '@/types'
import { formatCurrency } from '@/utils/format'
import { showToast } from '@/utils/toast'

export const PendingPackageOrderCard = memo(function PendingPackageOrderCard({
  order,
  isDark,
  onCancelFailed,
}: {
  order: IServicePackageOrder
  isDark: boolean
  onCancelFailed: () => void
}) {
  const { t } = useTranslation('profile')
  const primaryColor = usePrimaryColor()
  const queryClient = useQueryClient()

  const openOrder = useCallback(() => {
    router.push({
      pathname: '/profile/service-package/order/[slug]',
      params: { slug: order.slug },
    })
  }, [order.slug])

  const [confirmOpen, setConfirmOpen] = useState(false)
  const cancellingRef = useRef(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const handleCancel = useCallback(async () => {
    setConfirmOpen(false)
    if (cancellingRef.current) return
    cancellingRef.current = true
    setIsCancelling(true)
    const result = await cancelUnpaidPackageOrder(order.slug, queryClient)
    if (result === 'failed') onCancelFailed()
    else {
      if (result === 'received') {
        showToast(t('profile.servicePackage.buy.paymentReceived'), 'info')
      }
      // Giữ khoá tới khi tải lại xong: thẻ còn đó thì không huỷ lần hai
      await queryClient.invalidateQueries({
        queryKey: [QUERYKEY.servicePackages],
      })
    }
    cancellingRef.current = false
    setIsCancelling(false)
  }, [order.slug, queryClient, onCancelFailed, t])

  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const danger = isDark ? colors.destructive.dark : colors.destructive.light

  return (
    <View
      style={[
        s.card,
        {
          backgroundColor: isDark ? colors.card.dark : colors.card.light,
          borderColor: isDark ? colors.border.dark : colors.border.light,
        },
      ]}
    >
      <View style={s.text}>
        <Text
          className="font-sans-semibold"
          style={[s.title, { color: textColor }]}
        >
          {t('profile.servicePackage.buy.pendingTitle')}
        </Text>
        <Text style={[s.sub, { color: subColor }]}>
          {order.servicePackageName} · {formatCurrency(order.price)}
        </Text>
      </View>
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isCancelling }}
          disabled={isCancelling}
          onPress={() => setConfirmOpen(true)}
        >
          <View
            style={[
              s.button,
              { borderColor: danger },
              isCancelling && s.dimmed,
            ]}
          >
            <Text
              className="font-sans-semibold"
              style={[s.buttonText, { color: danger }]}
            >
              {t('profile.servicePackage.buy.cancelOrder')}
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isCancelling }}
          disabled={isCancelling}
          style={s.pay}
          onPress={openOrder}
        >
          <View
            style={[
              s.button,
              { borderColor: primaryColor, backgroundColor: primaryColor },
              isCancelling && s.dimmed,
            ]}
          >
            <Text
              className="font-sans-semibold"
              style={[s.buttonText, { color: colors.white.light }]}
            >
              {t('profile.servicePackage.buy.payContinue')}
            </Text>
          </View>
        </Pressable>
      </View>
      <ConfirmationDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('profile.servicePackage.buy.cancelTitle')}
        description={t('profile.servicePackage.buy.cancelDescription')}
        confirmLabel={t('profile.servicePackage.buy.cancelConfirm')}
        cancelLabel={t('profile.servicePackage.buy.cancelKeep')}
        onConfirm={() => void handleCancel()}
      />
    </View>
  )
})

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  text: { gap: 4 },
  title: { fontSize: 15 },
  sub: { fontSize: 13 },
  actions: { flexDirection: 'row', gap: 10 },
  pay: { flex: 1 },
  dimmed: { opacity: 0.5 },
  button: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 14 },
})
