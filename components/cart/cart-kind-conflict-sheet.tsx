/**
 * Hỏi trước khi xoá giỏ khi khách thêm món khác loại giỏ (món gói vào giỏ
 * thường hoặc ngược lại). Gắn một lần ở app/(tabs)/_layout.tsx, mở theo
 * useCartKindConflictStore.pending.
 */
import { colors } from '@/constants'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import {
  useCartKindConflictStore,
  type ICartKindConflict,
} from '@/stores/cart-kind-conflict.store'
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetFooter,
  type BottomSheetFooterProps,
  BottomSheetModal,
} from '@gorhom/bottom-sheet'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TouchableOpacity, useColorScheme, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const SNAP_POINTS = ['32%']

export const CartKindConflictSheet = memo(function CartKindConflictSheet() {
  const sheetRef = useRef<BottomSheetModal>(null)
  const { t } = useTranslation('menu')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const pending = useCartKindConflictStore((s) => s.pending)
  const confirm = useCartKindConflictStore((s) => s.confirm)
  const cancel = useCartKindConflictStore((s) => s.cancel)

  // Giữ nội dung lần hỏi gần nhất để chữ không biến mất khi sheet đang đóng.
  const [shown, setShown] = useState<ICartKindConflict | null>(pending)
  if (pending && pending !== shown) setShown(pending)

  useEffect(() => {
    if (pending) sheetRef.current?.present()
    else sheetRef.current?.dismiss()
  }, [pending])

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    [],
  )

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={bottom}>
        <View
          className="flex-row gap-3 border-t px-5 pb-4 pt-3"
          style={{
            backgroundColor: isDark ? colors.card.dark : colors.white.light,
            borderTopColor: isDark ? colors.border.dark : colors.border.light,
          }}
        >
          <TouchableOpacity
            onPress={cancel}
            className="flex-1 items-center justify-center rounded-full border py-3"
            activeOpacity={0.8}
            style={{
              borderColor: isDark ? colors.border.dark : colors.border.light,
              backgroundColor: isDark ? colors.card.dark : colors.white.light,
            }}
          >
            <Text className="text-sm font-semibold text-gray-800 dark:text-gray-100">
              {t('menu.cartKindConflict.keep')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={confirm}
            className="flex-1 items-center justify-center rounded-full py-3"
            activeOpacity={0.8}
            style={{
              backgroundColor: isDark
                ? colors.destructive.dark
                : colors.destructive.light,
            }}
          >
            <Text className="text-sm font-semibold text-white">
              {t('menu.cartKindConflict.clearAndAdd')}
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheetFooter>
    ),
    [bottom, isDark, cancel, confirm, t],
  )

  // pending.kind là loại món đang thêm: thêm món gói ⇒ giỏ đang có món thường.
  const addingPackage = shown?.kind === 'package'

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={SNAP_POINTS}
      enablePanDownToClose
      enableContentPanningGesture={false}
      enableHandlePanningGesture
      enableDynamicSizing={false}
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      footerComponent={renderFooter}
      onDismiss={cancel}
    >
      {/* paddingBottom chừa chỗ cho BottomSheetFooter tuyệt đối (~76) + đáy an toàn. */}
      <View className="px-5 pt-4" style={{ paddingBottom: bottom + 76 + 16 }}>
        <Text className="mb-2 text-base font-semibold text-gray-900 dark:text-gray-50">
          {t(
            addingPackage
              ? 'menu.cartKindConflict.regularTitle'
              : 'menu.cartKindConflict.packageTitle',
          )}
        </Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          {t(
            addingPackage
              ? 'menu.cartKindConflict.regularBody'
              : 'menu.cartKindConflict.packageBody',
            { count: shown?.itemCount ?? 0 },
          )}
        </Text>
      </View>
    </BottomSheetModal>
  )
})
