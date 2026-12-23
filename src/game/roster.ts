import { people } from '../content/salon.ts'
import type { State } from './api.ts'

/**
 * Each day's guests come in a fixed order of profile indexes, saved as `state.roster` and read by `state.arrived`, so a
 * guest who was declined or walked out never comes back that day. Day 1 is the list order (Lily, Mia, Annie, Lucy);
 * day 2 starts Lily, Mia, as before men joined the list; from day 3 everyone is shuffled by the day number.
 */
export function dayOrder(day: number, size = people.length): number[] {
  const all = Array.from({ length: size }, (_, i) => i)
  if (day <= 1) return all
  const fixed = day === 2 ? all.slice(0, 2) : []
  const rest = all.slice(fixed.length)
  const random = mulberry(Math.imul(day, 2654435761) >>> 0)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  return [...fixed, ...rest]
}

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Profile indexes of the guests the save shows have already come today: still in the salon or paid, by guest id. */
function arrivals(s: State) {
  return [...s.guests.map(g => [g.id, g.name] as const), ...s.receipts.map(r => [r.guestId, r.name] as const)]
    .sort((a, b) => a[0] - b[0]).map(([, name]) => people.findIndex(p => p.name === name))
}

/** A roster fits when it lists distinct profiles, covers the day's bookings and has every known arrival in its used part. */
export function rosterFits(s: State, roster: unknown): roster is number[] {
  if (!Array.isArray(roster) || roster.length < Math.max(s.arrived, s.expected) || new Set(roster).size !== roster.length
    || !roster.every(i => Number.isInteger(i) && i >= 0 && i < people.length)) return false
  const used = roster.slice(0, s.arrived)
  return arrivals(s).every(i => used.includes(i))
}

/** The roster a day began with: the old fixed order's first `from` guests (0 for a day opened with a roster), then the day's order. */
export function rebuiltRoster(day: number, from: number) {
  return [...Array.from({ length: from }, (_, i) => i), ...dayOrder(day).filter(i => i >= from)]
}

/** The `from` that rebuilds this roster exactly, if any, so a lost roster can be rebuilt later. */
function rebuildsFrom(day: number, roster: number[], arrived: number) {
  for (let from = 0; from <= arrived; from++) if (rebuiltRoster(day, from).every((i, n) => roster[n] === i)) return from
  return undefined
}

/**
 * The roster to keep for a loaded day, and the `rosterFrom` to save with it so the roster can be rebuilt exactly if it is
 * lost, even after guests were declined or walked out (who leave no trace in the save): the one rebuilt from a valid
 * `rosterFrom` when it fits; else the saved roster when it fits; for a save from before rosters (neither field), the old order's guests so far
 * followed by the day's order; otherwise a repair that keeps every known arrival among the guests who already came
 * (padded with the day's other profiles, standing for guests who were missed or declined).
 */
export function settleRoster(s: State): { roster: number[]; from?: number } {
  const from = s.rosterFrom
  const marked = Number.isInteger(from) && from! >= 0 && from! <= s.arrived ? from : undefined
  // A valid rosterFrom wins over a saved roster that disagrees with it: the save keeps no trace of declined or missed
  // guests, so a swapped roster could otherwise bring one back.
  if (marked !== undefined) {
    const rebuilt = rebuiltRoster(s.day, marked)
    const same = Array.isArray(s.roster) && s.roster.length === rebuilt.length && rebuilt.every((i, n) => s.roster![n] === i)
    if (rosterFits(s, rebuilt)) return { roster: same ? s.roster! : rebuilt, from: marked }
  }
  if (rosterFits(s, s.roster)) return { roster: s.roster, from: rebuildsFrom(s.day, s.roster, s.arrived) }
  if (s.roster === undefined && from === undefined) {
    const legacy = rebuiltRoster(s.day, s.arrived)
    if (rosterFits(s, legacy)) return { roster: legacy, from: s.arrived }
  }
  const order = dayOrder(s.day)
  const known = arrivals(s).filter(i => i >= 0)
  const head = order.slice(0, s.arrived)
  const prefix = known.every(i => head.includes(i))
    ? head
    : [...known, ...order.filter(i => !known.includes(i))].slice(0, s.arrived)
  const roster = [...prefix, ...order.filter(i => !prefix.includes(i))]
  return { roster, from: rebuildsFrom(s.day, roster, s.arrived) }
}
