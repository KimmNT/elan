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
