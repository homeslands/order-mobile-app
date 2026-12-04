/**
 * Họ font BeVietnamPro theo độ đậm — khớp `tailwind.config.js` (font-sans-*).
 * Dùng trong StyleSheet thay `fontWeight`: font tự nạp chỉ đổi độ đậm qua
 * `fontFamily` (fontWeight có thể bị bỏ qua trên Android).
 */
export const FONT = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
} as const
