/**
 * Mở danh bạ hệ thống để chọn một người nhận. iOS: picker hệ thống không cần
 * quyền. Android: cần READ_CONTACTS — xin ngay lúc khách bấm, không lúc mở
 * màn.
 */
import * as Contacts from 'expo-contacts'
import { Platform } from 'react-native'

import { phonesFromContact } from '@/utils/contact-phone'

export type PickContactResult =
  | { status: 'picked'; phones: string[] }
  | { status: 'cancelled' }
  | { status: 'denied' }

export async function pickContactPhone(): Promise<PickContactResult> {
  if (Platform.OS === 'android') {
    const { granted } = await Contacts.requestPermissionsAsync()
    if (!granted) return { status: 'denied' }
  }
  const contact = await Contacts.presentContactPickerAsync()
  if (!contact) return { status: 'cancelled' }
  return { status: 'picked', phones: phonesFromContact(contact) }
}
