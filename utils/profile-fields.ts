/**
 * Logic thuần cho các trường hồ sơ ở màn Thông tin cá nhân (sửa từng dòng).
 *
 * - Ngày sinh từ 01/01/1900 đến hôm nay: BE (`UpdateAuthProfileRequestDto`)
 *   chỉ nhận `dd/mm/yyyy` năm 19xx / 20xx — chọn ngoài khoảng là lỗi không rõ
 *   lý do. Không khoá ngày sinh (người dùng chốt).
 * - Mỗi lần lưu chỉ gửi trường đang sửa: BE `Object.assign` nên trường không
 *   gửi giữ nguyên.
 */
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'

dayjs.extend(customParseFormat)

const YMD = 'YYYY-MM-DD'

export const DOB_MIN = '1900-01-01'

/** Hôm nay, `YYYY-MM-DD` — ngày sinh muộn nhất. */
export function dobMax(): string {
  return dayjs().format(YMD)
}

/** Kẹp ngày sinh (`YYYY-MM-DD`) vào [DOB_MIN, hôm nay]. */
export function clampDob(ymd: string): string {
  if (ymd < DOB_MIN) return DOB_MIN
  const max = dobMax()
  return ymd > max ? max : ymd
}

/** `YYYY-MM-DD` → `DD/MM/YYYY` (định dạng BE nhận). */
export function toDobPayload(ymd: string): string {
  return dayjs(ymd, YMD, true).format('DD/MM/YYYY')
}

/** Ngày sinh BE trả (`DD/MM/YYYY` hoặc `YYYY-MM-DD`) → `YYYY-MM-DD`; không hợp lệ → ''. */
export function fromUserDob(dob?: string | null): string {
  if (!dob) return ''
  const d = dayjs(dob, ['DD/MM/YYYY', YMD], true)
  return d.isValid() ? d.format(YMD) : ''
}

/** Tên bắt buộc (sau trim). */
export function validateName(firstName: string): 'required' | null {
  return firstName.trim() ? null : 'required'
}

export function namePayload(
  lastName: string,
  firstName: string,
): { lastName: string | null; firstName: string } {
  return { lastName: lastName.trim() || null, firstName: firstName.trim() }
}

export function addressPayload(address: string): { address: string | null } {
  return { address: address.trim() || null }
}

/** Lỗi mạng: axios error không có response (không kéo axios vào hàm thuần). */
export function isNetworkError(e: unknown): boolean {
  return (
    typeof e === 'object' &&
    e !== null &&
    (e as { isAxiosError?: unknown }).isAxiosError === true &&
    !(e as { response?: unknown }).response
  )
}
