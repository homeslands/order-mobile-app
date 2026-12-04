/**
 * Sheet sửa địa chỉ: ô nhiều dòng, không bắt buộc — xoá trắng thì gửi null.
 * Mỗi lần mở lấy lại giá trị hiện tại; lưu lỗi thì sheet vẫn mở.
 */
import { BottomSheetTextInput } from '@gorhom/bottom-sheet'
import { memo, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useColorScheme } from 'react-native'

import {
  ProfileFieldSheet,
  fieldStyles,
} from '@/components/profile/info/profile-field-sheet'
import { colors } from '@/constants'
import { addressPayload } from '@/utils/profile-fields'

const FONT = 'BeVietnamPro_400Regular'

export const AddressSheet = memo(function AddressSheet({
  visible,
  onDismiss,
  address,
  onSave,
}: {
  visible: boolean
  onDismiss: () => void
  address?: string | null
  onSave: (p: { address: string | null }) => Promise<boolean>
}) {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const [text, setText] = useState(address ?? '')
  const [saving, setSaving] = useState(false)

  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    if (visible) setText(address ?? '')
  }

  const changed =
    (addressPayload(text).address ?? '') !== (address ?? '').trim()

  const handleSave = useCallback(async () => {
    setSaving(true)
    try {
      if (await onSave(addressPayload(text))) onDismiss()
    } finally {
      setSaving(false)
    }
  }, [onSave, onDismiss, text])

  const subColor = isDark ? colors.gray[400] : colors.gray[500]

  return (
    <ProfileFieldSheet
      visible={visible}
      title={t('profile.contactInfo.address')}
      onDismiss={onDismiss}
      canSave={changed}
      saving={saving}
      onSave={handleSave}
    >
      <BottomSheetTextInput
        testID="address-sheet-input"
        value={text}
        onChangeText={setText}
        placeholder={t('profile.info.addressPlaceholder')}
        placeholderTextColor={subColor}
        multiline
        style={[
          fieldStyles.input,
          fieldStyles.field,
          {
            minHeight: 88,
            textAlignVertical: 'top',
            backgroundColor: isDark
              ? colors.background.dark
              : colors.card.light,
            borderColor: isDark ? colors.border.dark : colors.border.light,
            color: isDark ? colors.foreground.dark : colors.foreground.light,
            fontFamily: FONT,
          },
        ]}
      />
    </ProfileFieldSheet>
  )
})
