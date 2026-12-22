/**
 * Home — "Đơn hàng gần đây": 3 đơn mới nhất, cùng kiểu dòng với "Giao dịch
 * gần đây" ở tab ví xu (RecentListSection). Dòng: icon loại đơn tô theo trạng
 * thái, tên món gộp, loại · giờ · ngày, tổng tiền + trạng thái.
 *
 * Đọc đúng trang đầu của màn Lịch sử đơn (orderHistoryQuery) — chung cache:
 * mở "Xem tất cả" hiện ngay, và ngược lại. Chưa đăng nhập hoặc chưa có đơn
 * thì không hiện mục.
 */
import { useFocusEffect } from '@react-navigation/native'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { ShoppingBag, Truck, Utensils } from 'lucide-react-native'
import { memo, useCallback, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useColorScheme } from 'react-native'

import { orderStatusBg } from '@/components/order-history/order-status-badge'
import {
  type RecentListRow,
  RecentListSection,
} from '@/components/ui/recent-list-section'
import {
  orderHistoryQuery,
  prefetchOrderHistory,
  useOrderHistory,
} from '@/hooks/use-order'
import { colors } from '@/constants'
import { navigateNative } from '@/lib/navigation'
import { getOrderHistoryStatus } from '@/lib/order-history-status'
import { useUserStore } from '@/stores'
import type { IOrder } from '@/types'
import { formatCurrency } from '@/utils/format'
import { isPackageInvoice } from '@/utils/service-package-order'

const MAX_ROWS = 3

const TYPE_ICON: Record<string, RecentListRow['Icon']> = {
  delivery: Truck,
  'at-table': Utensils,
}
const TYPE_LABEL_KEY: Record<string, string> = {
  'at-table': 'profile.orderType.atTable',
  'take-out': 'profile.orderType.takeOut',
  delivery: 'profile.orderType.delivery',
}

const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

function itemNames(order: IOrder): string {
  return (order.orderItems ?? [])
    .map((it) => {
      const name = capFirst(it.variant?.product?.name ?? '')
      return it.quantity > 1 ? `${name} ×${it.quantity}` : name
    })
    .filter(Boolean)
    .join(', ')
}

type Route = Parameters<typeof navigateNative.push>[0]

export const RecentOrders = memo(function RecentOrders({
  ready,
}: {
  /** Home đã chuyển màn xong — như "Khám phá thực đơn". */
  ready: boolean
}) {
  const { t } = useTranslation('home')
  const { t: tMenu } = useTranslation('menu')
  const { t: tProfile } = useTranslation('profile')
  const { t: tCommon } = useTranslation('common')
  const isDark = useColorScheme() === 'dark'
  const queryClient = useQueryClient()
  const slug = useUserStore((s) => s.userInfo?.slug)

  const query = useMemo(() => orderHistoryQuery(slug ?? '', {}), [slug])
  const { data, isPending, isError, refetch } = useOrderHistory(query, {
    enabled: ready && !!slug,
  })

  // Làm mới khi quay lại Home (Home không unmount, refetchOnWindowFocus tắt)
  // — vừa đặt đơn xong quay về là thấy. Bỏ lần focus đầu: query đang tự tải.
  const firstFocus = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false
        return
      }
      if (slug) void refetch()
    }, [slug, refetch]),
  )

  const openOrder = useCallback(
    (orderSlug: string) => navigateNative.push(`/order/${orderSlug}` as Route),
    [],
  )
  const openHistory = useCallback(() => {
    void prefetchOrderHistory(queryClient, slug)
    navigateNative.push('/profile/history' as Route)
  }, [queryClient, slug])
  const handleRetry = useCallback(() => void refetch(), [refetch])

  const orders = data?.pages[0]?.result?.items
  const rows = useMemo<RecentListRow[] | undefined>(() => {
    if (!orders) return undefined
    return orders.slice(0, MAX_ROWS).map((order) => {
      const status = getOrderHistoryStatus(order)
      const byPackage = isPackageInvoice(order)
      const color = orderStatusBg(status)
      const typeKey = TYPE_LABEL_KEY[order.type]
      const when = dayjs(order.createdAt)
      const subtitle = [
        typeKey ? tProfile(typeKey) : '',
        when.isValid() ? when.format('HH:mm · DD/MM/YYYY') : '',
      ]
        .filter(Boolean)
        .join(' · ')
      return {
        key: order.slug,
        Icon: TYPE_ICON[order.type] ?? ShoppingBag,
        title: itemNames(order) || t('recentOrders.untitled'),
        subtitle,
        value: formatCurrency(byPackage ? 0 : (order.subtotal ?? 0)),
        // Tổng tiền màu chữ thường — màu là của trạng thái
        valueColor: isDark ? colors.foreground.dark : colors.foreground.light,
        caption: byPackage
          ? `${tMenu(`order.${status}`)} · ${tMenu('paymentMethod.servicePackage')}`
          : tMenu(`order.${status}`),
        captionColor: color,
        onPress: () => openOrder(order.slug),
      }
    })
  }, [orders, t, tMenu, tProfile, isDark, openOrder])

  // Chưa đăng nhập / chưa có đơn: không có gì để nhắc lại
  if (!slug || (rows && rows.length === 0)) return null

  return (
    <RecentListSection
      title={t('recentOrders.title')}
      seeAllLabel={t('recentOrders.seeAll')}
      onSeeAll={openHistory}
      rows={rows}
      loading={isPending && !isError}
      error={isError}
      emptyText=""
      errorText={t('recentOrders.error')}
      retryLabel={tCommon('common.loadError.retry')}
      onRetry={handleRetry}
      isDark={isDark}
      testIDPrefix="recent-order"
    />
  )
})
