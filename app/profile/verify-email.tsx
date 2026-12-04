/**
 * Xác minh email: nhập email → gửi mã → nhập mã 6 ký tự.
 *
 * BE mỗi tài khoản chỉ có một mã còn hiệu lực (10 phút); gửi mã mới khi mã cũ
 * còn hạn → 119017, và "gửi lại" luôn gửi tới email của MÃ CŨ (response không
 * cho biết email nào). Vì vậy app nhớ email đã gửi mã (`emailVerificationStatus
 * .email`), hiện email đó ở bước nhập mã, và không âm thầm "gửi lại" khi khách
 * vừa nhập email khác (xem `utils/email-verification.ts`).
 *
 * Giao diện đồng bộ Thông tin cá nhân: header chuyển màu như tab Tài khoản
 * (không blur), chân màn cố định.
 */
import { useQueryClient } from '@tanstack/react-query'
import { Mail, MailCheck } from 'lucide-react-native'
import React, {
  type ComponentType,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AnimatedCountdownText, OTPInput } from '@/components/auth'
import { FormInput } from '@/components/form'
import { FloatingHeader } from '@/components/navigation/floating-header'
import { Button, Skeleton } from '@/components/ui'
import { txIconTone } from '@/components/ui/recent-list-section'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { FOOTER_BOTTOM_EXTRA, STATIC_TOP_INSET } from '@/constants/status-bar'
import {
  useAnimatedCountdown,
  useConfirmEmailVerification,
  useCountdown,
  useProfile,
  useResendCooldown,
  useResendEmailVerification,
  useScreenTransition,
  useVerifyEmail,
  useZodForm,
} from '@/hooks'
import { navigateNative, scheduleTransitionTask } from '@/lib/navigation'
import { verifyEmailSchema, type TVerifyEmailSchema } from '@/schemas'
import { useAuthStore, useUserStore } from '@/stores'
import { showErrorToast, showToast } from '@/utils'
import { isPendingFor, onTokenExists } from '@/utils/email-verification'

/** Mã lỗi BE: tài khoản đang có mã xác minh email còn hiệu lực. */
const TOKEN_EXISTS = 119017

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

type TVerifyEmailFormSchema = Pick<TVerifyEmailSchema, 'email'>
const verifyEmailFormSchema = verifyEmailSchema.pick({ email: true })

const OTPStepEmail = React.memo(function OTPStepEmail({
  sentTo,
  expiresAt,
  resendAvailableAt,
  otp,
  onOtpChange,
  isResending,
  isConfirming,
  onResend,
  onBack,
  onExpired,
  isDark,
}: {
  /** Email đã gửi mã tới; undefined = không rõ (gửi lại tới email lần trước). */
  sentTo?: string
  expiresAt: string
  resendAvailableAt: string
  otp: string
  onOtpChange: (v: string) => void
  isResending: boolean
  isConfirming: boolean
  onResend: () => void
  onBack: () => void
  onExpired: () => void
  isDark: boolean
}) {
  const { t } = useTranslation('profile')

  const otpSeconds = useCountdown({ expiresAt, enabled: true })
  const resendSeconds = useCountdown({ expiresAt: resendAvailableAt })
  const otpShared = useAnimatedCountdown({ expiresAt, enabled: true })
  const otpExpired = otpSeconds === 0
  const canResend = resendSeconds <= 0 && !isConfirming
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const textColor = isDark ? colors.foreground.dark : colors.foreground.light
  const primary = isDark ? colors.primary.dark : colors.primary.light

  useEffect(() => {
    if (otpExpired) onExpired()
  }, [otpExpired, onExpired])

  return (
    <>
      <Hero
        Icon={MailCheck}
        title={t('profile.verifyEmailScreen.heroOtp')}
        isDark={isDark}
      >
        {sentTo ? (
          <>
            <Text style={[s.body, s.center, { color: subColor }]}>
              {t('profile.verifyEmailScreen.enterCodeSentTo')}
            </Text>
            <View style={s.sentRow}>
              <Text
                className="font-sans-semibold"
                style={[s.body, { color: textColor }]}
                numberOfLines={1}
              >
                {sentTo}
              </Text>
              <Text style={[s.body, { color: subColor }]}>·</Text>
              <TouchableOpacity
                onPress={onBack}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text
                  className="font-sans-semibold"
                  style={[s.body, { color: primary }]}
                >
                  {t('profile.verifyEmailScreen.change')}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={s.sentRow}>
            <Text style={[s.body, s.center, { color: subColor }]}>
              {t('profile.verifyEmailScreen.sentToPrevious')}
            </Text>
            <TouchableOpacity
              onPress={onBack}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text
                className="font-sans-semibold"
                style={[s.body, { color: primary }]}
              >
                {t('profile.verifyEmailScreen.change')}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </Hero>

      <OTPInput
        value={otp}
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

      {/* Gửi lại: một dòng chữ — đang chờ thì đếm giây, hết chờ thành link */}
      <View style={s.resendRow}>
        <Text style={[s.body, { color: subColor }]}>
          {t('profile.verifyEmailScreen.noCode')}
        </Text>
        {isResending ? (
          <ActivityIndicator size="small" color={primary} />
        ) : canResend ? (
          <TouchableOpacity
            onPress={onResend}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text
              className="font-sans-semibold"
              style={[s.body, { color: primary }]}
            >
              {t('profile.verifyEmailScreen.button.resend')}
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={[s.body, { color: subColor }]}>
            {t('profile.resendAfter', { seconds: resendSeconds })}
          </Text>
        )}
      </View>

      {!otpExpired && (
        <Text style={[s.small, s.center, { color: subColor }]}>
          {t('profile.verifyEmailScreen.otpHint')}
        </Text>
      )}
    </>
  )
})

/** Đầu màn: vòng icon trung tính + tiêu đề lớn + mô tả (kiểu app ngân hàng). */
const Hero = React.memo(function Hero({
  Icon,
  title,
  isDark,
  children,
}: {
  Icon: ComponentType<{ size?: number; color?: string }>
  title: string
  isDark: boolean
  children: ReactNode
}) {
  const tone = txIconTone(isDark)
  return (
    <View style={s.hero}>
      <View style={[s.heroDot, { backgroundColor: tone.bg }]}>
        <Icon size={26} color={tone.fg} />
      </View>
      <Text
        className="font-sans-bold"
        style={[
          s.heroTitle,
          { color: isDark ? colors.foreground.dark : colors.foreground.light },
        ]}
      >
        {title}
      </Text>
      {children}
    </View>
  )
})

const VerifyEmailSkeleton = React.memo(function VerifyEmailSkeleton() {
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
      <FloatingHeader
        title={t('profile.verifyEmailScreen.title')}
        disableBlur
      />
    </View>
  )
})

function VerifyEmailContent() {
  const { t } = useTranslation('profile')
  const isDark = useColorScheme() === 'dark'
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()

  const token = useAuthStore((st) => st.token)
  const userInfo = useUserStore((st) => st.userInfo)
  const status = useUserStore((st) => st.emailVerificationStatus)
  const setStatus = useUserStore((st) => st.setEmailVerificationStatus)
  const setUserInfo = useUserStore((st) => st.setUserInfo)

  const [otp, setOtp] = useState('')
  const [otpExpired, setOtpExpired] = useState(false)
  // Bước hiển thị tách khỏi trạng thái mã: "Nhập lại email" chỉ đổi bước,
  // vẫn nhớ mã đang chờ (cần để xử lý 119017 cho đúng email)
  const [step, setStep] = useState<'email' | 'otp'>(() =>
    status && new Date(status.expiresAt).getTime() > Date.now()
      ? 'otp'
      : 'email',
  )
  const { resendAvailableAt, restartResendCooldown } = useResendCooldown()

  const expiresAt = status?.expiresAt
  const showOtpStep = step === 'otp' && !!expiresAt

  const { control, handleSubmit, reset } = useZodForm<TVerifyEmailFormSchema>(
    verifyEmailFormSchema,
    {
      defaultValues: { email: userInfo?.email ?? '' },
      mode: 'onSubmit',
      reValidateMode: 'onBlur',
    },
  )

  useEffect(() => {
    if (!userInfo) navigateNative.back()
  }, [userInfo])

  // Mở màn khi mã đã hết hạn: xoá trạng thái cũ
  useEffect(() => {
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      setStatus(null)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    reset({ email: userInfo?.email ?? '' })
  }, [userInfo?.email, reset])

  const { refetch: refetchProfile } = useProfile()
  const { mutate: verifyEmail, isPending: isSending } = useVerifyEmail()
  const { mutate: confirmOtp, isPending: isConfirming } =
    useConfirmEmailVerification()
  const { mutate: resendOtp, isPending: isResending } =
    useResendEmailVerification()

  const handleBack = useCallback(() => {
    if (showOtpStep) {
      setStep('email')
      setOtp('')
      setOtpExpired(false)
    } else {
      navigateNative.back()
    }
  }, [showOtpStep])

  const toOtp = useCallback(
    (expiresAtIso: string, email: string | undefined) => {
      setStatus({ expiresAt: applyOtpBuffer(expiresAtIso), email })
      setOtp('')
      setOtpExpired(false)
      setStep('otp')
    },
    [setStatus],
  )

  const showFailure = useCallback(
    (err: unknown) => {
      const code = errorCode(err)
      if (typeof code === 'number') showErrorToast(code)
      else showToast(t('profile.verifyEmailFailed'), 'error')
    },
    [t],
  )

  const handleResendOtp = useCallback(() => {
    resendOtp(undefined, {
      onSuccess: (res) => {
        // BE gửi lại tới email của mã đang có — giữ email đã nhớ
        toOtp(res.result.expiresAt, status?.email)
        restartResendCooldown()
        showToast(t('profile.verifyEmailScreen.toast.resendSuccess'))
      },
      onError: showFailure,
    })
  }, [resendOtp, toOtp, status?.email, restartResendCooldown, t, showFailure])

  const handleSendEmail = useCallback(
    ({ email }: TVerifyEmailFormSchema) => {
      if (!token) {
        navigateNative.back()
        return
      }
      const target = email.trim()
      // Còn mã cho đúng email này: dùng mã đó, không gửi lại
      if (isPendingFor(status, target, Date.now())) {
        setOtp('')
        setOtpExpired(false)
        setStep('otp')
        return
      }
      verifyEmail(
        { email: target, accessToken: token },
        {
          onSuccess: (res) => {
            toOtp(res.result.expiresAt, target)
            restartResendCooldown()
            showToast(t('profile.verifyEmailScreen.toast.sent'))
          },
          onError: (err: unknown) => {
            if (errorCode(err) !== TOKEN_EXISTS) {
              showFailure(err)
              return
            }
            const next = onTokenExists(status, Date.now())
            if (next.kind === 'use-pending') {
              // "Gửi lại" của BE sẽ gửi tới email cũ — báo rõ, không gửi
              showToast(
                t('profile.verifyEmailScreen.pendingOther', {
                  email: next.email,
                }),
                'warning',
              )
              setOtp('')
              setOtpExpired(false)
              setStep('otp')
              return
            }
            // Không biết email của mã đang có: gửi lại và nói thật là gửi
            // tới email lần trước
            resendOtp(undefined, {
              onSuccess: (res) => {
                toOtp(res.result.expiresAt, undefined)
                restartResendCooldown()
                showToast(t('profile.verifyEmailScreen.toast.resendSuccess'))
              },
              onError: showFailure,
            })
          },
        },
      )
    },
    [
      token,
      status,
      verifyEmail,
      resendOtp,
      toOtp,
      restartResendCooldown,
      showFailure,
      t,
    ],
  )

  const handleVerifyOtp = useCallback(() => {
    const normalizedOtp = otp.toUpperCase()
    if (normalizedOtp.length !== 6) return
    const verified = status?.email
    confirmOtp(normalizedOtp, {
      onSuccess: () => {
        // Thông tin cá nhân hiện "Đã xác minh" ngay — không chờ tải lại hồ sơ
        const current = useUserStore.getState().userInfo
        if (current) {
          setUserInfo({
            ...current,
            ...(verified ? { email: verified } : {}),
            isVerifiedEmail: true,
          })
        }
        showToast(t('profile.verifyEmailSuccessfully'))
        navigateNative.back()
        // Xoá trạng thái sau khi chuyển màn — không nháy về bước nhập email
        scheduleTransitionTask(() => setStatus(null))
        refetchProfile()
          .then(({ data }) => {
            if (data?.result) setUserInfo(data.result)
          })
          .catch(() => {
            void queryClient.invalidateQueries({ queryKey: ['profile'] })
          })
      },
      onError: () => setOtp(''),
    })
  }, [
    otp,
    status?.email,
    confirmOtp,
    setUserInfo,
    setStatus,
    refetchProfile,
    queryClient,
    t,
  ])

  const handleOtpChange = useCallback((v: string) => setOtp(v), [])
  const handleExpired = useCallback(() => setOtpExpired(true), [])

  const headerTitle = useMemo(
    () =>
      showOtpStep
        ? t('profile.verifyEmailScreen.otpInputTitle')
        : t('profile.verifyEmailScreen.title'),
    [showOtpStep, t],
  )

  if (!userInfo) return null

  const pageBg = isDark ? colors.background.dark : colors.background.light
  const busy = isConfirming || isSending || isResending

  return (
    <View style={[s.flex, { backgroundColor: pageBg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
      >
        {!showOtpStep ? (
          <>
            <Hero
              Icon={Mail}
              title={t('profile.verifyEmailScreen.heroEmail')}
              isDark={isDark}
            >
              <Text
                style={[
                  s.body,
                  s.center,
                  { color: isDark ? colors.gray[400] : colors.gray[500] },
                ]}
              >
                {t('profile.verifyEmailScreen.description.email')}
              </Text>
            </Hero>
            <View
              style={[
                s.card,
                {
                  backgroundColor: isDark
                    ? colors.card.dark
                    : colors.card.light,
                },
              ]}
            >
              <FormInput
                control={control}
                name="email"
                label={t('profile.verifyEmailScreen.label.email')}
                keyboardType="email-address"
              />
              <Text
                style={[
                  s.small,
                  { color: isDark ? colors.gray[400] : colors.gray[500] },
                ]}
              >
                {t('profile.verifyEmailScreen.emailHelp')}
              </Text>
            </View>
          </>
        ) : (
          <OTPStepEmail
            sentTo={status?.email}
            expiresAt={expiresAt}
            resendAvailableAt={resendAvailableAt}
            otp={otp}
            onOtpChange={handleOtpChange}
            isResending={isResending}
            isConfirming={isConfirming}
            onResend={handleResendOtp}
            onBack={handleBack}
            onExpired={handleExpired}
            isDark={isDark}
          />
        )}
      </ScrollView>

      {/* Chân màn cố định — cùng kiểu chân sheet sửa thông tin */}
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
              ? isConfirming || otp.length !== 6 || otpExpired
              : isSending || isResending
          }
          onPress={
            showOtpStep ? handleVerifyOtp : handleSubmit(handleSendEmail)
          }
        >
          {busy ? (
            <ActivityIndicator color={colors.white.light} />
          ) : (
            <Text className="font-sans-semibold text-sm text-primary-foreground">
              {showOtpStep
                ? t('profile.verifyEmailScreen.button.verify')
                : t('profile.verifyEmailScreen.button.send')}
            </Text>
          )}
        </Button>
      </View>

      <FloatingHeader title={headerTitle} onBack={handleBack} disableBlur />
    </View>
  )
}

function VerifyEmailScreen() {
  const { isTransitionComplete } = useScreenTransition()
  if (!isTransitionComplete) return <VerifyEmailSkeleton />
  return <VerifyEmailContent />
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
  body: { fontSize: 14 },
  small: { fontSize: 12 },
  center: { textAlign: 'center' },
  hero: { alignItems: 'center', gap: 6, marginBottom: 8 },
  heroDot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  heroTitle: { fontSize: 18 },
  sentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  card: { borderRadius: 16, padding: 16, gap: 8 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})

VerifyEmailScreen.displayName = 'VerifyEmailScreen'
export default React.memo(VerifyEmailScreen)
