/**
 * Lưu một trường hồ sơ (màn Thông tin cá nhân, sửa từng dòng).
 *
 * Chỉ gửi đúng payload được truyền — BE `Object.assign` nên trường không gửi
 * giữ nguyên. Response của BE không kèm quan hệ (chi nhánh, vai trò…) nên chỉ
 * gộp các trường vừa gửi vào userInfo hiện có, không ghi đè cả object.
 * Lỗi mạng và lỗi server báo khác nhau (BE chỉ trả mã chung cho hồ sơ nên
 * không có lời nhắn theo mã). Đang lưu thì chặn lần gọi chồng.
 */
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { type UpdateProfilePayload, updateProfile } from '@/api/profile'
import { useUserStore } from '@/stores'
import type { IUserInfo } from '@/types'
import { isNetworkError } from '@/utils/profile-fields'
import { showToast } from '@/utils/toast'

export function useUpdateProfileField() {
  const { t } = useTranslation('toast')
  const setUserInfo = useUserStore((s) => s.setUserInfo)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  const save = useCallback(
    async (payload: UpdateProfilePayload): Promise<boolean> => {
      if (savingRef.current) return false
      savingRef.current = true
      setSaving(true)
      try {
        const res = await updateProfile(payload)
        const current = useUserStore.getState().userInfo
        if (current) {
          const merged: Record<string, unknown> = { ...current }
          for (const key of Object.keys(payload) as (keyof typeof payload)[]) {
            merged[key] =
              res?.result && key in res.result ? res.result[key] : payload[key]
          }
          setUserInfo(merged as unknown as IUserInfo)
        } else if (res?.result) {
          setUserInfo(res.result)
        }
        showToast(t('toast.updateProfileSuccess'))
        return true
      } catch (e) {
        showToast(
          t(
            isNetworkError(e)
              ? 'toast.updateProfileNetwork'
              : 'toast.updateProfileFailed',
          ),
          'error',
        )
        return false
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    },
    [setUserInfo, t],
  )

  return { save, saving }
}
