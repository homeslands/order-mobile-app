/**
 * Tab Cart — Perf UI, defer shell → content sau transition.
 * Header: back (left) + "Giỏ hàng (N)" (center) + clear all (right).
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
} from '@gorhom/bottom-sheet'
import { useRouter } from 'expo-router'
import { Trash2 } from 'lucide-react-native'
import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { StyleSheet, View, useColorScheme } from 'react-native'
import { useTranslation } from 'react-i18next'
import { TouchableOpacity as GHTouchable } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { colors } from '@/constants'
import { TAB_ROUTES } from '@/constants/navigation.config'
import { navigateNative } from '@/lib/navigation'
import { TabScreenLayout } from '@/components/layout'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { GlassHeaderButton } from '@/components/navigation/glass-header-button'
import { useRunAfterTransition } from '@/hooks'
import { useMountOnFirstOpen } from '@/hooks/use-mount-on-first-open'
import { useOrderFlowStore } from '@/stores'
import { useOrderFlowCartItemCount } from '@/stores/selectors'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { STATIC_TOP_INSET } from '@/constants/status-bar'
import { Text } from '@/components/ui/text'

const CartContent = lazy(() => import('@/components/cart/cart-content'))

// ─── Clear Confirmation Sheet ────────────────────────────────────────────────

function ClearCartSheet({
  visible,
  onClose,
  onConfirm,
  isDark,
}: {
  visible: boolean
  onClose: () => void
  onConfirm: () => void
  isDark: boolean
}) {
  const insets = useSafeAreaInsets()
  const sheetRef = useRef<BottomSheetModal>(null)
  const { t } = useTranslation('menu')
  const snapPoints = useMemo(() => [220 + insets.bottom], [insets.bottom])

  const handleIndicator = useMemo(
    () => ({ backgroundColor: isDark ? colors.gray[600] : colors.gray[300] }),
    [isDark],
  )

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.4}
        pressBehavior="close"
      />
    ),
    [],
  )

  useEffect(() => {
    if (visible) sheetRef.current?.present()
    else sheetRef.current?.dismiss()
  }, [visible])

  const dismissSheet = useCallback(() => sheetRef.current?.dismiss(), [])

  const handleConfirmPress = useCallback(() => {
    onConfirm()
    dismissSheet()
  }, [onConfirm, dismissSheet])

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enablePanDownToClose
      enableContentPanningGesture={false}
      enableHandlePanningGesture
      enableDynamicSizing={false}
      activeOffsetY={[-10, 10]}
      failOffsetX={[-5, 5]}
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      handleIndicatorStyle={handleIndicator}
      onDismiss={onClose}
    >
      <View
        style={[confirmStyles.content, { paddingBottom: insets.bottom + 16 }]}
      >
        <View style={confirmStyles.body}>
          <Trash2 size={32} color={colors.destructive.light} />
          <Text
            style={[
              confirmStyles.title,
              { color: isDark ? colors.gray[50] : colors.gray[900] },
            ]}
          >
            {t('cart.confirmTitle')}
          </Text>
          <Text
            style={[
              confirmStyles.desc,
              { color: isDark ? colors.gray[400] : colors.gray[500] },
            ]}
          >
            {t('cart.confirmDesc')}
          </Text>
        </View>

        <View style={confirmStyles.btnRow}>
          <View style={confirmStyles.btnWrap}>
            <GHTouchable
              onPress={dismissSheet}
              activeOpacity={0.8}
              style={[
                confirmStyles.btn,
                {
                  backgroundColor: isDark
                    ? colors.border.dark
                    : colors.gray[100],
                },
              ]}
            >
              <Text
                style={[
                  confirmStyles.btnText,
                  { color: isDark ? colors.gray[50] : colors.gray[700] },
                ]}
              >
                {t('menu.cancel')}
              </Text>
            </GHTouchable>
          </View>
          <View style={confirmStyles.btnWrap}>
            <GHTouchable
              onPress={handleConfirmPress}
              activeOpacity={0.8}
              style={[
                confirmStyles.btn,
                { backgroundColor: colors.destructive.light },
              ]}
            >
              <Text
                style={[confirmStyles.btnText, { color: colors.white.light }]}
              >
                {t('cart.clearAll')}
              </Text>
            </GHTouchable>
          </View>
        </View>
      </View>
    </BottomSheetModal>
  )
}

const confirmStyles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    justifyContent: 'space-between',
  },
  body: {
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  desc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 10,
    marginTop: 12,
  },
  btnWrap: {
    flex: 1,
  },
  btn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
  },
})

// ─── Clear button (right element cho FloatingHeader) ─────────────────────────

/**
 * Xoá cả giỏ — thao tác phá, ít dùng: nút kính trung tính như nút quay lại,
 * chỉ biểu tượng màu đỏ (trước là hình tròn đỏ đặc, nổi nhất màn hình).
 */
function CartClearBtn({
  itemCount,
  onClearAll,
  isDark,
}: {
  itemCount: number
  onClearAll: () => void
  isDark: boolean
}) {
  if (itemCount === 0) return <View style={clearBtnStyles.placeholder} />
  return (
    <GlassHeaderButton isDark={isDark} onPress={onClearAll}>
      <Trash2
        size={18}
        color={isDark ? colors.destructive.dark : colors.destructive.light}
      />
    </GlassHeaderButton>
  )
}

const clearBtnStyles = StyleSheet.create({
  placeholder: { width: 44, height: 44 },
})

// ─── Skeleton Shell ──────────────────────────────────────────────────────────

/**
 * Thân skeleton (không header). Dùng làm fallback của Suspense trong lúc tải
 * phần nội dung — header thật đã nằm cạnh Suspense. Khoảng đệm trên khớp
 * danh sách thật (cart-content: STATIC_TOP_INSET + 60) để không nhảy bố cục.
 */
function CartShellBody({ isDark }: { isDark: boolean }) {
  const blockBg = isDark ? colors.card.dark : colors.gray[100]
  return (
    <View
      pointerEvents="none"
      style={{
        flex: 1,
        backgroundColor: isDark
          ? colors.background.dark
          : colors.background.light,
      }}
    >
      <View style={{ padding: 16, gap: 12, paddingTop: STATIC_TOP_INSET + 60 }}>
        <View
          style={{ height: 88, borderRadius: 14, backgroundColor: blockBg }}
        />
        <View
          style={{ height: 88, borderRadius: 14, backgroundColor: blockBg }}
        />
      </View>
    </View>
  )
}

function CartShell({
  onBack,
  isDark,
}: {
  onBack: () => void
  isDark: boolean
}) {
  const { t } = useTranslation('menu')
  return (
    <View style={{ flex: 1 }}>
      <CartShellBody isDark={isDark} />
      <FloatingHeader title={t('cart.title')} onBack={onBack} disableBlur />
    </View>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function CartScreen() {
  const router = useRouter()
  const isDark = useColorScheme() === 'dark'
  const itemCount = useOrderFlowCartItemCount()
  const clearCart = useOrderFlowStore((s) => s.clearCart)
  const { t } = useTranslation('menu')
  const [contentReady, setContentReady] = useState(false)
  const [clearSheetVisible, setClearSheetVisible] = useState(false)
  const clearSheetMounted = useMountOnFirstOpen(clearSheetVisible)

  const showContent = useCallback(() => setContentReady(true), [])
  useRunAfterTransition(showContent, [], { androidDelayMs: 40 })

  const handleBack = useCallback(() => {
    if (router.canGoBack()) router.back()
    // Chuyển tab bằng navigate — replace giữa hai tab bị bỏ qua
    else navigateNative.navigate(TAB_ROUTES.MENU)
  }, [router])

  const handleOpenClearSheet = useCallback(() => setClearSheetVisible(true), [])
  const handleCloseClearSheet = useCallback(
    () => setClearSheetVisible(false),
    [],
  )
  const handleConfirmClear = useCallback(() => {
    clearCart()
  }, [clearCart])

  return (
    <TabScreenLayout>
      {contentReady ? (
        <>
          <Suspense fallback={<CartShellBody isDark={isDark} />}>
            <CartContent />
          </Suspense>
          <FloatingHeader
            title={`${t('cart.title')}${itemCount > 0 ? ` (${itemCount})` : ''}`}
            onBack={handleBack}
            disableBlur
            rightElement={
              <CartClearBtn
                itemCount={itemCount}
                onClearAll={handleOpenClearSheet}
                isDark={isDark}
              />
            }
          />
        </>
      ) : (
        <CartShell onBack={handleBack} isDark={isDark} />
      )}

      {clearSheetMounted && (
        <ClearCartSheet
          visible={clearSheetVisible}
          onClose={handleCloseClearSheet}
          onConfirm={handleConfirmClear}
          isDark={isDark}
        />
      )}
    </TabScreenLayout>
  )
}
