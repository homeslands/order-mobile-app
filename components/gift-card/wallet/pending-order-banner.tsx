/**
 * Banner đơn mua thẻ đang chờ thanh toán (đơn hết hạn sớm nhất) — trước đây
 * khách tạo đơn rồi thoát ra là mất dấu. Đồng hồ đếm từng giây; về 0 thì báo
 * cha (tải lại danh sách) và tự ẩn — không hiện "còn 0:00" hay số âm.
 */
import { Image } from 'expo-image'
import { Clock } from 'lucide-react-native'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { formatCurrency } from '@/utils/format'
import { getProductImageUrl, IMAGE_PRESET } from '@/utils/product-image-url'
import {
  CARD_ORDER_PAY_WINDOW_MS,
  formatRemaining,
  type PendingOrderPick,
} from '@/utils/wallet-tab'

interface PendingOrderBannerProps {
  pick: PendingOrderPick | null
  /** Không tải được danh sách đơn chờ — báo ra thay vì im lặng. */
  error?: boolean
  onRetry?: () => void
  onPay: (slug: string) => void
  /** Đơn đang hiện vừa hết giờ — cha tải lại để chuyển đơn kế / ẩn hẳn. */
  onExpire: () => void
}

export const PendingOrderBanner = memo(function PendingOrderBanner({
  pick,
  error,
  onRetry,
  onPay,
  onExpire,
}: PendingOrderBannerProps) {
  if (!pick) {
    return error ? <PendingError onRetry={onRetry} /> : null
  }
  // Key theo đơn: đồng hồ neo theo hạn thật của đơn nên không cần đếm lại
  return (
    <BannerBody
      key={pick.order.slug}
      pick={pick}
      onPay={onPay}
      onExpire={onExpire}
    />
  )
})

function PendingError({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation('giftCard')
  const { t: tCommon } = useTranslation('common')
  const isDark = useColorScheme() === 'dark'
  const bg = isDark ? colors.warning.bgDark : colors.warning.bgLight
  const border = isDark ? colors.warning.borderDark : colors.warning.borderLight
  const text = isDark ? colors.warning.textDark : colors.warning.textLight
  return (
    <View style={[s.banner, { backgroundColor: bg, borderColor: border }]}>
      <Clock size={18} color={text} />
      <Text style={[s.body, s.more, { color: text }]}>
        {t('wallet.pendingError')}
      </Text>
      <TouchableOpacity
        onPress={onRetry}
        activeOpacity={0.6}
        hitSlop={8}
        accessibilityRole="button"
      >
        <Text className="font-sans-bold" style={[s.pay, { color: text }]}>
          {tCommon('common.loadError.retry')}
        </Text>
      </TouchableOpacity>
    </View>
  )
}

function BannerBody({
  pick,
  onPay,
  onExpire,
}: PendingOrderBannerProps & { pick: PendingOrderPick }) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'

  // Neo theo hạn thật (orderDate + 15') — banner dựng lại sau vài phút vẫn
  // đếm đúng. Giờ đọc trong effect / timer, không lúc render; giá trị đầu là
  // mốc cha đã tính.
  const [remaining, setRemaining] = useState(pick.remainingMs)
  const orderDate = pick.order.orderDate
  const initialMs = pick.remainingMs
  useEffect(() => {
    const parsed = Date.parse(orderDate)
    const deadline = Number.isNaN(parsed)
      ? Date.now() + initialMs
      : parsed + CARD_ORDER_PAY_WINDOW_MS
    const tick = () => setRemaining(deadline - Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [orderDate, initialMs])

  // Báo hết giờ đúng một lần
  const fired = useRef(false)
  useEffect(() => {
    if (remaining <= 0 && !fired.current) {
      fired.current = true
      onExpire()
    }
  }, [remaining, onExpire])

  const slug = pick.order.slug
  const handlePay = useCallback(() => onPay(slug), [slug, onPay])

  if (remaining <= 0) return null

  const cardBg = isDark ? colors.card.dark : colors.card.light
  const border = isDark ? colors.border.dark : colors.border.light
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const timeColor = isDark ? colors.warning.textDark : colors.warning.textLight
  const primary = isDark ? colors.primary.dark : colors.primary.light
  const thumb = getProductImageUrl(pick.order.cardImage, {
    maxWidth: IMAGE_PRESET.THUMB,
  })

  return (
    // Một dòng trên thẻ trắng như dòng giao dịch: ảnh thẻ, tên thẻ, thời gian
    // còn lại, nút "Thanh toán" màu chính
    <View
      testID="pending-order"
      style={[
        s.card,
        {
          backgroundColor: cardBg,
          borderWidth: isDark ? 1 : 0,
          borderColor: border,
        },
      ]}
    >
      <View
        testID="pending-thumb"
        style={[s.thumb, { backgroundColor: `${primary}14` }]}
      >
        {thumb ? (
          <Image source={thumb} contentFit="contain" style={s.thumbImage} />
        ) : (
          <Clock size={18} color={primary} />
        )}
      </View>
      <View style={s.body}>
        <Text
          className="font-sans-semibold"
          style={[s.title, { color: textColor }]}
          numberOfLines={1}
        >
          {/* Tên theo mệnh giá — tên thẻ của BE viết hoa, dài, bị cắt */}
          {t('wallet.pendingCard', {
            value: formatCurrency(pick.order.cardPoint),
          })}
        </Text>
        <Text style={[s.sub, { color: timeColor }]} numberOfLines={1}>
          {t('wallet.pending', { time: formatRemaining(remaining) })}
        </Text>
        {pick.others > 0 && (
          <Text style={[s.more, { color: subColor }]}>
            {t('wallet.pendingMore', { count: pick.others })}
          </Text>
        )}
      </View>
      <TouchableOpacity
        testID="pending-pay"
        onPress={handlePay}
        activeOpacity={0.8}
        hitSlop={8}
        accessibilityRole="button"
        style={[s.payBtn, { backgroundColor: primary }]}
      >
        <Text className="font-sans-bold" style={s.payText}>
          {t('wallet.pay')}
        </Text>
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  // Lỗi tải đơn chờ — giữ khung vàng nhẹ (là cảnh báo, không phải nội dung)
  banner: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 56,
    height: 36,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: '100%', height: '100%' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15 },
  sub: { fontSize: 13, fontVariant: ['tabular-nums'] },
  more: { fontSize: 12 },
  payBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  payText: { color: colors.white.light, fontSize: 13 },
  // dùng cho khối lỗi
  pay: { fontSize: 14 },
})
