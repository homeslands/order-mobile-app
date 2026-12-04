/**
 * NotificationBell — bell icon with unread badge count.
 *
 * Subscribes to notification store unread count (atomic selector).
 * Pressable → navigates to notification list screen.
 */
import { Bell } from 'lucide-react-native'
import React, { memo, useCallback } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { colors } from '@/constants'
import { navigateNative } from '@/lib/navigation'
import { useNotificationStore } from '@/stores/notification.store'
import { Text } from '@/components/ui/text'

export const NotificationBell = memo(function NotificationBell({
  color,
  size = 22,
  badgeBorderColor,
}: {
  color: string
  size?: number
  /** Viền badge, cho nền ảnh gần màu đỏ của badge (vd. cảnh lễ hội). */
  badgeBorderColor?: string
}) {
  const unreadCount = useNotificationStore((s) => s.unreadCount)

  const handlePress = useCallback(() => {
    navigateNative.push(
      '/notification' as Parameters<typeof navigateNative.push>[0],
    )
  }, [])

  return (
    <Pressable onPress={handlePress} hitSlop={8} style={s.container}>
      <Bell size={size} color={color} />
      {unreadCount > 0 && (
        <View
          testID="notification-badge"
          style={[
            s.badge,
            badgeBorderColor !== undefined && {
              borderWidth: 1.5,
              borderColor: badgeBorderColor,
            },
          ]}
        >
          <Text style={s.badgeText}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </Text>
        </View>
      )}
    </Pressable>
  )
})

const s = StyleSheet.create({
  container: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.destructive.light,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
})
