import { create } from 'zustand'

/**
 * Android: cảnh lễ hội đầu Home đang nằm dưới giờ / pin → thanh trạng thái
 * cần chữ sáng. Native stack đè <StatusBar> bằng option `statusBarStyle` của
 * màn trong stack gốc, nên stack gốc đọc cờ này để đè riêng màn (tabs); hết cờ
 * thì về theo theme (layouts/stack-with-master-transition.tsx).
 */
interface HomeStatusBarState {
  lightOverScene: boolean
  setLightOverScene: (value: boolean) => void
}

export const useHomeStatusBarStore = create<HomeStatusBarState>((set) => ({
  lightOverScene: false,
  setLightOverScene: (value) => set({ lightOverScene: value }),
}))
