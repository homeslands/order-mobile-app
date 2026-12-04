/**
 * Sheet chọn nguồn ảnh đại diện (camera / thư viện) — dùng chung cho tab Tài
 * khoản và màn Thông tin cá nhân; điều khiển bằng `useAvatarPicker().sheetProps`.
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
} from '@gorhom/bottom-sheet'
import { Camera, ImageIcon } from 'lucide-react-native'
import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'

export const AvatarPickerSheet = React.memo(function AvatarPickerSheet({
  visible,
  onClose,
  onCamera,
  onLibrary,
  isDark,
}: {
  visible: boolean
  onClose: () => void
  onCamera: () => void
  onLibrary: () => void
  isDark: boolean
}) {
  const { t } = useTranslation('profile')
  const sheetRef = useRef<BottomSheetModal>(null)
  const { bottom } = useSafeAreaInsets()

  const snapPoints = useMemo(() => [220 + bottom], [bottom])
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

  const primaryColor = isDark ? colors.primary.dark : colors.primary.light
  const textColor = isDark ? colors.gray[50] : colors.gray[900]

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enablePanDownToClose
      enableDynamicSizing={false}
      enableContentPanningGesture={false}
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      onDismiss={onClose}
    >
      <View style={[apStyles.container, { paddingBottom: bottom + 16 }]}>
        <Text
          style={[
            apStyles.title,
            { color: isDark ? colors.gray[400] : colors.gray[500] },
          ]}
        >
          {t('profile.avatarPickerTitle')}
        </Text>
        <View style={apStyles.optionsCol}>
          <TouchableOpacity
            style={apStyles.option}
            onPress={onCamera}
            activeOpacity={0.7}
          >
            <View
              style={[
                apStyles.iconWrap,
                { backgroundColor: `${primaryColor}18` },
              ]}
            >
              <Camera size={24} color={primaryColor} />
            </View>
            <Text style={[apStyles.optionLabel, { color: textColor }]}>
              {t('profile.avatarPickerCamera')}
            </Text>
          </TouchableOpacity>
          <View
            style={[
              apStyles.divider,
              {
                backgroundColor: isDark ? colors.border.dark : colors.gray[100],
              },
            ]}
          />
          <TouchableOpacity
            style={apStyles.option}
            onPress={onLibrary}
            activeOpacity={0.7}
          >
            <View
              style={[
                apStyles.iconWrap,
                { backgroundColor: `${primaryColor}18` },
              ]}
            >
              <ImageIcon size={24} color={primaryColor} />
            </View>
            <Text style={[apStyles.optionLabel, { color: textColor }]}>
              {t('profile.avatarPickerLibrary')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </BottomSheetModal>
  )
})

const apStyles = StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 20,
  },
  optionsCol: {
    gap: 0,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 14,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '400',
    flex: 1,
  },
})
