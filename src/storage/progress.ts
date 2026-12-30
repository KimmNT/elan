import { accents, balance, colors, people, polish, shop } from '../content/salon.ts'
import { fill, freshRestock, restockLimits, restockSets, supplies, usedUp } from '../content/recipes.ts'
import { handle } from '../content/handles.ts'
import { defaultLook, fashionItem, ownerName, validLook } from '../content/wardrobe.ts'
import type { Bill, DayReport, Design, Guest, Offer, State } from '../game/api.ts'
import { midnight, shiftEnd } from '../game/clock.ts'
import { reportOf } from '../game/report.ts'
import { canManage, greetingSeconds, helperSeconds, initialTeam, nextArrival, stationCount } from '../game/team.ts'
import { freshStudio, validStudio } from '../game/studio.ts'

import { floorSpots, pets, potIds, validName, isPot, styles, wiltShare } from '../content/home.ts'
import { withNeeds } from '../content/food.ts'
import { knownStores, perfumeStore, repairUniform, spaStore } from '../content/uniform.ts'
import { withBody } from '../content/body.ts'
import { readV18 } from './save-v18.ts'
import { readV19 } from './save-v19.ts'
import { readV20 } from './save-v20.ts'
import { readV21, saveV21 } from './save-v21.ts'
import { validSpaReport } from './save-spa.ts'

export type Store = Pick<Storage, 'getItem' | 'setItem'>
const key = 'elan.salon'
// Never overwrite a newer or damaged nested save
// with the fresh salon returned by load, even if the caller later asks it to save.
const unreadable = new WeakSet<Store>()

export function browserStore(): Store | null {
  try { return typeof window === 'undefined' ? null : window.localStorage }
  catch { return null }
}

const count = (n: number) => Number.isSafeInteger(n) && n >= 0
const text = (value: string) => typeof value === 'string' && value.length <= 256 && !/[<>]/.test(value)
const known = (name: string) => people.some(p => p.name === name)
// The forecast tops out at 15 guests a day, and each day reserves 16 guest ids (src/game/salon.ts `arrive`).
const maxBookings = 15
const unique = (values: unknown[]) => new Set(values).size === values.length
const wallet = (s: State) => count(s.cash) && count(s.reputation) && Array.isArray(s.owned) &&
  unique(s.owned) && s.owned.every(id => shop.some(item => item.id === id)) &&
  (!s.owned.includes('senior') || s.owned.includes('tech')) &&
  (!s.owned.includes('wing') || s.owned.includes('desk')) &&
  (!s.owned.includes('fourth') || s.owned.includes('wing'))

function validTeam(s: State) {
  const team = s.team
  return team && Array.isArray(team.technicians) && team.technicians.length <= stationCount(s) &&
    team.technicians.every(rank => rank === 'junior' || rank === 'senior') &&
    !!team.technicians.length === s.owned.includes('tech') &&
    team.technicians.includes('senior') === s.owned.includes('senior') &&
    typeof team.manager === 'boolean' && (!team.manager || canManage(team)) &&
    (['greeter', 'cashier', 'cleaner'] as const).every(role => {
      const elapsed = s.helperTime?.[role]
      return typeof team[role] === 'boolean' && Number.isFinite(elapsed) && elapsed >= 0 &&
        elapsed < (role === 'greeter' ? greetingSeconds(s) : helperSeconds[role]) && (team[role] || !elapsed)
    })
}

function design(d: Design) {
  return d && [d.id, d.name, d.shade, d.accent].every(text) && /^#[0-9a-f]{6}$/i.test(d.color)
    && Array.isArray(d.tags) && d.tags.every(text)
}

function offer(o: Offer) {
  return o && ['Direct', 'Favorite', 'Wild card', 'Seasonal'].includes(o.kind) &&
    ['classic', 'gel'].includes(o.service) && design(o.design) &&
    [o.base, o.tip, o.bonus, o.art, o.seasonal, o.price].every(count) && o.price === o.base + o.art + o.seasonal
}

function bill(b: Bill) {
  return offer(b) && known(b.name) && text(b.comment) && typeof b.staff === 'boolean' &&
    [b.guestId, b.reputation, b.stars, b.score, b.quality, b.fit, b.total].every(count) &&
    b.stars >= 1 && b.stars <= 5 && b.total === b.price + b.bonus + b.tip
}

function guest(g: Guest) {
  if (!g || !count(g.id) || !known(g.name) || !Array.isArray(g.favorites) || !g.favorites.every(text)
    || !Array.isArray(g.offers) || ![1, 3].includes(g.offers.length) || !g.offers.every(offer)
    || !Number.isFinite(g.patience) || !Number.isFinite(g.remaining) || typeof g.staff !== 'boolean'
    || (g.originalDesign !== undefined && !design(g.originalDesign))
    || (g.order !== null && !offer(g.order))) return false
  if (g.location === 'till') return g.station === null && !!g.order && !!g.bill && bill(g.bill) && g.bill.guestId === g.id
  if (g.bill !== null) return false
  if (g.location === 'station') return g.station !== null && count(g.station) && (!g.staff || (!!g.order && g.remaining > 0))
  return (g.location === 'entrance' || g.location === 'wait') && g.station === null && !g.order && !g.staff
}

// Version 10 counts what is left. Before it, polish and art were bought once, so each owned one arrives full.
// Only for saves older than version 10: a version 10 save with its counts missing is damaged, not full.
function stockUp<T extends State>(s: T): T {
  if (!s || !Array.isArray(s.supplies)) return s
  s.units ??= Object.fromEntries(s.supplies.filter(id => supplies.some(item => item.id === id) && usedUp(id))
    .map(id => [id, fill(id)]))
  s.substitutes ??= []
  return s
}
// Version 11 adds Manager mode's Restock rules. Older saves start with Auto-restock off and the default rules.
function withRestock<T extends State>(s: T, version = 0): T {
  if (s && typeof s === 'object') {
    if (version < 19) {
      s.spaLessons = []
      s.spaPermit = false
      s.spa = null
    }
    if (version < 20) {
      s.perfumeLessons = []
      s.perfumePermit = false
      s.perfume = null
    }
    s.restock ??= freshRestock()
    // Version 13 adds the day of the owner's own: saves from before it are mid-shift or after hours, from 17:00.
    s.morning ??= 0
    s.stoppedAt ??= shiftEnd
    s.afterHours ??= 0
    s.bedtime ??= 1320
    // A damaged report never costs the salon: it is dropped here and rebuilt after loading when the salon is closed.
    if (s.report === undefined || (s.report !== null && !validReport(s.report))) s.report = null
  }
  // Version 15: every plant wilts on its own. An older save's one dry plant was the tall plant; its daily "watered"
  // list meant only that a pot had had a drink, so plants whose wilt time has already passed today count as done
  // (none wilts the moment the save loads) and the rest wilt later today.
  if (s && typeof s === 'object' && typeof (s.dry as unknown) === 'boolean') oldPlants(s, s.dry as unknown as boolean)
  // Version 16 adds the Décor store's music box: older saves, and a damaged flag, have none (only coins buy it).
  if (s && typeof s === 'object' && typeof (s.musicBox as unknown) !== 'boolean') s.musicBox = false
  // Version 17 adds the staff uniform unlock and each store's pair: older saves, and damaged values, have none.
  if (s && typeof s === 'object') withUniforms(s)
  // Version 14 adds Stamina and Strength: older saves start rested at Strength 1.
  return withBody(withNeeds(s))
}
/**
 * The uniform unlock is a boolean (anything else: not bought). Each known store keeps its pair, repaired to a valid one
 * (a valid half stays, a clashing apron is swapped); unknown store keys and every pair without the unlock are dropped.
 */
function withUniforms(s: State) {
  s.uniformUnlock = (s.uniformUnlock as unknown) === true
  const saved = s.uniforms as unknown
  const kept: State['uniforms'] = {}
  if (s.uniformUnlock && saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const store of knownStores) {
      if ((store === spaStore && !s.spa) || (store === perfumeStore && !s.perfume)) continue
      if (Object.hasOwn(saved, store)) kept[store] = repairUniform((saved as Record<string, unknown>)[store])
    }
  }
  s.uniforms = kept
}
/** Today's plants from a save with one dry flag (the tall plant): later wilt times still come, passed ones are done. */
function oldPlants(s: State, tall: boolean) {
  s.dry = tall ? ['plant'] : []
  s.watered = potIds.filter(id => !s.dry.includes(id) && s.phase !== 'morning'
    && wiltShare(s.day, id) * s.duration <= s.elapsed)
}
const validSwap = (x: State['substitutes'][number]) => !!x && text(x.name) && text(x.wanted) && text(x.got)
function validReport(r: DayReport) {
  return !!r && typeof r === 'object' && Array.isArray(r.receipts) && r.receipts.every(b => !!b && bill(b))
    && Array.isArray(r.substitutes) && r.substitutes.every(validSwap)
    && [r.day, r.missed, r.declined, r.spent, r.restockSpent, r.restockOrders, r.cleanliness, r.billsDue, r.billsPaid,
      r.loan, r.debt, r.level, r.reputation].every(n => typeof n === 'number' && Number.isFinite(n))
    && (r.display === null || typeof r.display === 'string')
    && typeof r.unread === 'boolean' && typeof r.loanUnread === 'boolean'
    && (r.spa == null || validSpaReport(r.spa))
    && (r.perfume == null || validSpaReport(r.perfume, 'perfume'))
}
/** A closed salon always has its report (a version 12 save, or one whose report was damaged). */
function withReport(s: State): State {
  if (s.phase === 'closed' && !s.report) s.report = reportOf(s)
  return s
}
const validRestock = (s: State) => {
  const r = s.restock
  return !!r && typeof r === 'object' && typeof r.on === 'boolean' && restockLimits.includes(r.limit)
    && count(r.spent) && count(r.orders) && !!r.rules && typeof r.rules === 'object' && !Array.isArray(r.rules)
    && Object.entries(r.rules).every(([id, rule]) => s.supplies.includes(id) && usedUp(id) && !!rule
      && typeof rule.on === 'boolean' && restockSets.includes(rule.under) && ['single', 'case'].includes(rule.amount))
}
const validUnits = (s: State) => !!s.units && typeof s.units === 'object' && !Array.isArray(s.units)
  && Object.entries(s.units).every(([id, n]) => s.supplies.includes(id) && usedUp(id) && count(n))
const validSubstitutes = (s: State) => Array.isArray(s.substitutes) && s.substitutes.every(validSwap)
const validDay = (s: State) => [s.morning, s.stoppedAt, s.afterHours, s.bedtime].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0)
  && s.stoppedAt <= midnight && s.bedtime <= midnight

function valid(s: State) {
  if (!s || !wallet(s) || !validTeam(s) || !validUnits(s) || !validSubstitutes(s) || !validRestock(s) || !validDay(s) || ![s.day, s.arrived, s.expected, s.missed, s.declined, s.spent, s.duration].every(count)
    || !Array.isArray(s.handles) || !unique(s.handles) || !s.handles.every(id => !!handle(id)?.price)
    || !handle(s.handle) || (!!handle(s.handle)!.price && !s.handles.includes(s.handle))
    || typeof s.lampOn !== 'boolean' || (s.lampOn && !s.owned.includes('lamp'))
    || typeof s.decorOn !== 'boolean' || (s.decorOn && !s.owned.includes('decor'))
    || (!s.decorOn && s.display !== null) || !validStudio(s.studio)
    || !Object.hasOwn(styles, s.plants) || (s.plants !== 'sage' && !s.owned.includes(s.plants))
    || !Array.isArray(s.watered) || !unique(s.watered) || !s.watered.every(isPot)
    || !Array.isArray(s.supplies) || !unique(s.supplies)
    || !s.supplies.every(id => supplies.some(item => item.id === id && item.price > 0))
    || !Array.isArray(s.dry) || !unique(s.dry) || !s.dry.every(isPot) || s.dry.some(id => s.watered.includes(id))
    || !s.petNames?.cat
    || !Object.entries(s.petNames).every(([key,name]) => Object.hasOwn(pets,key) && validName(name))
    || !Array.isArray(s.cuddled) || !unique(s.cuddled) || !s.cuddled.every(id => Object.hasOwn(s.petNames,id)) || !Array.isArray(s.dirt)
    || !unique(s.dirt) || !s.dirt.every(index => count(index) && floorSpots(stationCount(s)).includes(index))
    || s.day < 1 || s.duration <= 0 || s.expected < 2 || s.expected > maxBookings
    // Only the morning, before 09:00, has no arrivals yet: no guest, no shift time, nothing at the till or paid.
    || (s.phase === 'morning' ? s.arrived !== 0 || s.elapsed !== 0 || s.guests?.length || s.till?.length || s.receipts?.length : s.arrived < 1)
    || s.arrived > s.expected || !Number.isFinite(s.elapsed) || s.elapsed < 0
    || !count(s.arrivalGroup) || s.arrivalGroup < 1 || s.arrivalGroup > stationCount(s)
    || (s.day === 1 && s.arrivalGroup !== 1) || s.elapsed > nextArrival(s) || !['morning', 'open', 'closing', 'closed'].includes(s.phase)
    || (s.display !== null && !text(s.display)) || !Array.isArray(s.lookbook) || !s.lookbook.every(design)
    || !Array.isArray(s.guests) || !s.guests.every(guest) || !Array.isArray(s.till)
    || !Array.isArray(s.receipts) || !s.receipts.every(bill) || !s.history || Array.isArray(s.history)
    || typeof s.history !== 'object' || !Object.entries(s.history).every(([name, visits]) =>
      known(name) && Array.isArray(visits) && visits.every(bill))) return false

  const seated = s.guests.filter(g => g.station !== null)
  const unpaid = s.guests.filter(g => g.location === 'till')
  return (s.phase !== 'closed' || s.guests.length === 0)
    && unique([...s.guests.map(g => g.id), ...s.receipts.map(r => r.guestId)])
    && unique(seated.map(g => g.station)) && seated.every(g => g.station! < stationCount(s))
    && s.guests.every(g => g.staff ? g.technician !== undefined && count(g.technician) &&
      g.technician < s.team.technicians.length : g.technician === undefined)
    && unique(seated.filter(g => g.staff).map(g => g.technician))
    && seated.filter(g => g.order && !g.staff).length <= 1
    && [...s.receipts, ...unpaid.map(g => g.bill!)].every(b => b.staff
      ? count(b.technician ?? 0) && (b.technician ?? 0) < s.team.technicians.length : b.technician === undefined)
    && unpaid.every(g => g.staff === g.bill!.staff && (!g.staff || g.technician === (g.bill!.technician ?? 0)))
    && unique(s.till) && unpaid.length === s.till.length && unpaid.every(g => s.till.includes(g.id))
    && s.guests.length + s.receipts.length + s.missed + s.declined === s.arrived
}

function migrateV2(s: State) {
  const previous = ['Linh', 'Mai', 'An', 'Lan', 'Vy', 'Thảo', 'Hà', 'Chi', 'Ngọc']
  const rename = (name: string) => people[previous.indexOf(name)]?.name ?? name
  const renameBill = (b: Bill) => ({ ...b, name: rename(b.name) })
  for (const g of s.guests) {
    g.name = rename(g.name)
    if (g.bill) g.bill = renameBill(g.bill)
  }
  s.receipts = s.receipts.map(renameBill)
  s.history = Object.fromEntries(Object.entries(s.history ?? {}).map(([name, visits]) =>
    [rename(name), visits.map(renameBill)]))
  // Start old saves with clean floors. Respect the current hour for the plant.
  s.dirt = []
  oldPlants(s, s.elapsed >= balance.noon)
  s.cuddled = []
  return s
}

// Prior versions had a single employee. Keep saved orders, bills and history intact.
function migrateV8(s: State): State {
  s.arrivalGroup = 1
  s.team = initialTeam(s.owned)
  s.helperTime = { greeter: 0, cashier: 0, cleaner: 0 }
  for (const g of s.guests) if (g.staff) g.technician = 0
  return s
}

// Version 8 counts declined guests and adds brush handles; older salons start with the free monogram.
function migrateV7(s: State & { petted?: boolean; decorSpot?: string }) {
  return { ...s, declined: 0, handles: [], handle: 'monogram' }
}

function migrateV3(s: State): State {
  return { ...s, lampOn: s.owned.includes('lamp'), decorOn: s.owned.includes('decor'),
    supplies: [] }
}

// A missing catalog entry or damaged outfit should never discard the salon's ledger.
function restoreWardrobe(s: State): State {
  const ids = Array.isArray(s.wardrobe) ? s.wardrobe : []
  s.wardrobe = [...new Set(ids.filter(id => fashionItem(id)?.price))]
  if (s.look !== null && !validLook(s.look, s.wardrobe)) {
    const gender = s.look?.gender
    s.look = gender === 'female' || gender === 'male' ? defaultLook(gender) : null
  }
  s.ownerName = s.look ? ownerName(s.ownerName) ?? 'Alex' : ''
  return s
}

export function load(store: Store | null, initial: State): State {
  const state = loadSave(store, initial)
  return state === initial ? initial : withReport(state)
}

function loadSave(store: Store | null, initial: State): State {
  try {
    const raw = store?.getItem(key)
    if (store) unreadable.delete(store)
    if (!raw) return initial
    const save = JSON.parse(raw)
    if (save?.version >= 18) {
      if (store) unreadable.add(store)
      if (![18, 19, 20, 21].includes(save.version)) return initial
      const state = save.version === 21 ? readV21(save.state) : save.version === 20 ? readV20(save.state) :
        save.version === 19 ? readV19(save.state) : readV18(save.state)
      if (!state || !valid(withRestock(state, save.version))) return initial
      restoreWardrobe(state)
      if (store) unreadable.delete(store)
      return state
    }
    // Every branch passes through withRestock, which also fills in Phase 4's hunger, thirst and bag (version 12).
    if (save?.version >= 9 && save.version <= 17) {
      // Early roster saves used evenly spaced arrivals regardless of desk count. Version 9 gains its stock counts here.
      save.state.arrivalGroup ??= 1
      if (save.version === 9) stockUp(save.state)
      // A version 10 or 11 save that lost its counts keeps its ledger and reads as out of stock.
      else if (save.state) { save.state.units ??= {}; save.state.substitutes ??= [] }
      withRestock(save.state)
      return valid(save.state) ? restoreWardrobe(save.state) : initial
    }
    if (save?.version === 8) {
      const state = withRestock(stockUp(migrateV8(save.state)))
      return valid(state) ? restoreWardrobe(state) : initial
    }
    const state = save?.version >= 2 && save.version <= 7 && save.state
      ? withRestock(stockUp(migrateV7(migrateV8(save.state)))) : undefined
    if (save?.version === 7 && valid(state!)) return restoreWardrobe(state!)
    if (save?.version === 6 && valid(state!)) return { ...state!, ownerName: '', look: null, wardrobe: [] }
    if ([2, 3, 4, 5].includes(save?.version)) {
      const { petted, decorSpot, ...old } = state!
      const earlier = save.version >= 4 ? old : migrateV3(save.version === 2 ? migrateV2(old) : old)
      const migrated: State = { ...earlier, studio: freshStudio(), ownerName: '', look: null, wardrobe: [] }
      if (save.version < 5) {
        migrated.plants = 'sage'
        // Plants whose time passed today were marked done when the save's one dry flag was read (oldPlants).
        migrated.watered ??= []
        migrated.petNames = { cat: pets.cat.name }
        migrated.cuddled = petted ? ['cat'] : []
      }
      return valid(stockUp(migrated)) ? migrated : initial
    }
    if (save?.version === 1 && wallet(save) && Array.isArray(save.designs)) {
      const lookbook = save.designs.map(({ color, accent }: {color: number; accent: number}) => {
        if (!count(color) || color >= colors.length || !count(accent) || accent >= accents.length)
          throw Error('Unknown polish')
        return polish(color, accent)
      })
      const { cash, reputation, owned } = save
      return migrateV8(migrateV3({ ...initial, cash, reputation, owned, lookbook, display: owned.includes('decor') ? initial.season : null }))
    }
  } catch { return initial }
  return initial
}

/** The saved owner's look, read without starting or changing the salon. Null when there is no finished owner. */
export function savedLook(store: Store | null) {
  const none = {} as State
  const state = load(store, none)
  return state === none ? null : state.look
}

// Keep the ledger, wallet and live appointments in a single localStorage write.
/**
 * The salon's save as one page shares it with others (the salon and the town, other tabs, a page restored by Back).
 * A write goes through only over the copy this page last read or wrote; when another page saved since, it is refused,
 * so an older copy never replaces newer progress. `stale` tells the page to reload the save before going on.
 */
export function sharedStore(store: Store | null) {
  if (!store) return null
  let name = '', seen: string | null = null, closed = false
  return {
    getItem(k: string) {
      name = k
      return (seen = store.getItem(k))
    },
    setItem(k: string, value: string) {
      if (closed) throw new Error('Another page plays the salon now')
      if (name === k && store.getItem(k) !== seen) throw new Error('The save changed in another page')
      store.setItem(k, value)
      name = k
      seen = value
    },
    get stale() {
      return !!name && store.getItem(name) !== seen
    },
    /** Another page took the salon: refuse every later write, even one over an unchanged save. */
    close() {
      closed = true
    },
  }
}

export function persist(store: Store | null, state: State) {
  if (!store || unreadable.has(store)) return false
  try {
    store.setItem(key, JSON.stringify({ version: 21, state: saveV21(state) }))
    return true
  } catch { return false }
}
