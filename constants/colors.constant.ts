/**
 * Color constants based on CSS variables from app/global.css
 * These colors match the design system defined in Tailwind config
 */

import { getActivePrimary } from '@/lib/seasonal-theme/active-palette'

interface ColorConstants {
  white: {
    light: string
    dark: string
  }
  card: {
    light: string
    dark: string
  }
  destructive: {
    light: string
    dark: string
  }
  primary: {
    light: string
    dark: string
  }
  background: {
    light: string
    dark: string
  }
  foreground: {
    light: string
    dark: string
  }
  mutedForeground: {
    light: string
    dark: string
  }
  border: {
    light: string
    dark: string
  }
  /** Đường kẻ danh sách kiểu iOS (UIColor.separator) */
  separator: {
    light: string
    dark: string
  }
  /** Tailwind gray scale — Zinc-based */
  gray: {
    50: string
    100: string
    200: string
    300: string
    400: string
    500: string
    600: string
    700: string
    800: string
    900: string
  }
  success: {
    light: string
    dark: string
    bgLight: string
    bgDark: string
    borderLight: string
    borderDark: string
    iconBgLight: string
    iconBgDark: string
    /** Nền đặc tươi cho nhãn chữ trắng (green-600) */
    solid: string
  }
  warning: {
    light: string
    dark: string
    bgLight: string
    bgDark: string
    borderLight: string
    borderDark: string
    iconBgLight: string
    iconBgDark: string
    textLight: string
    textDark: string
    /** Nền đặc tươi cho nhãn chữ trắng (amber-600) */
    solid: string
  }
}

export const colors: ColorConstants = {
  white: {
    light: '#ffffff',
    dark: '#ffffff',
  },
  card: {
    light: '#ffffff',
    dark: '#1c1c1e',
  },
  // Destructive colors (from --destructive CSS variable)
  // Light: hsl(0, 84.2%, 60.2%) ≈ #ef4444
  // Dark: iOS systemRed dark = #FF453A
  destructive: {
    light: '#ef4444',
    dark: '#FF453A',
  },

  // Primary colors (from --primary CSS variable)
  // Light: hsl(35, 93%, 55%) = #F7A737
  // Dark: hsl(35, 70%, 53%) = #D68910
  // Getter: trong mùa lễ trả màu chủ đề, ngoài mùa trả đúng màu mặc định.
  // Đọc lúc render, đừng chép/destructure ở phạm vi module kẻo đóng băng màu.
  primary: {
    get light() {
      return getActivePrimary('light') ?? '#F7A737'
    },
    get dark() {
      return getActivePrimary('dark') ?? '#D68910'
    },
  },

  // Background colors (from --background CSS variable)
  // Light: hsl(210, 15%, 95%) = #F0F2F5
  // Dark: iOS systemBackground = #000000 (pure black)
  background: {
    light: '#F0F2F5',
    dark: '#000000',
  },

  // Foreground colors (from --foreground CSS variable)
  // Light: hsl(20, 14.3%, 4.1%) = #0a0a0a
  // Dark: hsl(60, 9.1%, 97.8%) = #fafafa
  foreground: {
    light: '#0a0a0a',
    dark: '#fafafa',
  },

  // Muted foreground colors (from --muted-foreground CSS variable)
  // Light: hsl(25, 5.3%, 44.7%) = #6b7280
  // Dark: hsl(24, 5.4%, 63.9%) = #9ca3af
  mutedForeground: {
    light: '#6b7280',
    dark: '#9ca3af',
  },

  // Border colors (from --border CSS variable)
  // Light: hsl(20, 5.9%, 90%) = #e5e7eb
  // Dark: iOS opaqueSeparator = #38383A
  border: {
    light: '#e5e7eb',
    dark: '#38383A',
  },

  // Đường kẻ giữa các dòng danh sách — iOS UIColor.separator
  separator: {
    light: 'rgba(60,60,67,0.29)',
    dark: 'rgba(84,84,88,0.65)',
  },

  // Tailwind gray scale (matches gray-50 → gray-900)
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },

  // Success colors (green) for verified status
  // Light: #22c55e (green-500)
  // Dark: #4ade80 (green-400)
  success: {
    light: '#22c55e',
    dark: '#4ade80',
    // Background colors
    bgLight: '#f0fdf4', // green-50
    bgDark: 'rgba(20, 83, 45, 0.2)', // green-900/20
    // Border colors
    borderLight: '#bbf7d0', // green-200
    borderDark: '#166534', // green-800
    // Icon background colors
    iconBgLight: '#dcfce7', // green-100
    iconBgDark: '#166534', // green-800
    solid: '#16a34a', // green-600
  },

  // Warning colors (amber) for unverified status
  // Light: #f59e0b (amber-500)
  // Dark: #fbbf24 (amber-400)
  warning: {
    light: '#f59e0b',
    dark: '#fbbf24',
    // Background colors
    bgLight: '#fffbeb', // amber-50
    bgDark: 'rgba(120, 53, 15, 0.2)', // amber-900/20
    // Border colors
    borderLight: '#fde68a', // amber-200
    borderDark: '#92400e', // amber-800
    // Icon background colors
    iconBgLight: '#fef3c7', // amber-100
    iconBgDark: '#92400e', // amber-800
    // Text colors
    textLight: '#b45309', // amber-700
    textDark: '#fcd34d', // amber-300
    solid: '#d97706', // amber-600
  },
}
