// Mặc định badge chuông không có viền (giữ như cũ ở mọi nơi); chỉ khi truyền
// badgeBorderColor (hero lễ hội) mới có viền.
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { NotificationBell } from '@/components/notification/notification-bell'

jest.mock('@/lib/navigation', () => ({ navigateNative: { push: jest.fn() } }))
jest.mock('@/stores/notification.store', () => ({
  useNotificationStore: (sel: (s: { unreadCount: number }) => unknown) =>
    sel({ unreadCount: 2 }),
}))
jest.mock('@/components/ui/text', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Text: require('react-native').Text,
}))
jest.mock('lucide-react-native', () => ({ Bell: () => null }))

const badgeStyle = () =>
  StyleSheet.flatten(screen.getByTestId('notification-badge').props.style) as {
    borderWidth?: number
    borderColor?: string
  }

describe('NotificationBell badge', () => {
  it('mặc định: không viền', () => {
    render(<NotificationBell color="#000" />)
    expect(badgeStyle().borderWidth).toBeUndefined()
    expect(badgeStyle().borderColor).toBeUndefined()
  })

  it('có badgeBorderColor: viền theo màu truyền vào', () => {
    render(<NotificationBell color="#000" badgeBorderColor="#FFFFFF" />)
    expect(badgeStyle().borderColor).toBe('#FFFFFF')
    expect(badgeStyle().borderWidth).toBeGreaterThan(0)
  })
})
