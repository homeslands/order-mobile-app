import { QueryErrorState } from '@/components/ui/query-error-state'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { CountdownBadge } from '@/components/order/countdown-badge'
import {
  useFocusEffect,
  useNavigation,
  usePreventRemove,
} from '@react-navigation/native'
import { Image as ExpoImage } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { ShoppingCartIcon } from 'lucide-react-native'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { colors, SPRING_CONFIGS, TAB_ROUTES } from '@/constants'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { useOrderBySlug, useRunAfterTransition } from '@/hooks'
import { navigateNative, useGpuWarmup } from '@/lib/navigation'
import { useBranchStore, useOrderFlowStore, useUserStore } from '@/stores'
import { useUpdateOrderSubmitStore } from '@/stores/update-order-submit.store'
import { OrderStatus } from '@/types'
import { hexToRgba } from '@/lib/utils'
import { showErrorToastMessage } from '@/utils'

import UpdateOrderContentNative from './components/update-order-content-native'
import UpdateOrderFooter from './components/update-order-footer'
import UpdateOrderMenus from './components/update-order-menus'
import UpdateOrderSkeleton from './components/update-order-skeleton'
import { Text } from '@/components/ui/text'

export default function UpdateOrderScreen() {
  useGpuWarmup()
  const { t } = useTranslation('menu')
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const isDark = useColorScheme() === 'dark'
  const primaryColor = isDark ? colors.primary.dark : colors.primary.light
  const screenBg = isDark ? colors.background.dark : colors.background.light
  const insets = useSafeAreaInsets()

  const [allowFetch, setAllowFetch] = useState(false)
  const [isExpired, setIsExpired] = useState(false)
  const [isDataLoaded, setIsDataLoaded] = useState(false)
  const [activeTab, setActiveTab] = useState<'order' | 'menu'>('order')
  // Tab Thêm món chỉ dựng ở lần mở đầu, sau đó giữ lại — trước mỗi lần đổi
  // tab là dựng lại cả danh sách / menu từ đầu, mất vị trí cuộn
  const [menuVisited, setMenuVisited] = useState(false)
  // Guard: prevent concurrent poll requests if network is slow
  const isFetchingRef = React.useRef(false)
  // App tự rời màn (không do khách) — bỏ qua hộp hỏi "Bỏ thay đổi?"
  const allowLeaveRef = React.useRef(false)

  // Tải ngay khi mở — dữ liệu đã tải sẵn ở Chi tiết đơn dùng được luôn; chỉ
  // phần dựng bản nháp / render chờ hiệu ứng chuyển màn xong
  const {
    data: orderResponse,
    isPending,
    isError,
    refetch: refetchOrder,
  } = useOrderBySlug(slug)
  const order = orderResponse?.result
  const initializeUpdating = useOrderFlowStore((s) => s.initializeUpdating)
  const clearUpdatingData = useOrderFlowStore((s) => s.clearUpdatingData)
  // Bản nháp có thể còn của đơn mở trước (lưu xuống máy) — chỉ dùng khi đúng
  // là của đơn này
  const draftSlug = useOrderFlowStore(
    (s) => s.updatingData?.originalOrder?.slug,
  )
  const isSubmitting = useUpdateOrderSubmitStore((s) => s.isSubmitting)

  // Rời màn (back, hết hạn, sang thanh toán) thì xoá bản nháp — để lại thì
  // lần mở đơn khác có thể hiện / gửi nhầm bản nháp này, và giỏ kẹt ở bước sửa
  // đơn (badge 0).
  useEffect(() => {
    return () => clearUpdatingData()
  }, [clearUpdatingData])

  const branchFromOrder =
    typeof order?.branch === 'string'
      ? order.branch
      : (order?.branch as unknown as { slug?: string })?.slug
  const branchFromStore = useBranchStore((s) => s.branch?.slug)
  const userBranch = useUserStore((s) => s.userInfo?.branch?.slug)
  const branchSlug = branchFromOrder || branchFromStore || userBranch || ''

  // Shell-first: delay fetch until after transition
  useRunAfterTransition(() => setAllowFetch(true), [])

  // Clear image memory cache on blur (menu grid images)
  useFocusEffect(
    useCallback(() => {
      return () => {
        queueMicrotask(() => ExpoImage.clearMemoryCache())
      }
    }, []),
  )

  // Init updating data when order is valid
  useEffect(() => {
    if (!order || !slug || !allowFetch || isExpired) return
    const isValidOrder =
      order.slug && order.orderItems && order.orderItems.length > 0
    if (isValidOrder && !isDataLoaded) {
      const run = () => {
        try {
          initializeUpdating(order)
          queueMicrotask(() => setIsDataLoaded(true))
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error('❌ Update Order: Failed to initialize:', error)
        }
      }
      requestAnimationFrame(run)
    }
  }, [order, slug, allowFetch, isDataLoaded, isExpired, initializeUpdating])

  // Polling when order is PENDING — guard prevents concurrent requests if network is slow.
  // Keep refetchOrder in a ref: react-query may return a new function reference per render,
  // which would otherwise tear down + recreate the interval each time.
  const refetchOrderRef = React.useRef(refetchOrder)
  useEffect(() => {
    refetchOrderRef.current = refetchOrder
  }, [refetchOrder])

  const isOrderPending = order?.status === OrderStatus.PENDING
  useEffect(() => {
    if (!isOrderPending || !isDataLoaded || isExpired || isSubmitting) return
    const interval = setInterval(async () => {
      if (isFetchingRef.current) return
      isFetchingRef.current = true
      try {
        const { data } = await refetchOrderRef.current()
        const updated = data?.result
        if (updated && updated.status !== OrderStatus.PENDING) {
          // Đơn đã được trả / huỷ ở nơi khác — báo rõ rồi quay lại, thay vì
          // âm thầm thay bản nháp (mất sửa đổi, nút xác nhận biến mất).
          showErrorToastMessage('toast.orderNoLongerEditable')
          allowLeaveRef.current = true
          navigateNative.back()
        }
      } catch {
        /* ignore */
      } finally {
        isFetchingRef.current = false
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [isOrderPending, isDataLoaded, isExpired, isSubmitting])

  const handleExpire = useCallback(() => setIsExpired(true), [])

  // Hết giờ khi đang gửi thì chờ gửi xong (xong là đã sang thanh toán) —
  // xoá bản nháp giữa chuỗi lệnh lưu sẽ làm hỏng đơn.
  const showExpired = isExpired && !isSubmitting
  useEffect(() => {
    if (showExpired) clearUpdatingData()
  }, [showExpired, clearUpdatingData])

  const handleBack = useCallback(() => {
    navigateNative.back()
  }, [])

  // Còn thay đổi chưa lưu: chặn MỌI cách rời màn — vuốt back (iOS chặn ở
  // tầng native qua preventNativeDismiss của route cha), nút back trên header,
  // nút back Android — và hỏi trước khi bỏ. Chọn bỏ thì thực hiện đúng lệnh
  // rời màn ban đầu. Đang gửi (lưu xong sang Thanh toán) thì không chặn.
  const navigation = useNavigation()
  const hasChanges = useOrderFlowStore(
    (st) => st.updatingData?.hasChanges ?? false,
  )
  usePreventRemove(hasChanges && !isSubmitting, ({ data }) => {
    // App tự rời màn (đơn đã trả / huỷ ở nơi khác) — không hỏi
    if (allowLeaveRef.current) {
      navigation.dispatch(data.action)
      return
    }
    Alert.alert(
      t('order.discardChangesTitle'),
      t('order.discardChangesMessage'),
      [
        { text: t('order.keepEditing'), style: 'cancel' },
        {
          text: t('order.discardChanges'),
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ],
    )
  })

  const handleBackToMenu = useCallback(() => {
    navigateNative.replace(TAB_ROUTES.MENU)
  }, [])

  const handleTabOrder = useCallback(() => setActiveTab('order'), [])
  const handleTabMenu = useCallback(() => {
    setActiveTab('menu')
    setMenuVisited(true)
  }, [])
  // Đồng hồ hạn sửa đơn ở góc phải header — dùng chung với màn Thanh toán
  const orderCreatedAt = order?.createdAt
  const countdownRight = useMemo(
    () =>
      orderCreatedAt ? (
        <CountdownBadge startTime={orderCreatedAt} onExpire={handleExpire} />
      ) : undefined,
    [orderCreatedAt, handleExpire],
  )
  // Viên nền tab trượt qua lại trên UI thread: 0 = Đơn hàng, 1 = Thêm món.
  // Bề ngang khay đo một lần (onLayout) vào shared value — không render lại.
  const tabPos = useSharedValue(0)
  const trackWidth = useSharedValue(0)
  useEffect(() => {
    tabPos.value = withSpring(
      activeTab === 'menu' ? 1 : 0,
      SPRING_CONFIGS.segmentThumb,
    )
  }, [activeTab, tabPos])
  const handleTrackLayout = useCallback(
    (e: LayoutChangeEvent) => {
      trackWidth.value = e.nativeEvent.layout.width
    },
    [trackWidth],
  )
  const thumbStyle = useAnimatedStyle(() => {
    const segW = Math.max(0, (trackWidth.value - SEGMENT_PAD * 2) / 2)
    return {
      width: segW,
      transform: [{ translateX: tabPos.value * segW }],
    }
  })

  const orderItemCount = useOrderFlowStore(
    (st) =>
      st.updatingData?.updateDraft?.orderItems?.reduce(
        (sum, it) => sum + (it.quantity ?? 0),
        0,
      ) ?? 0,
  )

  const handleRetry = useCallback(() => {
    void refetchOrder()
  }, [refetchOrder])

  // ── Expired ─────────────────────────────────────────────────────────────────
  if (showExpired) {
    return (
      <View style={[s.screen, { backgroundColor: screenBg }]}>
        <View style={[s.expiredBody, { paddingTop: STATIC_TOP_INSET + 60 }]}>
          <View
            style={[
              s.expiredIconWrap,
              { backgroundColor: hexToRgba(primaryColor, 0.15) },
            ]}
          >
            <ShoppingCartIcon size={56} color={primaryColor} />
          </View>
          <Text
            style={[
              s.expiredTitle,
              { color: isDark ? colors.gray[50] : colors.gray[900] },
            ]}
          >
            {t('order.orderExpired', 'Đơn hàng đã hết hạn cập nhật')}
          </Text>
          <Text
            style={[
              s.expiredSub,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {t('order.backToMenuNote', 'Vui lòng tạo đơn hàng mới từ thực đơn')}
          </Text>
          <Pressable
            onPress={handleBackToMenu}
            accessibilityRole="button"
            style={[s.expiredBtn, { backgroundColor: primaryColor }]}
          >
            <Text style={s.expiredBtnText}>
              {t('order.backToMenu', 'Về thực đơn')}
            </Text>
          </Pressable>
        </View>
        <FloatingHeader
          title={t('order.updateOrder', 'Cập nhật đơn hàng')}
          onBack={handleBack}
          disableBlur
        />
      </View>
    )
  }

  // ── Lỗi tải đơn ─────────────────────────────────────────────────────────────
  // Đơn không tải được, hoặc tải được mà không còn món (không dựng bản nháp
  // được) — báo lỗi thay vì hiện bản nháp cũ / màn trống.
  const hasItems = (order?.orderItems?.length ?? 0) > 0
  if ((isError && !order) || (order && !hasItems)) {
    return (
      <View style={[s.screen, { backgroundColor: screenBg }]}>
        <View style={[s.errorBody, { paddingTop: STATIC_TOP_INSET + 60 }]}>
          <QueryErrorState onRetry={handleRetry} />
        </View>
        <FloatingHeader
          title={t('order.updateOrder', 'Cập nhật đơn hàng')}
          onBack={handleBack}
          disableBlur
        />
      </View>
    )
  }

  // ── Skeleton ────────────────────────────────────────────────────────────────
  // Chờ tới khi bản nháp đã dựng từ ĐÚNG đơn này
  const draftReady = isDataLoaded && draftSlug === slug
  if (!allowFetch || isPending || !draftReady) {
    return <UpdateOrderSkeleton />
  }

  // ── Main ────────────────────────────────────────────────────────────────────
  const segmentTrack = isDark ? colors.gray[800] : colors.gray[200]
  const segmentActiveBg = isDark ? colors.gray[600] : colors.white.light
  const segmentActiveText = isDark ? colors.gray[50] : colors.gray[900]
  const segmentText = isDark ? colors.gray[400] : colors.gray[500]

  return (
    <View style={[s.screen, { backgroundColor: screenBg }]}>
      {/* Tab dạng segmented kiểu iOS: khay bo tròn, viên nền trượt sang ô chọn */}
      {/* box-none: khay phủ từ mép trên và nằm trên header (để lớp mờ không
          đè tab) — phần đệm trong suốt cho chạm xuyên xuống nút back / đồng
          hồ; chỉ khay tab bên trong nhận chạm */}
      <View
        pointerEvents="box-none"
        style={[s.segmentWrap, { paddingTop: STATIC_TOP_INSET + 60 }]}
      >
        <View
          style={[s.segmentTrack, { backgroundColor: segmentTrack }]}
          accessibilityRole="tablist"
          onLayout={handleTrackLayout}
        >
          {/* Viên nền ô đang chọn — trượt qua khi đổi tab */}
          <Animated.View
            pointerEvents="none"
            style={[
              s.segmentThumb,
              { backgroundColor: segmentActiveBg },
              thumbStyle,
            ]}
          />
          <Pressable
            onPress={handleTabOrder}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'order' }}
            style={s.segment}
          >
            <Text
              style={[
                s.segmentLabel,
                activeTab === 'order'
                  ? [s.segmentLabelActive, { color: segmentActiveText }]
                  : { color: segmentText },
              ]}
              numberOfLines={1}
            >
              {t('order.order', 'Đơn hàng')} ({orderItemCount})
            </Text>
          </Pressable>
          <Pressable
            onPress={handleTabMenu}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'menu' }}
            style={s.segment}
          >
            <Text
              style={[
                s.segmentLabel,
                activeTab === 'menu'
                  ? [s.segmentLabelActive, { color: segmentActiveText }]
                  : { color: segmentText },
              ]}
              numberOfLines={1}
            >
              {t('menu.addMenuItem', 'Thêm món')}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Tab content — ẩn bằng display, không gỡ */}
      <View
        style={[
          s.tabPane,
          { display: activeTab === 'order' ? 'flex' : 'none' },
        ]}
      >
        <UpdateOrderContentNative isDark={isDark} primaryColor={primaryColor} />
        <UpdateOrderFooter
          orderSlug={slug || ''}
          isDark={isDark}
          primaryColor={primaryColor}
          insetBottom={insets.bottom}
        />
      </View>
      {menuVisited && (
        <View
          style={[
            s.tabPane,
            { display: activeTab === 'menu' ? 'flex' : 'none' },
          ]}
        >
          <UpdateOrderMenus
            branchSlug={branchSlug}
            primaryColor={primaryColor}
          />
        </View>
      )}

      {/* FloatingHeader — rendered last so it overlays content. Đồng hồ đếm
          ngược ở góc phải như màn Thanh toán. */}
      <FloatingHeader
        title={t('order.updateOrder', 'Cập nhật đơn hàng')}
        onBack={handleBack}
        rightElement={countdownRight}
        disableBlur
      />
    </View>
  )
}

/** Khoảng đệm khay tab — viên nền nằm thụt vào đúng chừng này */
const SEGMENT_PAD = 3

const s = StyleSheet.create({
  screen: { flex: 1 },
  errorBody: { flex: 1 },
  tabPane: { flex: 1 },
  // ── Expired ────────────────────────────────────────────────────────────────
  expiredBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  expiredIconWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  expiredTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  expiredSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  expiredBtn: {
    marginTop: 8,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 9999,
  },
  expiredBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white.light,
  },
  // ── Segmented tabs ─────────────────────────────────────────────────────────
  // Trên lớp mờ dần của FloatingHeader (zIndex 20, kéo xuống 24pt dưới hàng
  // nút) — nếu không lớp mờ đè lên tab
  segmentWrap: { paddingHorizontal: 16, paddingBottom: 12, zIndex: 21 },
  segmentTrack: {
    flexDirection: 'row',
    height: 40,
    borderRadius: 12,
    padding: SEGMENT_PAD,
    // Viên nền nảy quá mép khi trượt tới đầu/cuối — cắt trong khay
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  // Bóng chỉ iOS: elevation trên Android đẩy viên nền lên TRÊN chữ
  segmentThumb: {
    position: 'absolute',
    top: SEGMENT_PAD,
    bottom: SEGMENT_PAD,
    left: SEGMENT_PAD,
    borderRadius: 9,
    shadowColor: colors.gray[900],
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
  },
  segmentLabel: { fontSize: 14, fontWeight: '500' },
  segmentLabelActive: { fontWeight: '600' },
})
