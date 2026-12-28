/**
 * The radio has one continuous station queue. Older saves held separate queues for each place, so we keep
 * the stored shape and migrate the last track and position on first tuning in. Playback data lives outside the
 * salon save and needs no salon save version.
 */
export interface PlaceQueue { order: string[]; index: number; track: string; offset: number }
export interface Queues { last: { track: string; offset: number } | null; places: Record<string, PlaceQueue> }
export interface Step { queues: Queues; track: string | null; offset: number }

export const emptyQueues = (): Queues => ({ last: null, places: {} })
export const stationQueue = 'radio'

// A small seeded generator: the same place always shuffles the same way.
function seeded(text: string) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The place's own order of the list: fixed for the place, different from place to place. */
export function orderFor(place: string, ids: readonly string[]): string[] {
  const order = [...ids]
  const random = seeded('elan:' + place)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const seconds = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)

/** Saved queues as they came from storage, with anything damaged dropped. */
function clean(q: unknown): Queues {
  const out = emptyQueues()
  if (!q || typeof q !== 'object') return out
  const { last, places } = q as Partial<Queues>
  if (last && typeof last === 'object' && text(last.track)) out.last = { track: last.track, offset: seconds(last.offset) }
  if (places && typeof places === 'object') for (const [place, p] of Object.entries(places)) {
    if (p && Array.isArray(p.order) && p.order.every(text) && text(p.track))
      out.places[place] = { order: [...p.order], index: 0, track: p.track, offset: seconds(p.offset) }
  }
  return out
}

/** The saved order with removed songs taken out and new ones added in the place's own order. */
function reconcile(place: string, saved: string[] | undefined, ids: readonly string[]) {
  const kept = [...new Set(saved ?? [])].filter(id => ids.includes(id)) // a damaged order may list a song twice
  return kept.concat(orderFor(place, ids).filter(id => !kept.includes(id)))
}

function settle(q: Queues, place: string, order: string[], index: number, offset: number): Step {
  const track = order[index]
  q.places[place] = { order, index, track, offset }
  q.last = { track, offset }
  return { queues: q, track, offset }
}

/** Recover the queue of the last song actually heard, preferring the record saved at that exact position. */
function migrateStation(q: Queues, ids: readonly string[]) {
  let saved: PlaceQueue | undefined = q.places[stationQueue]
  if (!saved) {
    const legacy = Object.values(q.places), last = q.last
    if (last) {
      const matching = legacy.filter(queue => queue.track === last.track)
      const previous = matching.find(queue => queue.offset === last.offset) ?? matching[0]
      saved = { order: previous?.order ?? [], index: 0, ...last }
    } else {
      saved = legacy.find(queue => ids.includes(queue.track))
    }
  }
  q.places = saved ? { [stationQueue]: saved } : {}
}

/**
 * Tune in to a queue. Resume a saved song if it is still in the list, otherwise move on from a removed song.
 * The station always uses the same ID, so location changes have no influence on the order.
 */
export function enter(queues: unknown, place: string, ids: readonly string[]): Step {
  const q = clean(queues)
  if (!ids.length) return { queues: q, track: null, offset: 0 }
  if (place === stationQueue) migrateStation(q, ids)
  const saved = q.places[place]
  const order = reconcile(place, saved?.order, ids)
  // One song: it simply keeps running from where it was last heard, whichever place that was.
  if (order.length === 1) return settle(q, place, order, 0, q.last?.track === order[0] ? q.last.offset : saved?.track === order[0] ? saved.offset : 0)
  if (saved && ids.includes(saved.track)) return settle(q, place, order, order.indexOf(saved.track), saved.offset)
  // A removed song: go on with the song that followed it in the old order.
  let index = 0
  if (saved) {
    const at = saved.order.indexOf(saved.track)
    index = saved.order.slice(0, at).filter(id => ids.includes(id)).length % order.length
  } else if (order[0] === q.last?.track) index = 1
  return settle(q, place, order, index, 0)
}

/** Advance to the next or previous song, wrapping at either end of the order. */
export function next(queues: unknown, place: string, ids: readonly string[], direction: 1 | -1 = 1): Step {
  const q = clean(queues)
  const saved = q.places[place]
  if (!saved || !ids.includes(saved.track)) return enter(q, place, ids)
  const order = reconcile(place, saved.order, ids)
  return settle(q, place, order, (order.indexOf(saved.track) + direction + order.length) % order.length, 0)
}

/** How far into its song a place is, kept as the owner leaves or the page hides. */
export function remember(queues: unknown, place: string, track: string, offset: number): Queues {
  const q = clean(queues)
  const saved = q.places[place]
  if (saved && saved.track === track) saved.offset = seconds(offset)
  q.last = { track, offset: seconds(offset) }
  return q
}
