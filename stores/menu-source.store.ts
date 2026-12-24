import { create } from 'zustand'

export type MenuSource = 'all' | 'package'

interface IMenuSourceStore {
  source: MenuSource
  setSource: (source: MenuSource) => void
}

/** Nguồn món của tab Menu: toàn bộ menu hay món trong gói. Không persist. */
export const useMenuSourceStore = create<IMenuSourceStore>((set) => ({
  source: 'all',
  setSource: (source) => set({ source }),
}))
