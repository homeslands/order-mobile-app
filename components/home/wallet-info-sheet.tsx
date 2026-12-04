/**
 * Chú thích ẩn của thẻ ví Trang chủ — mở từ "Xu và điểm là gì?" ở chân thẻ.
 * Mỗi loại một nhóm: có từ đâu, dùng vào đâu, quy đổi.
 *
 * Nội dung theo BE: xu vào ví từ nạp / nhập mã thẻ quà / được tặng / khuyến
 * mãi, trả đơn ở quầy hoặc khi thanh toán trong app (phương thức `point`);
 * điểm tích tự động theo phần trăm giá trị đơn đã thanh toán — phần trăm là
 * cấu hình hệ thống (ACCUMULATED_POINTS_PERCENTAGE) nên không ghi số cứng.
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import { Coins, Star } from 'lucide-react-native'
import { type ComponentType, memo, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useColorScheme, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { txIconTone } from '@/components/ui/recent-list-section'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { useAndroidBackDismiss } from '@/hooks/use-android-back-dismiss'

const SNAP_POINTS = ['64%']

export const WalletInfoSheet = memo(function WalletInfoSheet({
  visible,
  onDismiss,
}: {
  visible: boolean
  onDismiss: () => void
}) {
  const { t } = useTranslation('home')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const ref = useRef<BottomSheetModal>(null)

  useEffect(() => {
    if (visible) ref.current?.present()
    else ref.current?.dismiss()
  }, [visible])
  // Android: Back đóng sheet thay vì rơi xuống điều hướng
  const dismissSheet = useCallback(() => ref.current?.dismiss(), [])
  useAndroidBackDismiss(visible, dismissSheet)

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
      onDismiss={onDismiss}
    >
      <BottomSheetScrollView
        contentContainerStyle={[s.content, { paddingBottom: bottom + 24 }]}
      >
        <Text
          className="font-sans-semibold"
          style={[s.title, { color: textColor }]}
        >
          {t('walletInfo.title')}
        </Text>
        <InfoGroup
          Icon={Coins}
          title={t('walletInfo.coin')}
          rows={[
            [t('walletInfo.from'), t('walletInfo.coinFrom')],
            [t('walletInfo.use'), t('walletInfo.coinUse')],
          ]}
          isDark={isDark}
        />
        <InfoGroup
          Icon={Star}
          title={t('walletInfo.points')}
          rows={[
            [t('walletInfo.from'), t('walletInfo.pointsFrom')],
            [t('walletInfo.use'), t('walletInfo.pointsUse')],
            [t('walletInfo.rate'), t('walletInfo.pointsRate')],
          ]}
          isDark={isDark}
        />
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
})

/** Một nhóm: vòng icon trung tính + tên loại, rồi các dòng nhãn / nội dung. */
const InfoGroup = memo(function InfoGroup({
  Icon,
  title,
  rows,
  isDark,
}: {
  Icon: ComponentType<{ size?: number; color?: string }>
  title: string
  rows: [label: string, body: string][]
  isDark: boolean
}) {
  const tone = txIconTone(isDark)
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const sepColor = isDark ? colors.separator.dark : colors.separator.light
  return (
    <View
      style={[
        s.group,
        { backgroundColor: isDark ? colors.card.dark : colors.card.light },
      ]}
    >
      <View style={s.groupHeader}>
        <View style={[s.dot, { backgroundColor: tone.bg }]}>
          <Icon size={18} color={tone.fg} />
        </View>
        <Text
          className="font-sans-semibold"
          style={[s.groupTitle, { color: textColor }]}
        >
          {title}
        </Text>
      </View>
      {rows.map(([label, body]) => (
        <View key={label} style={s.row}>
          <View style={[s.separator, { backgroundColor: sepColor }]} />
          <Text style={[s.label, { color: subColor }]}>{label}</Text>
          <Text style={[s.body, { color: textColor }]}>{body}</Text>
        </View>
      ))}
    </View>
  )
})

const s = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  title: { fontSize: 18, marginBottom: 4 },
  group: { borderRadius: 16, overflow: 'hidden' },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: { fontSize: 16 },
  row: { paddingHorizontal: 16, paddingVertical: 12 },
  separator: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 12 },
  body: { fontSize: 14, marginTop: 2 },
})
