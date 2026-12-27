/**
 * The player's sound choices, kept in their own localStorage key like language and movement: outside the salon save,
 * so they never need a save version and a Start over keeps them. Three layers, each on/off with a volume from 0 to 1.
 */
export const soundKey = 'elan.sound'

export type Layer = 'music' | 'places' | 'effects'
export interface LayerSetting { on: boolean; volume: number }
export type SoundSettings = Record<Layer, LayerSetting>

export const defaultSound: Readonly<SoundSettings> = Object.freeze({
  music: Object.freeze({ on: true, volume: 0.6 }),
  places: Object.freeze({ on: true, volume: 1 }), // the beds are mixed far under the piano already (-32 to -39 LUFS)
  effects: Object.freeze({ on: true, volume: 0.8 }),
})
export const layers: Layer[] = ['music', 'places', 'effects']

type Store = Pick<Storage, 'getItem' | 'setItem'>

function layer(value: unknown, fallback: LayerSetting): LayerSetting {
  const v = value && typeof value === 'object' ? value as Partial<LayerSetting> : {}
  const volume = typeof v.volume === 'number' && Number.isFinite(v.volume) ? Math.min(1, Math.max(0, v.volume)) : fallback.volume
  return { on: typeof v.on === 'boolean' ? v.on : fallback.on, volume }
}

/** The stored choices, each field checked on its own: a damaged one falls back to its default, the rest stay. */
export function readSound(store: Store | null): SoundSettings {
  let saved: Record<string, unknown> = {}
  try {
    const raw = store?.getItem(soundKey)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === 'object') saved = parsed as Record<string, unknown>
  } catch { /* unreadable: the defaults */ }
  return { music: layer(saved.music, defaultSound.music), places: layer(saved.places, defaultSound.places),
    effects: layer(saved.effects, defaultSound.effects) }
}

/** False when the browser refuses the write; the choice then lasts for this page only. */
export function writeSound(store: Store | null, settings: SoundSettings): boolean {
  try {
    if (!store) return false
    store.setItem(soundKey, JSON.stringify(settings))
    return true
  } catch { return false }
}

function browserStorage(): Store | null {
  try { return globalThis.localStorage ?? null } catch { return null }
}

/** One in-memory authority per page, including when storage is unavailable. */
export function soundControls(store: Store | null = browserStorage(), events: Pick<Window, 'addEventListener'> | null =
  typeof window === 'undefined' ? null : window) {
  let settings = readSound(store)
  const listeners = new Set<() => void>()
  const copy = (): SoundSettings => ({ music: { ...settings.music }, places: { ...settings.places }, effects: { ...settings.effects } })
  const notify = () => { for (const listener of listeners) listener() }
  events?.addEventListener('storage', (event: Event) => {
    const e = event as StorageEvent
    if (e.key !== soundKey && e.key !== null) return
    if (e.storageArea && e.storageArea !== store) return
    settings = readSound({ getItem: () => e.key === null ? null : e.newValue, setItem: () => {} })
    notify()
  })
  return {
    get: copy,
    set(which: Layer, on: boolean): boolean {
      const old = settings[which]
      settings = { ...settings, [which]: { on, volume: on && old.volume === 0 ? defaultSound[which].volume : old.volume } }
      const saved = writeSound(store, settings)
      notify()
      return saved
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

export const soundOptions = soundControls()
