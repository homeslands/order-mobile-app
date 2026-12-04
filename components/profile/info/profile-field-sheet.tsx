/**
 * Khung sheet sửa một trường ở màn Thông tin cá nhân: tiêu đề, nội dung; hai
 * nút "Huỷ" / "Lưu" là chân sheet cố định (như sheet xác nhận mua thẻ). Lưu tắt khi chưa đổi gì / chưa hợp lệ / đang lưu; đang
 * lưu thì vòng quay. Bàn phím: chiều cao cố định + extend như sheet người
 * nhận (sheet tự co giãn không tính lại bàn phím).
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetFooter,
  type BottomSheetFooterProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import { memo, type ReactNode, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

const SNAP_POINTS = ['55%']

export const ProfileFieldSheet = memo(function ProfileFieldSheet({
  visible,
  title,
  onDismiss,
  canSave,
  saving,
  onSave,
  children,
}: {
  visible: boolean
  title: string
  onDismiss: () => void
  canSave: boolean
  saving: boolean
  onSave: () => void
  children: ReactNode
}) {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const ref = useRef<BottomSheetModal>(null)

  useEffect(() => {
    if (visible) ref.current?.present()
    else ref.current?.dismiss()
  }, [visible])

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

  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const primary = isDark ? colors.primary.dark : colors.primary.light
  const cancelBg = isDark ? colors.border.dark : colors.gray[100]
  const barBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const off = !canSave || saving

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={bottom}>
        <View
          testID="profile-sheet-footer"
          style={[s.footer, { backgroundColor: barBg, borderTopColor: border }]}
        >
          <TouchableOpacity
            onPress={onDismiss}
            disabled={saving}
            activeOpacity={0.7}
            accessibilityRole="button"
            style={[s.cancel, { backgroundColor: cancelBg }]}
          >
            <Text
              className="font-sans-semibold"
              style={[s.btnText, { color: textColor }]}
            >
              {t('profile.cancel')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="profile-sheet-save"
            onPress={onSave}
            disabled={off}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ disabled: off, busy: saving }}
            style={[s.save, { backgroundColor: primary }, off && s.dim]}
          >
            {saving ? (
              <ActivityIndicator color={colors.white.light} />
            ) : (
              <Text
                className="font-sans-semibold"
                style={[s.btnText, { color: colors.white.light }]}
              >
                {t('profile.info.save')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheetFooter>
    ),
    [
      bottom,
      barBg,
      border,
      onDismiss,
      saving,
      cancelBg,
      textColor,
      t,
      onSave,
      off,
      primary,
    ],
  )

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={SNAP_POINTS}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      handleIndicatorStyle={{
        backgroundColor: isDark ? colors.gray[600] : colors.gray[300],
      }}
      keyboardBehavior="extend"
      keyboardBlurBehavior="restore"
      footerComponent={renderFooter}
      onDismiss={onDismiss}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
      >
        <Text
          className="font-sans-semibold"
          style={[s.title, { color: textColor }]}
        >
          {title}
        </Text>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
})

/** Kiểu ô nhập dùng chung cho các sheet sửa. */
export const fieldStyles = StyleSheet.create({
  field: { marginBottom: 12 },
  label: { fontSize: 12, marginBottom: 4 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
  },
  error: { fontSize: 12, marginTop: 4 },
})

const s = StyleSheet.create({
  // Chừa chỗ cho chân sheet (nút 48 + đệm 12×2) để ô cuối không bị che
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 96 },
  title: { fontSize: 16, marginBottom: 12 },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  // Cao 48, bo tròn — như chân màn giỏ hàng / giá món / thanh toán
  cancel: {
    flex: 1,
    minHeight: 48,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: {
    flex: 2,
    minHeight: 48,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 14 },
  dim: { opacity: 0.5 },
})
