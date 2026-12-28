import { firstStore, type UniformPair } from '../content/uniform.ts'
import type { State } from '../game/api.ts'
import type { Studio } from '../game/studio.ts'

const ownerKeys = ['ownerName', 'look', 'wardrobe', 'cash', 'petNames', 'cuddled', 'hunger', 'thirst',
  'bag', 'stamina', 'strength', 'strengthProgress', 'musicBox', 'uniformUnlock', 'trend', 'season'] as const
const clockKeys = ['day', 'elapsed', 'duration', 'morning', 'stoppedAt', 'afterHours', 'bedtime'] as const
const debtKeys = ['debt', 'borrowed', 'repaid'] as const
const roomKeys = ['wall', 'wallHex', 'floor', 'finishes'] as const
const storeKeys = ['phase', 'report', 'dry', 'watered', 'plants', 'dirt', 'cleanliness', 'expected',
  'arrivalGroup', 'arrived', 'roster', 'rosterFrom', 'missed', 'declined', 'guests', 'till', 'receipts',
  'spent', 'reputation', 'level', 'owned', 'team', 'helperTime', 'lampOn', 'decorOn', 'supplies', 'units',
  'substitutes', 'restock', 'handles', 'handle', 'lookbook', 'history', 'forecast', 'display'] as const

type SavedStore = Pick<State, typeof storeKeys[number]> & {
  id: typeof firstStore
  lot: 'salon'
  studio: Pick<Studio, typeof roomKeys[number]>
  uniform: UniformPair | null
}
type SavedState = Pick<State, typeof ownerKeys[number]> & Pick<Studio, typeof debtKeys[number]> & {
  clock: Pick<State, typeof clockKeys[number]>
  stores: SavedStore[]
}

function pick<T, K extends keyof T>(value: T, keys: readonly K[]): Pick<T, K> {
  return Object.fromEntries(keys.map(key => [key, value[key]])) as Pick<T, K>
}

/** One owned nail salon is supported in this migration; its runtime State stays flat until parallel simulation. */
export function saveV18(s: State): SavedState {
  return {
    ...pick(s, ownerKeys),
    ...pick(s.studio, debtKeys),
    clock: pick(s, clockKeys),
    stores: [{
      id: firstStore,
      lot: 'salon',
      ...pick(s, storeKeys),
      studio: pick(s.studio, roomKeys),
      uniform: s.uniforms[firstStore] ?? null,
    }],
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const onlyKeys = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Object.keys(value).every(key => keys.includes(key))

/** Check the envelope before projecting it onto State. Reject unsupported stores instead of loading only the first. */
export function readV18(value: unknown): State | null {
  if (!onlyKeys(value, [...ownerKeys, ...debtKeys, 'clock', 'stores'])) return null
  const clock = value.clock
  if (!onlyKeys(clock, clockKeys) || !clockKeys.every(key => Object.hasOwn(clock, key)) ||
      !Array.isArray(value.stores) || value.stores.length !== 1) return null

  const shop = value.stores[0] as unknown
  if (!onlyKeys(shop, ['id', 'lot', ...storeKeys, 'studio', 'uniform']) ||
      shop.id !== firstStore || shop.lot !== 'salon' || !onlyKeys(shop.studio, roomKeys)) return null

  // The projected values still need the same field repairs and validation as a legacy save.
  const s = value as unknown as SavedState
  const store = s.stores[0]
  return {
    ...pick(s, ownerKeys),
    ...pick(s.clock, clockKeys),
    ...pick(store, storeKeys),
    studio: { ...pick(store.studio, roomKeys), ...pick(s, debtKeys) },
    uniforms: store.uniform == null ? {} : { [firstStore]: store.uniform },
    spaLessons: [],
    spaPermit: false,
    spa: null,
    perfumeLessons: [],
    perfumePermit: false,
    perfume: null,
  }
}
