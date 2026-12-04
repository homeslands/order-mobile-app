/**
 * Đổi ảnh đại diện — dùng chung cho tab Tài khoản và màn Thông tin cá nhân.
 *
 * Gói trạng thái sheet chọn nguồn (camera / thư viện), quyền camera, giới hạn
 * 5MB, tải lên và cập nhật userInfo. Cắt vuông trên cả hai nền tảng (trước chỉ
 * iOS — Android ra ảnh lệch trong khung tròn).
 */
import * as ImagePicker from 'expo-image-picker'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useUploadAvatar } from '@/hooks/use-auth'
import { useUserStore } from '@/stores'
import { showToast } from '@/utils/toast'

const MAX_BYTES = 5 * 1024 * 1024

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ImagePicker.MediaTypeOptions.Images,
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.8,
}

export function useAvatarPicker() {
  const { t } = useTranslation('profile')
  const setUserInfo = useUserStore((s) => s.setUserInfo)
  // mutateAsync: callback truyền vào mutate() bị TanStack bỏ khi màn đã
  // unmount (rời Thông tin cá nhân lúc đang tải) — ảnh mới không vào store
  const { mutateAsync: uploadAvatar, isPending: uploading } = useUploadAvatar()
  const [visible, setVisible] = useState(false)
  // Nguồn khách vừa chọn — chỉ mở hộp thoại hệ thống khi sheet báo đã đóng
  // xong (trước là hẹn giờ 350ms đoán thời gian animation)
  const pending = useRef<'camera' | 'library' | null>(null)

  const open = useCallback(() => setVisible(true), [])

  const upload = useCallback(
    (asset: ImagePicker.ImagePickerAsset) => {
      if (asset.fileSize && asset.fileSize > MAX_BYTES) {
        showToast(t('profile.avatarTooLarge'))
        return
      }
      const formData = new FormData()
      formData.append('file', {
        uri: asset.uri,
        type: asset.mimeType ?? 'image/jpeg',
        name: asset.fileName ?? `avatar-${Date.now()}.jpg`,
      } as never)
      uploadAvatar(formData)
        .then((data) => {
          if (data.result) setUserInfo(data.result)
          showToast(t('profile.avatarUpdated'))
        })
        .catch(() => showToast(t('profile.avatarUpdateFailed'), 'error'))
    },
    [uploadAvatar, setUserInfo, t],
  )

  const pickCamera = useCallback(async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync()
    if (status !== 'granted') {
      showToast(t('profile.cameraPermissionRequired'))
      return
    }
    const result = await ImagePicker.launchCameraAsync(PICK_OPTIONS)
    if (!result.canceled) upload(result.assets[0])
  }, [upload, t])

  const pickLibrary = useCallback(async () => {
    // Android 13+ dùng trình chọn ảnh hệ thống, không cần xin quyền
    const result = await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS)
    if (!result.canceled) upload(result.assets[0])
  }, [upload])

  const onCamera = useCallback(() => {
    pending.current = 'camera'
    setVisible(false)
  }, [])
  const onLibrary = useCallback(() => {
    pending.current = 'library'
    setVisible(false)
  }, [])

  // Sheet đóng xong (gorhom onDismiss) — vuốt đóng thì không có gì chờ
  const onClose = useCallback(() => {
    setVisible(false)
    const src = pending.current
    pending.current = null
    if (src === 'camera') void pickCamera()
    else if (src === 'library') void pickLibrary()
  }, [pickCamera, pickLibrary])

  const sheetProps = useMemo(
    () => ({ visible, onClose, onCamera, onLibrary }),
    [visible, onClose, onCamera, onLibrary],
  )

  return { open, sheetProps, uploading }
}
