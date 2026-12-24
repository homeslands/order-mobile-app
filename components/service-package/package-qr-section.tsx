/**
 * Khối QR chuyển khoản của đơn mua gói — bố cục theo QRSection ở màn thanh
 * toán thẻ quà (không đếm ngược: đơn gói không có hạn QR).
 */
import { Image as ExpoImage } from 'expo-image'
import { Download, WifiOff } from 'lucide-react-native'
import { memo, useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { downloadAndSaveImage } from '@/utils/download-image'
import { formatCurrency } from '@/utils/formatCurrency'

export const PackageQrSection = memo(function PackageQrSection({
  qrCode,
  amount,
  primaryColor,
  isDark,
}: {
  qrCode: string
  amount: number
  primaryColor: string
  isDark: boolean
}) {
  const { t } = useTranslation('profile')
  const { t: tGiftCard } = useTranslation('giftCard')
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const isDownloading = useRef(false)
  const [errorUrl, setErrorUrl] = useState<string | null>(null)

  const handleImgError = useCallback(() => setErrorUrl(qrCode), [qrCode])
  const handleImgRetry = useCallback(() => setErrorUrl(null), [])

  const handleDownload = useCallback(() => {
    if (isDownloading.current) return
    isDownloading.current = true
    void downloadAndSaveImage(qrCode, `package_qr_${Date.now()}`).finally(
      () => {
        isDownloading.current = false
      },
    )
  }, [qrCode])

  return (
    <View
      style={[
        s.container,
        { borderColor: isDark ? colors.border.dark : colors.gray[200] },
      ]}
    >
      <View style={s.qrWrap}>
        {errorUrl === qrCode ? (
          <Pressable style={s.imgError} onPress={handleImgRetry}>
            <WifiOff size={32} color={colors.gray[400]} />
            <Text style={[s.imgErrorText, { color: colors.gray[500] }]}>
              {tGiftCard('payment.qrLoadError')}
            </Text>
          </Pressable>
        ) : (
          <ExpoImage
            testID="package-qr-image"
            source={qrCode}
            contentFit="contain"
            cachePolicy="none"
            style={s.qrImage}
            onError={handleImgError}
          />
        )}
      </View>

      <View style={s.infoRow}>
        <Text style={[s.amountLabel, { color: subColor }]}>
          {tGiftCard('payment.amountLabel')}
        </Text>
        <Text style={[s.amount, { color: primaryColor }]}>
          {formatCurrency(amount)}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        style={[s.downloadBtn, { borderColor: primaryColor }]}
        onPress={handleDownload}
      >
        <Download size={13} color={primaryColor} />
        <Text style={[s.downloadText, { color: primaryColor }]}>
          {t('profile.servicePackage.buy.saveQr')}
        </Text>
      </Pressable>

      <Text style={[s.note, { color: subColor }]}>
        {tGiftCard('payment.qrInstructions')}
      </Text>
    </View>
  )
})

const s = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  qrWrap: {
    width: 200,
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.white.light,
  },
  qrImage: { width: '100%', height: '100%' },
  imgError: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gray[100],
  },
  imgErrorText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  infoRow: { alignItems: 'center', gap: 2 },
  amountLabel: { fontSize: 13 },
  amount: { fontSize: 20, fontWeight: '800' },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  downloadText: { fontSize: 13, fontWeight: '600' },
  note: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
  },
})
