/**
 * Màn Sửa thông tin cũ — đã gộp vào Thông tin cá nhân (sửa từng dòng).
 * Giữ đường dẫn để link / thông báo cũ vẫn tới đúng chỗ.
 */
import { Redirect } from 'expo-router'

export default function ProfileEditRedirect() {
  return <Redirect href="/profile/general-info" />
}
