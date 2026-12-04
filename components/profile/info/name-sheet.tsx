/**
 * Sheet sửa họ tên: "Họ" không bắt buộc, "Tên" bắt buộc (báo dưới ô sau khi
 * khách chạm vào). Mỗi lần mở lấy lại giá trị hiện tại; lưu lỗi thì sheet
 * vẫn mở và giữ chữ đang gõ.
 */
import { BottomSheetTextInput } from '@gorhom/bottom-sheet'
import { memo, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useColorScheme, View } from 'react-native'

import {
  ProfileFieldSheet,
  fieldStyles,
} from '@/components/profile/info/profile-field-sheet'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { namePayload, validateName } from '@/utils/profile-fields'

const FONT = 'BeVietnamPro_400Regular'

export const NameSheet = memo(function NameSheet({
  visible,
  onDismiss,
  lastName,
  firstName,
  onSave,
}: {
  visible: boolean
  onDismiss: () => void
  lastName?: string | null
  firstName?: string | null
  onSave: (p: {
    lastName: string | null
    firstName: string
  }) => Promise<boolean>
}) {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const [last, setLast] = useState(lastName ?? '')
  const [first, setFirst] = useState(firstName ?? '')
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)

  // Mở lại sheet → lấy giá trị hiện tại (điều chỉnh state theo prop khi
  // render, không dùng effect)
  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    if (visible) {
      setLast(lastName ?? '')
      setFirst(firstName ?? '')
      setTouched(false)
    }
  }

  const onFirst = useCallback((v: string) => {
    setFirst(v)
    setTouched(true)
  }, [])

  const invalid = validateName(first) !== null
  const next = namePayload(last, first)
  const changed =
    next.firstName !== (firstName ?? '').trim() ||
    (next.lastName ?? '') !== (lastName ?? '').trim()

  const handleSave = useCallback(async () => {
    setSaving(true)
    try {
      if (await onSave(namePayload(last, first))) onDismiss()
    } finally {
      setSaving(false)
    }
  }, [onSave, onDismiss, last, first])

  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const inputBg = isDark ? colors.background.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const errorColor = isDark ? colors.destructive.dark : colors.destructive.light
  const showError = touched && invalid

  return (
    <ProfileFieldSheet
      visible={visible}
      title={t('profile.contactInfo.name')}
      onDismiss={onDismiss}
      canSave={changed && !invalid}
      saving={saving}
      onSave={handleSave}
    >
      <View style={fieldStyles.field}>
        <Text style={[fieldStyles.label, { color: subColor }]}>
          {`${t('profile.lastName')} ${t('profile.info.optional')}`}
        </Text>
        <BottomSheetTextInput
          testID="name-sheet-last"
          value={last}
          onChangeText={setLast}
          placeholder={t('profile.enterLastName')}
          placeholderTextColor={subColor}
          autoCapitalize="words"
          style={[
            fieldStyles.input,
            {
              backgroundColor: inputBg,
              borderColor: border,
              color: textColor,
              fontFamily: FONT,
            },
          ]}
        />
      </View>
      <View style={fieldStyles.field}>
        <Text style={[fieldStyles.label, { color: subColor }]}>
          {t('profile.firstName')}
        </Text>
        <BottomSheetTextInput
          testID="name-sheet-first"
          value={first}
          onChangeText={onFirst}
          placeholder={t('profile.enterFirstName')}
          placeholderTextColor={subColor}
          autoCapitalize="words"
          style={[
            fieldStyles.input,
            {
              backgroundColor: inputBg,
              borderColor: showError ? errorColor : border,
              color: textColor,
              fontFamily: FONT,
            },
          ]}
        />
        {showError && (
          <Text style={[fieldStyles.error, { color: errorColor }]}>
            {t('profile.info.nameRequired')}
          </Text>
        )}
      </View>
    </ProfileFieldSheet>
  )
})
