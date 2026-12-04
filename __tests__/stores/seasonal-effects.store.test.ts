import { useSeasonalEffectsStore } from '@/stores/seasonal-effects.store'

describe('seasonal-effects.store', () => {
  it('mặc định bật hiệu ứng', () => {
    expect(useSeasonalEffectsStore.getState().effectsEnabled).toBe(true)
    expect(useSeasonalEffectsStore.getState().lastFireworksDate).toBeNull()
  })

  it('tắt hiệu ứng được ghi xuống storage', async () => {
    useSeasonalEffectsStore.getState().setEffectsEnabled(false)
    const stored = await useSeasonalEffectsStore.persist
      .getOptions()
      .storage?.getItem('seasonal-effects-storage')
    expect(stored).toMatchObject({ state: { effectsEnabled: false } })
    useSeasonalEffectsStore.getState().setEffectsEnabled(true)
  })

  it('ghi nhớ ngày bắn pháo hoa gần nhất', () => {
    useSeasonalEffectsStore.getState().setLastFireworksDate('2027-02-06')
    expect(useSeasonalEffectsStore.getState().lastFireworksDate).toBe(
      '2027-02-06',
    )
  })
})
