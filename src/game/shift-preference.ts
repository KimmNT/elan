/** Working minutes per 09:00–17:00 shift. The choice belongs to this browser, outside the salon save. */
export const shiftLengths = [4, 6, 8] as const
export type ShiftLength = typeof shiftLengths[number]
const key = 'elan.shiftMinutes.v2'
const legacyKey = 'elan.shiftMinutes'
type Store = Pick<Storage, 'getItem' | 'setItem'>

function read(store: Store | null): ShiftLength {
  try {
    const value = store?.getItem(key)
    if (value != null) return shiftLengths.find(minutes => String(minutes) === value) ?? 4
    // Convert the previous 8/12/16-minute choices into their equivalent speed tiers.
    const legacy = store?.getItem(legacyKey)
    return shiftLengths.find(minutes => String(minutes * 2) === legacy) ?? 4
  } catch { return 4 }
}

export function shiftControls(store: Store | null) {
  let minutes = read(store)
  return {
    get: () => minutes,
    refresh() { minutes = read(store) },
    set(value: ShiftLength) {
      if (!shiftLengths.includes(value)) return false
      minutes = value
      if (!store) return false
      try {
        store.setItem(key, String(value))
        return true
      } catch { return false }
    }
  }
}

function browserStorage() {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

export const shiftPreference = shiftControls(browserStorage())
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === legacyKey || event.key === null) shiftPreference.refresh()
  })
}
