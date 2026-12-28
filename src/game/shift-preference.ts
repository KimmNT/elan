/** Working minutes per 09:00–17:00 shift. The choice belongs to this browser, outside the salon save. */
export const shiftLengths = [8, 12, 16] as const
export type ShiftLength = typeof shiftLengths[number]
const key = 'elan.shiftMinutes'
type Store = Pick<Storage, 'getItem' | 'setItem'>

function read(store: Store | null): ShiftLength {
  try {
    const value = store?.getItem(key)
    return shiftLengths.find(minutes => String(minutes) === value) ?? 8
  } catch { return 8 }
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
    if (event.key === key || event.key === null) shiftPreference.refresh()
  })
}
