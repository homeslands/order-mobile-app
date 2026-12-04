/**
 * Xác minh số điện thoại: gửi mã tới số của tài khoản (Zalo / SMS) → nhập mã
 * 6 ký tự (BE `getRandomString().slice(0, 6).toUpperCase()` — chữ + số).
 *
 * Đồng bộ màn xác minh email: header chuyển màu như tab Tài khoản (không
 * blur), đầu màn vòng icon + tiêu đề lớn, gửi lại là một dòng chữ, chân màn cố
 * định nút cao 48 bo tròn. Logic:
 * - Xác minh xong cập nhật luôn userInfo (query ['profile'] đang tắt —
 *   invalidate không làm store đổi, Thông tin cá nhân vẫn "Chưa xác minh").
 * - Gửi lại lỗi thì báo, không im lặng.
 * - Quay lại bước gửi vẫn giữ mã đang chờ; bấm gửi khi mã còn hạn thì vào
 *   thẳng bước nhập mã, không gửi thêm SMS.
 */
import { MessageSquareText, Smartphone } from 'lucide-react-native'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AnimatedCountdownText, OTPInput } from '@/components/auth'
import { FloatingHeader } from '@/components/navigation/floating-header'
import {
  OtpHero,
  ResendLine,
  otpStyles,
} from '@/components/profile/otp-step-parts'
import { Button, Skeleton } from '@/components/ui'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { FOOTER_BOTTOM_EXTRA, STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  useAnimatedCountdown,
  useConfirmPhoneNumberVerification,
  useCountdown,
  useResendCooldown,
  useResendPhoneNumberVerification,
  useScreenTransition,
  useVerifyPhoneNumber,
} from '@/hooks'
import { navigateNative, scheduleTransitionTask } from '@/lib/navigation'
import { useUserStore } from '@/stores'
import { showErrorToast, showToast } from '@/utils'

/** Mã lỗi BE: tài khoản đang có mã xác minh số điện thoại còn hiệu lực. */
const TOKEN_EXISTS = 119027

function applyOtpBuffer(expiresAt: string): string {
  const expiresMs = new Date(expiresAt).getTime()
  const remainingMs = expiresMs - Date.now()
  if (remainingMs <= 30_000) return expiresAt
  return new Date(expiresMs - 30_000).toISOString()
}

function errorCode(err: unknown): number | undefined {
  const data = (
    err as { response?: { data?: { code?: number; statusCode?: number } } }
  )?.response?.data
  return data?.code ?? data?.statusCode
}

const isLive = (expiresAt?: string) =>
  !!expiresAt && new Date(expiresAt).getTime() > Date.now()

const OTPStepPhone = React.memo(function OTPStepPhone({
  phonenumber,
  expiresAt,
  resendAvailableAt,
  otpValue,
  onOtpChange,
  isResending,
  isConfirming,
  onResend,
  onExpired,
  isDark,
}: {
  phonenumber: string
  expiresAt: string
  resendAvailableAt: string
  otpValue: string
  onOtpChange: (v: string) => void
  isResending: boolean
  isConfirming: boolean
  onResend: () => void
  onExpired: () => void
  isDark: boolean
}) {
  const { t } = useTranslation('profile')

  const otpSeconds = useCountdown({ expiresAt, enabled: true })
  const resendSeconds = useCountdown({ expiresAt: resendAvailableAt })
  const otpShared = useAnimatedCountdown({ expiresAt, enabled: true })
  const otpExpired = otpSeconds === 0
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light

  useEffect(() => {
    if (otpExpired) onExpired()
  }, [otpExpired, onExpired])

  return (
    <>
      <OtpHero
        Icon={MessageSquareText}
        title={t('profile.verifyPhone.heroOtp')}
        isDark={isDark}
      >
        <Text style={[otpStyles.body, otpStyles.center, { color: subColor }]}>
          {t('profile.verifyPhone.codeSentTo')}
        </Text>
        <Text
          className="font-sans-semibold"
          style={[otpStyles.body, { color: textColor }]}
        >
          {phonenumber}
        </Text>
      </OtpHero>

      <OTPInput
        value={otpValue}
        onChange={onOtpChange}
        characterSet="alphanumeric"
        disabled={otpExpired}
      />
      {!otpExpired ? (
        <AnimatedCountdownText
          countdownShared={otpShared}
          label={t('profile.otpExpiredIn')}
          className="text-center font-sans text-sm"
          isDark={isDark}
        />
      ) : (
        <Text className="text-center font-sans text-sm text-destructive">
          {t('profile.verifyPhone.otpExpired')}
        </Text>
      )}

      <ResendLine
        noCodeLabel={t('profile.verifyPhone.noCode')}
        resendLabel={t('profile.verifyPhone.resend')}
        waitLabel={t('profile.resendAfter', { seconds: resendSeconds })}
        canResend={resendSeconds <= 0 && !isConfirming}
        isResending={isResending}
        onResend={onResend}
        isDark={isDark}
      />

      {!otpExpired && (
        <Text style={[otpStyles.small, otpStyles.center, { color: subColor }]}>
          {t('profile.verifyPhone.otpHint')}
        </Text>
      )}
    </>
  )
})

const VerifyPhoneNumberSkeleton = React.memo(
  function VerifyPhoneNumberSkeleton() {
    const isDark = useColorScheme() === 'dark'
    const { t } = useTranslation('profile')
    return (
      <View
        style={[
          s.flex,
          {
            backgroundColor: isDark
              ? colors.background.dark
              : colors.background.light,
          },
        ]}
      >
        <View style={s.skeleton}>
          <Skeleton style={{ height: 20, borderRadius: 6 }} />
          <Skeleton style={{ height: 56, borderRadius: 12 }} />
          <Skeleton style={{ height: 48, borderRadius: 12 }} />
        </View>
        <FloatingHeader title={t('profile.verifyPhone.title')} disableBlur />
      </View>
    )
  },
)

function VerifyPhoneNumberContent() {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const insets = useSafeAreaInsets()

  const userInfo = useUserStore((st) => st.userInfo)
  const status = useUserStore((st) => st.phoneNumberVerificationStatus)
  const setStatus = useUserStore((st) => st.setPhoneNumberVerificationStatus)
  const setUserInfo = useUserStore((st) => st.setUserInfo)

  const [otpValue, setOtpValue] = useState('')
  const [otpExpired, setOtpExpired] = useState(false)
  // Bước hiển thị tách khỏi trạng thái mã: quay lại bước gửi không xoá mã
  const [step, setStep] = useState<'send' | 'otp'>(() =>
    isLive(status?.expiresAt) ? 'otp' : 'send',
  )
  const { resendAvailableAt, restartResendCooldown } = useResendCooldown()

  const expiresAt = status?.expiresAt
  const showOtpStep = step === 'otp' && !!expiresAt

  const { mutate: sendCode, isPending: isSending } = useVerifyPhoneNumber()
  const { mutate: confirmCode, isPending: isConfirming } =
    useConfirmPhoneNumberVerification()
  const { mutate: resendCode, isPending: isResending } =
    useResendPhoneNumberVerification()

  useEffect(() => {
    if (!userInfo || !userInfo.phonenumber) navigateNative.back()
  }, [userInfo])

  // Mở màn khi mã đã hết hạn: xoá trạng thái cũ
  useEffect(() => {
    if (expiresAt && !isLive(expiresAt)) setStatus(null)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toOtp = useCallback(
    (expiresAtIso: string) => {
      setStatus({ expiresAt: applyOtpBuffer(expiresAtIso) })
      setOtpValue('')
      setOtpExpired(false)
      setStep('otp')
    },
    [setStatus],
  )

  const showFailure = useCallback(
    (err: unknown) => {
      const code = errorCode(err)
      if (typeof code === 'number') showErrorToast(code)
      else showToast(t('profile.verifyPhone.sendFailed'), 'error')
    },
    [t],
  )

  const handleBack = useCallback(() => {
    if (showOtpStep) {
      setStep('send')
      setOtpValue('')
      setOtpExpired(false)
    } else {
      navigateNative.back()
    }
  }, [showOtpStep])

  const handleResend = useCallback(() => {
    resendCode(undefined, {
      onSuccess: (res) => {
        toOtp(res.result.expiresAt)
        restartResendCooldown()
        showToast(t('profile.verifyPhone.otpResent'))
      },
      onError: showFailure,
    })
  }, [resendCode, toOtp, restartResendCooldown, showFailure, t])

  const handleSend = useCallback(() => {
    // Còn mã chưa hết hạn: dùng mã đó, không gửi thêm SMS
    if (isLive(status?.expiresAt)) {
      setOtpValue('')
      setOtpExpired(false)
      setStep('otp')
      return
    }
    sendCode(undefined, {
      onSuccess: (res) => {
        toOtp(res.result.expiresAt)
        restartResendCooldown()
        showToast(t('profile.verifyPhone.otpSent'))
      },
      onError: (err: unknown) => {
        if (errorCode(err) === TOKEN_EXISTS) {
          // Mã cũ còn hạn trên BE (app không nhớ) — số điện thoại không đổi
          // nên gửi lại tới đúng số này
          handleResend()
          return
        }
        showFailure(err)
      },
    })
  }, [
    status?.expiresAt,
    sendCode,
    toOtp,
    restartResendCooldown,
    handleResend,
    showFailure,
    t,
  ])

  const handleVerify = useCallback(() => {
    if (otpValue.length !== 6) return
    confirmCode(otpValue.toUpperCase(), {
      onSuccess: () => {
        // Thông tin cá nhân hiện "Đã xác minh" ngay
        const current = useUserStore.getState().userInfo
        if (current) setUserInfo({ ...current, isVerifiedPhonenumber: true })
        showToast(t('profile.verifyPhone.success'))
        navigateNative.back()
        // Xoá trạng thái sau khi chuyển màn — không nháy về bước gửi
        scheduleTransitionTask(() => setStatus(null))
      },
      onError: () => setOtpValue(''),
    })
  }, [otpValue, confirmCode, setUserInfo, setStatus, t])

  const handleOtpChange = useCallback((v: string) => setOtpValue(v), [])
  const handleExpired = useCallback(() => setOtpExpired(true), [])

  const headerTitle = useMemo(
    () =>
      showOtpStep
        ? t('profile.verifyPhone.otpInputTitle')
        : t('profile.verifyPhone.title'),
    [showOtpStep, t],
  )

  if (!userInfo || !userInfo.phonenumber) return null

  const pageBg = isDark ? colors.background.dark : colors.background.light
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const busy = isConfirming || isSending || isResending

  return (
    // Android bật edge-to-edge: màn không tự co khi bàn phím mở, nút ở chân
    // màn bị che — né bàn phím chỉ trên Android, iOS giữ bố cục cũ.
    <KeyboardAvoidingView
      style={[s.flex, { backgroundColor: pageBg }]}
      behavior="padding"
      enabled={Platform.OS === 'android'}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
      >
        {!showOtpStep ? (
          <>
            <OtpHero
              Icon={Smartphone}
              title={t('profile.verifyPhone.title')}
              isDark={isDark}
            >
              <Text
                style={[otpStyles.body, otpStyles.center, { color: subColor }]}
              >
                {t('profile.verifyPhone.smsWillBeSentTo')}
              </Text>
              <Text
                className="font-sans-semibold"
                style={[otpStyles.body, { color: textColor }]}
              >
                {userInfo.phonenumber}
              </Text>
            </OtpHero>
            <View
              style={[
                otpStyles.card,
                {
                  backgroundColor: isDark
                    ? colors.card.dark
                    : colors.card.light,
                },
              ]}
            >
              <Text style={[otpStyles.small, { color: subColor }]}>
                {t('profile.verifyPhone.sendHint')}
              </Text>
            </View>
          </>
        ) : (
          <OTPStepPhone
            phonenumber={userInfo.phonenumber}
            expiresAt={expiresAt}
            resendAvailableAt={resendAvailableAt}
            otpValue={otpValue}
            onOtpChange={handleOtpChange}
            isResending={isResending}
            isConfirming={isConfirming}
            onResend={handleResend}
            onExpired={handleExpired}
            isDark={isDark}
          />
        )}
      </ScrollView>

      {/* Chân màn cố định — cùng kiểu xác minh email */}
      <View
        style={[
          s.footer,
          {
            paddingBottom: insets.bottom + FOOTER_BOTTOM_EXTRA,
            backgroundColor: isDark ? colors.card.dark : colors.card.light,
            borderTopColor: isDark ? colors.border.dark : colors.border.light,
          },
        ]}
      >
        <Button
          variant="primary"
          className="h-12 rounded-full"
          disabled={
            showOtpStep
              ? isConfirming || otpValue.length !== 6 || otpExpired
              : isSending || isResending
          }
          onPress={showOtpStep ? handleVerify : handleSend}
        >
          {busy ? (
            <ActivityIndicator color={colors.white.light} />
          ) : (
            <Text className="font-sans-semibold text-sm text-primary-foreground">
              {showOtpStep
                ? t('profile.verify')
                : t('profile.sendVerifyPhoneNumber')}
            </Text>
          )}
        </Button>
      </View>

      <FloatingHeader title={headerTitle} onBack={handleBack} disableBlur />
    </KeyboardAvoidingView>
  )
}

function VerifyPhoneNumberScreen() {
  const { isTransitionComplete } = useScreenTransition()
  if (!isTransitionComplete) return <VerifyPhoneNumberSkeleton />
  return <VerifyPhoneNumberContent />
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  // Dưới vùng chuyển màu của header (STATIC_TOP_INSET + 78)
  content: {
    paddingTop: STATIC_TOP_INSET + 80,
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 16,
  },
  skeleton: { padding: 16, paddingTop: STATIC_TOP_INSET + 80, gap: 16 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})

VerifyPhoneNumberScreen.displayName = 'VerifyPhoneNumberScreen'
export default React.memo(VerifyPhoneNumberScreen)
