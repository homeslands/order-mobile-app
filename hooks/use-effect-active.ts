import { useIsFocused } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { AppState, type AppStateStatus } from 'react-native'

// 'unknown' (chưa biết lúc khởi động) coi như đang active.
const isActive = (state: AppStateStatus) =>
  state !== 'background' && state !== 'inactive'

/** Hiệu ứng chỉ chạy khi màn đang focus và app đang active. */
export function useEffectActive(): boolean {
  const focused = useIsFocused()
  const [appActive, setAppActive] = useState(isActive(AppState.currentState))

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) =>
      setAppActive(isActive(state)),
    )
    return () => sub.remove()
  }, [])

  return focused && appActive
}
