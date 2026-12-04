/**
 * Sheet thêm / sửa người nhận khi tặng thẻ qua số điện thoại. Tra tài khoản
 * ngay khi đủ số (useUserByPhone); chỉ thêm được khi số có tài khoản Trend và
 * chưa có trong danh sách. Tên lấy từ tài khoản — không có ô nhập tên.
 */
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet'
import { BookUser, Check, Minus, Plus, UserX, X } from 'lucide-react-native'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDebounce } from 'use-debounce'

import type { RecipientValue } from '@/components/gift-card/recipient-list'
import { GlassSheetBackground } from '@/components/ui/glass-sheet-background'
import { Text } from '@/components/ui/text'
import { colors } from '@/constants'
import { useUserByPhone } from '@/hooks/use-users'
import { pickContactPhone } from '@/lib/pick-contact-phone'
import { cleanPersonName } from '@/utils/card-order-display'
import {
  findDuplicateRecipient,
  lookupState,
  maskPhone,
  nameInitials,
  normalizePhone,
} from '@/utils/recipient-display'
import type { RecentRecipient } from '@/utils/recent-recipients'

const PHONE_REGEX = /^0[0-9]{9,10}$/
const MESSAGE_MAX = 200
const SNAP_POINTS = ['85%']

interface RecipientSheetProps {
  visible: boolean
  /** Đổi mỗi lần mở — dựng lại phần thân để nạp đúng dữ liệu (và tránh lỗi
   *  defaultValue của BottomSheetTextInput khi đổi giá trị từ ngoài). */
  sessionKey: number
  /** null = thêm mới; có giá trị = sửa đúng dòng đó. */
  editing: { index: number; value: RecipientValue } | null
  recipients: RecipientValue[]
  /** Số thẻ tối đa mỗi người nhận. */
  maxQty: number
  primaryColor: string
  onSubmit: (value: RecipientValue, index: number | null) => void
  onClose: () => void
  /** Người nhận gần đây — chip chạm để điền số (ẩn khi đang sửa). */
  recentRecipients?: RecentRecipient[]
  /** Số chưa có tài khoản: chuyển sang "Gửi mã thẻ" (không truyền = ẩn nút). */
  onSendCodeInstead?: () => void
  /** Số thẻ khởi đầu khi thêm mới (gợi ý từ số mã đã chọn trước đó). */
  defaultQty?: number
}

export const RecipientSheet = memo(function RecipientSheet({
  visible,
  sessionKey,
  editing,
  recipients,
  maxQty,
  primaryColor,
  onSubmit,
  onClose,
  recentRecipients,
  onSendCodeInstead,
  defaultQty,
}: RecipientSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null)

  useEffect(() => {
    if (visible) sheetRef.current?.present()
    else sheetRef.current?.dismiss()
  }, [visible])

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

  return (
    // Chiều cao cố định + extend như sheet giao hàng: sheet tự co giãn thì khi
    // khối kết quả tra hiện ra, chiều cao đổi mà không tính lại bàn phím —
    // kết quả, số thẻ, nút Thêm bị bàn phím che
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={SNAP_POINTS}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundComponent={GlassSheetBackground}
      onDismiss={onClose}
      keyboardBehavior="extend"
      keyboardBlurBehavior="restore"
    >
      <BottomSheetScrollView keyboardShouldPersistTaps="handled">
        <RecipientSheetBody
          key={sessionKey}
          editing={editing}
          recipients={recipients}
          maxQty={maxQty}
          primaryColor={primaryColor}
          onSubmit={onSubmit}
          recentRecipients={recentRecipients}
          onSendCodeInstead={onSendCodeInstead}
          defaultQty={defaultQty}
        />
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
})

type BodyProps = Omit<RecipientSheetProps, 'visible' | 'onClose' | 'sessionKey'>

function RecipientSheetBody({
  editing,
  recipients,
  maxQty,
  primaryColor,
  onSubmit,
  recentRecipients = EMPTY_RECENT,
  onSendCodeInstead,
  defaultQty = 1,
}: BodyProps) {
  const { t } = useTranslation('giftCard')
  const isDark = useColorScheme() === 'dark'
  const { bottom } = useSafeAreaInsets()
  const textColor = isDark ? colors.gray[50] : colors.gray[900]
  const subColor = isDark ? colors.gray[400] : colors.gray[500]
  const fieldBorder = isDark ? colors.border.dark : colors.gray[200]
  const fieldBg = isDark ? colors.background.dark : colors.gray[50]
  const cardBg = isDark ? colors.card.dark : colors.white.light
  const successColor = isDark ? colors.success.dark : colors.success.solid
  const dangerColor = isDark
    ? colors.destructive.dark
    : colors.destructive.light

  const [phoneText, setPhoneText] = useState(editing?.value.phone ?? '')
  // Ô số không điều khiển (defaultValue): điền / xoá từ ngoài thì dựng lại ô
  // — đổi defaultValue sau khi dựng không đổi chữ trên ô native
  const [inputKey, setInputKey] = useState(0)
  const fillPhone = useCallback((value: string) => {
    setPhoneText(value)
    setInputKey((k) => k + 1)
  }, [])
  const [contactDenied, setContactDenied] = useState(false)
  const [qty, setQty] = useState(
    editing?.value.quantity ?? Math.min(maxQty, Math.max(1, defaultQty)),
  )
  const [message, setMessage] = useState(editing?.value.message ?? '')

  const phone = normalizePhone(phoneText)
  const phoneValid = PHONE_REGEX.test(phone)
  const [debouncedPhone] = useDebounce(phone, 400)
  const { data: user, isFetching } = useUserByPhone(debouncedPhone)
  // Kết quả tra chỉ tính khi khớp số đang gõ (đang chờ debounce = đang tra)
  const settled = debouncedPhone === phone
  const state = lookupState({
    phoneValid,
    isFetching: isFetching || !settled,
    found: !!user,
  })
  const duplicateIndex = phoneValid
    ? findDuplicateRecipient(recipients, phone, editing?.index)
    : -1
  const isDuplicate = duplicateIndex >= 0
  const duplicate = isDuplicate ? recipients[duplicateIndex] : null
  const userName = useMemo(
    () =>
      user
        ? cleanPersonName(`${user.firstName ?? ''} ${user.lastName ?? ''}`)
        : '',
    [user],
  )
  const canSubmit = state === 'found' && !isDuplicate && !!user

  const handleSubmit = useCallback(() => {
    if (!canSubmit || !user) return
    onSubmit(
      {
        recipientSlug: user.slug,
        phone,
        name: userName,
        quantity: qty,
        message: message.trim(),
      },
      editing?.index ?? null,
    )
  }, [canSubmit, user, onSubmit, phone, userName, qty, message, editing])

  const clearPhone = useCallback(() => fillPhone(''), [fillPhone])

  const handlePickContact = useCallback(async () => {
    const res = await pickContactPhone()
    if (res.status === 'denied') {
      setContactDenied(true)
      return
    }
    if (res.status !== 'picked' || res.phones.length === 0) return
    setContactDenied(false)
    if (res.phones.length === 1) {
      fillPhone(res.phones[0])
      return
    }
    // Liên hệ có nhiều số: hỏi chọn số nào (tối đa 4 số)
    Alert.alert(t('recipientForm.pickNumber'), undefined, [
      ...res.phones.slice(0, 4).map((p) => ({
        text: p,
        onPress: () => fillPhone(p),
      })),
      { text: t('recipientForm.cancel'), style: 'cancel' as const },
    ])
  }, [fillPhone, t])
  const dec = useCallback(() => setQty((q) => Math.max(1, q - 1)), [])
  const inc = useCallback(
    () => setQty((q) => Math.min(maxQty, q + 1)),
    [maxQty],
  )

  return (
    <View style={[b.wrap, { paddingBottom: bottom + 16 }]}>
      <Text style={[b.title, { color: textColor }]}>
        {editing
          ? t('recipientForm.sheetTitleEdit')
          : t('recipientForm.sheetTitleAdd')}
      </Text>

      <Text style={[b.label, { color: subColor }]}>
        {t('recipientForm.phone')}
      </Text>
      <View
        style={[
          b.phoneBox,
          {
            borderColor: phoneValid ? primaryColor : fieldBorder,
            backgroundColor: fieldBg,
          },
        ]}
      >
        <BottomSheetTextInput
          key={inputKey}
          defaultValue={phoneText}
          onChangeText={setPhoneText}
          placeholder={t('recipientForm.phonePlaceholder')}
          placeholderTextColor={subColor}
          keyboardType="phone-pad"
          autoFocus={!editing}
          maxLength={15}
          style={[b.phoneInput, { color: textColor }]}
        />
        {!!phoneText && (
          <Pressable
            onPress={clearPhone}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('recipientForm.clearPhone')}
          >
            <X size={18} color={subColor} />
          </Pressable>
        )}
        <Pressable
          testID="recipient-pick-contact"
          onPress={handlePickContact}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('recipientForm.pickContact')}
        >
          <BookUser size={20} color={primaryColor} />
        </Pressable>
      </View>
      {contactDenied && (
        <Text style={[b.hint, { color: subColor }]}>
          {t('recipientForm.contactDenied')}
        </Text>
      )}

      {/* Người nhận gần đây — chạm để điền số (không hiện khi đang sửa) */}
      {!editing && recentRecipients.length > 0 && (
        <View testID="recent-chips" style={b.recentWrap}>
          <Text style={[b.label, { color: subColor }]}>
            {t('recipientForm.recent')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={b.recentRow}
          >
            {recentRecipients.map((r, i) => (
              <TouchableOpacity
                key={r.phone}
                testID={`recent-chip-${i}`}
                onPress={() => fillPhone(r.phone)}
                activeOpacity={0.6}
                accessibilityRole="button"
                style={[
                  b.chip,
                  { borderColor: fieldBorder, backgroundColor: cardBg },
                ]}
              >
                <InitialsAvatar name={r.name} color={primaryColor} size={26} />
                <Text
                  style={[b.chipText, { color: textColor }]}
                  numberOfLines={1}
                >
                  {r.name || maskPhone(r.phone)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Kết quả tra tài khoản — cùng bố cục với dòng trong danh sách người
          nhận (avatar 40, tên 16, dòng phụ 14) ở mọi trạng thái */}
      {(isDuplicate || state !== 'idle') && (
        <View
          testID="recipient-lookup"
          style={[
            b.lookup,
            { backgroundColor: cardBg, borderColor: fieldBorder },
          ]}
        >
          {duplicate ? (
            <>
              <InitialsAvatar name={duplicate.name} color={primaryColor} />
              <View style={b.lookupText}>
                <Text
                  style={[b.lookupTitle, { color: textColor }]}
                  numberOfLines={1}
                >
                  {cleanPersonName(duplicate.name) ||
                    maskPhone(duplicate.phone)}
                </Text>
                <Text style={[b.lookupSub, { color: dangerColor }]}>
                  {t('recipientForm.duplicate')}
                </Text>
              </View>
            </>
          ) : state === 'searching' ? (
            <>
              <View style={[b.avatar, { backgroundColor: fieldBg }]}>
                <ActivityIndicator size="small" color={subColor} />
              </View>
              <Text style={[b.lookupTitle, b.lookupText, { color: subColor }]}>
                {t('recipientForm.searching')}
              </Text>
            </>
          ) : state === 'found' ? (
            <>
              <InitialsAvatar
                testID="recipient-lookup-avatar"
                name={userName}
                color={primaryColor}
              />
              <View style={b.lookupText}>
                <Text
                  style={[b.lookupTitle, { color: textColor }]}
                  numberOfLines={1}
                >
                  {userName || maskPhone(phone)}
                </Text>
                <View style={b.lookupStatus}>
                  <Check size={14} color={successColor} strokeWidth={3} />
                  <Text style={[b.lookupSub, { color: successColor }]}>
                    {t('recipientForm.found')}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <>
              <View style={[b.avatar, { backgroundColor: `${dangerColor}1A` }]}>
                <UserX size={18} color={dangerColor} />
              </View>
              <View style={b.lookupText}>
                <Text style={[b.lookupTitle, { color: textColor }]}>
                  {t('recipientForm.notFoundTitle')}
                </Text>
                <Text style={[b.lookupSub, { color: subColor }]}>
                  {t('recipientForm.notFound')}
                </Text>
                {!!onSendCodeInstead && (
                  <TouchableOpacity
                    onPress={onSendCodeInstead}
                    activeOpacity={0.6}
                    accessibilityRole="button"
                    style={[b.sendCode, { borderColor: primaryColor }]}
                  >
                    <Text
                      className="font-sans-semibold"
                      style={[b.sendCodeText, { color: primaryColor }]}
                    >
                      {t('recipientForm.sendCodeInstead')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>
      )}

      {/* Số thẻ */}
      <View style={[b.qtyRow, !canSubmit && b.dim]}>
        <Text style={[b.qtyLabel, { color: textColor }]}>
          {t('recipientForm.cardsToGift')}
        </Text>
        <View style={b.stepper}>
          <Pressable
            testID="recipient-sheet-dec"
            onPress={dec}
            disabled={qty <= 1}
            hitSlop={6}
            style={[b.stepBtn, { borderColor: fieldBorder }, qty <= 1 && b.dim]}
          >
            <Minus size={16} color={textColor} />
          </Pressable>
          <Text
            testID="recipient-sheet-qty"
            style={[b.qty, { color: textColor }]}
          >
            {qty}
          </Text>
          <Pressable
            testID="recipient-sheet-inc"
            onPress={inc}
            disabled={qty >= maxQty}
            hitSlop={6}
            style={[
              b.stepBtn,
              { borderColor: fieldBorder },
              qty >= maxQty && b.dim,
            ]}
          >
            <Plus size={16} color={textColor} />
          </Pressable>
        </View>
      </View>

      {/* Lời nhắn */}
      <Text style={[b.label, { color: subColor }]}>
        {t('recipientForm.messageOptional')}
      </Text>
      <View
        style={[
          b.messageBox,
          { borderColor: fieldBorder, backgroundColor: fieldBg },
        ]}
      >
        <BottomSheetTextInput
          defaultValue={message}
          onChangeText={setMessage}
          placeholder={t('recipientForm.messagePlaceholder')}
          placeholderTextColor={subColor}
          maxLength={MESSAGE_MAX}
          multiline
          style={[b.messageInput, { color: textColor }]}
        />
        <Text style={[b.counter, { color: subColor }]}>
          {`${message.length}/${MESSAGE_MAX}`}
        </Text>
      </View>

      <Pressable
        testID="recipient-sheet-submit"
        onPress={handleSubmit}
        disabled={!canSubmit}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit }}
        style={[
          b.submit,
          { backgroundColor: primaryColor },
          !canSubmit && b.submitOff,
        ]}
      >
        <Text style={b.submitText}>
          {editing ? t('recipientForm.save') : t('checkout.addRecipient')}
        </Text>
      </Pressable>
    </View>
  )
}

/** Avatar chữ cái — giống dòng trong RecipientList. */
function InitialsAvatar({
  name,
  color,
  testID,
  size = AVATAR,
}: {
  name?: string
  color: string
  testID?: string
  size?: number
}) {
  return (
    <View
      testID={testID}
      style={[
        b.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: `${color}22`,
        },
      ]}
    >
      <Text
        style={[
          b.avatarText,
          { color, fontSize: size < AVATAR ? 11 : b.avatarText.fontSize },
        ]}
      >
        {nameInitials(name)}
      </Text>
    </View>
  )
}

const EMPTY_RECENT: RecentRecipient[] = []

const AVATAR = 40

const b = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 4, gap: 8 },
  title: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 6 },
  phoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 50,
    gap: 8,
  },
  phoneInput: { flex: 1, fontSize: 18, fontWeight: '600', letterSpacing: 0.5 },
  hint: { fontSize: 12 },
  recentWrap: { gap: 6 },
  recentRow: { gap: 8, paddingRight: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
    maxWidth: 180,
  },
  chipText: { fontSize: 14, flexShrink: 1 },
  sendCode: {
    alignSelf: 'flex-start',
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sendCodeText: { fontSize: 13 },
  lookup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  lookupText: { flex: 1, minWidth: 0, gap: 2 },
  lookupTitle: { fontSize: 16, fontWeight: '600' },
  lookupSub: { fontSize: 14, lineHeight: 19 },
  lookupStatus: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800' },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  qtyLabel: { fontSize: 14, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: { fontSize: 16, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  dim: { opacity: 0.4 },
  messageBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 22,
    minHeight: 64,
  },
  messageInput: { fontSize: 14, minHeight: 32 },
  counter: { position: 'absolute', right: 10, bottom: 6, fontSize: 11 },
  submit: {
    marginTop: 12,
    borderRadius: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitOff: { opacity: 0.4 },
  submitText: { color: colors.white.light, fontSize: 15, fontWeight: '800' },
})
