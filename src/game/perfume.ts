import type { CareTarget, State } from './api.ts'
import { clockMinutes, midnight, opens, shiftEnd } from './clock.ts'
import { canManage, helperSeconds, hirePrices, initialTeam } from './team.ts'
import { balance, shop as balanceShop } from '../content/salon.ts'
import { cleanerSpares, floorSpots, isPot, wiltShare, type Pot } from '../content/home.ts'
import * as content from '../content/perfume.ts'
import type { RentalLot } from '../town/layout.ts'
import type { ServiceShop, SpaBill, WaitingServiceGuest } from './spa.ts'

type Blend = content.Blend
type Formula = content.Formula
export type PerfumeIngredient = content.Ingredient
export type PerfumePour = content.Pour
export type PerfumeFormula = content.MixFormula
export type PerfumeMix = content.SavedMixBlend
export type PerfumeRole = 'technician' | 'greeter' | 'cashier' | 'cleaner'
interface PerfumeReceipt extends SpaBill {
  feedback?: content.MixFeedback | 'packaging'
  tier?: PerfumeTier
  tip?: number
  legacyRate?: true
  technician?: number
}
export type PerfumeBill = PerfumeReceipt & ({ blend: Blend } | { mix: PerfumeMix })
export interface PerfumeOrder {
  id: number
  name: string
  stage: 'waiting' | 'mixing' | 'wrapping' | 'checkout'
  desk: number | null
  technician: number | null
  deadline: number | null
  expires?: number
  greeted?: true
  recipe: PerfumePour[]
  drops: PerfumeIngredient[]
  pours: PerfumePour[]
  held?: PerfumePour
  formula?: PerfumeFormula
  bill: PerfumeBill | null
  prepaid?: Partial<Record<PerfumeIngredient, number>>
  legacyRate?: true
}
export type LegacyPerfume = ServiceShop<'perfume', PerfumeBill>
export interface Perfume extends LegacyPerfume {
  desks: number
  orders: PerfumeOrder[]
  wrapQueue: number[]
  till: number[]
  units: Record<PerfumeIngredient, number>
  restockOn: boolean
  firstGuestId: number
  expected: number
  arrivalGroup: number
  arrivalStart: number
  dry: Pot[]
  watered: Pot[]
  dirt: number[]
  cleanliness: number
  cleanAt: number | null
}

export const perfumeIngredients = content.ingredients
export const perfumeBottleSize = 50
export const perfumeBulkSize = 5
export const perfumeLowStock = 8
export const perfumeMaxDrops = content.maxMixDrops
export const perfumeMaxGuests = 15
export const perfumeQueueCapacity = 2
export const perfumeBasePrice = 45
export const perfumeExactTip = 9
export const perfumePriceFloor = Math.round(perfumeBasePrice * .1)
export const perfumePriceCeiling = perfumeBasePrice + perfumeExactTip
export type PerfumeTier = 'exact' | 'good' | 'average' | 'poor' | 'terrible'
export function perfumePayout(score: number): { tier: PerfumeTier; total: number; tip: number } {
  if (score === 100) return { tier: 'exact', total: perfumePriceCeiling, tip: perfumeExactTip }
  if (score >= 85) return { tier: 'good', total: Math.round(perfumeBasePrice * .85), tip: 0 }
  if (score >= 60) return { tier: 'average', total: Math.round(perfumeBasePrice * .6), tip: 0 }
  if (score >= 30) return { tier: 'poor', total: Math.round(perfumeBasePrice * .3), tip: 0 }
  return { tier: 'terrible', total: perfumePriceFloor, tip: 0 }
}
export const perfumeDeliveryLimit = (shop: Pick<Perfume, 'cabinet'>) => shop.cabinet ? 8 : 6
export const perfumeSupplies = { bergamot: 12, pear: 12, rose: 14, jasmine: 14, cedar: 14, vanilla: 14 } as const
export const perfumeSupplyPrice = (id: PerfumeIngredient, bulk = false) => perfumeSupplies[id] * (bulk ? 4 : 1)
export function perfumeDeskUpgrade(desks: number) {
  const item = (['desk', 'wing', 'fourth'] as const)[desks - 1]
  return item && balanceShop.find(option => option.id === item)
}
export const perfumePlants = ['plant', 'window', 'benchPot', 'tillPot'] as const satisfies readonly Pot[]
const names = ['Amelia', 'Caleb', 'Chloe', 'Ethan', 'Isabel', 'Jack', 'Nora', 'Oliver',
  'Hannah', 'Levi', 'Emma', 'James', 'Ivy', 'Lucas', 'Mia']
const clockRate = (shiftEnd - opens) / balance.duration
const greeting = helperSeconds.greeter * clockRate
const cashierTime = helperSeconds.cashier * clockRate
const cleanerTime = helperSeconds.cleaner * clockRate
const mixingTime = 25
const wrappingTime = 12
const patience = balance.patience * clockRate
const welcome = 45
const due = (at: number | null | undefined, now: number) => at != null && at <= now + 1e-7
const open = (now: number) => now >= opens - 1e-7 && now < shiftEnd - 1e-7
const find = (shop: Perfume, id: number | undefined) => shop.orders.find(order => order.id === id)
const deadline = (at: number, delay: number) => Math.min(at + delay, midnight)
const validIngredient = (id: unknown): id is PerfumeIngredient => perfumeIngredients.some(i => i === id)
const ingredientStock = (n: number) => Object.fromEntries(perfumeIngredients.map(id => [id, n])) as Perfume['units']
const formulaPours = (f: Formula): PerfumePour[] =>
  [{ ingredient: f.top, drops: f.drops[0] }, { ingredient: f.heart, drops: f.drops[1] }, { ingredient: f.base, drops: f.drops[2] }]
const dropsFrom = (pours: PerfumePour[]) => pours.flatMap(pour => Array<PerfumeIngredient>(pour.drops).fill(pour.ingredient))

function refreshCleanliness(shop: Perfume) {
  shop.cleanliness = Math.max(0, 100 - 25 * shop.dry.length - 15 * shop.dirt.length)
}

function arrivalAt(shop: Perfume) {
  if (shop.arrived >= shop.expected) return null
  if (shop.arrivalGroup === 1) {
    const at = shop.arrivalStart + 60 * shop.arrived
    return at < shiftEnd ? at : null
  }
  const groups = Math.ceil(shop.expected / shop.arrivalGroup)
  const slot = (shiftEnd - shop.arrivalStart) / groups
  return shop.arrivalStart + slot * Math.floor(shop.arrived / shop.arrivalGroup) +
    shop.arrived % shop.arrivalGroup * Math.min(clockRate, slot / shop.arrivalGroup)
}

function freeDesk(shop: Perfume) {
  for (let i = 0; i < shop.desks; i++) if (!shop.orders.some(order => order.desk === i)) return i
  return null
}

function reserveDesk(shop: Perfume, guest: WaitingServiceGuest, desk: number, at: number) {
  const expires = Math.min(guest.deadline, at + welcome, shiftEnd)
  shop.orders.push({ id: guest.id, name: guest.name, desk, stage: 'waiting', technician: null, bill: null,
    expires, deadline: shop.team.manager ? Math.min(at + greeting, expires) : expires,
    recipe: guest.recipe ?? content.recipeFor(guest.id, shop.level), drops: [], pours: [] })
}

function fillDesks(shop: Perfume, at: number) {
  while (shop.queue?.length && due(shop.queue[0].deadline, at)) {
    shop.queue.shift()
    shop.missed++
  }
  while (open(at) && shop.queue?.length) {
    const desk = freeDesk(shop)
    if (desk === null) break
    reserveDesk(shop, shop.queue.shift()!, desk, at)
  }
  if (!shop.queue?.length) delete shop.queue
}

function arrive(shop: Perfume, at: number, day: number) {
  const id = shop.firstGuestId + shop.arrived
  const name = names[(day + shop.arrived++) % names.length]
  shop.nextArrival = arrivalAt(shop)
  const guest = { id, name, deadline: Math.min(at + patience, shiftEnd) }
  const desk = freeDesk(shop)
  if (desk !== null) reserveDesk(shop, guest, desk, at)
  else if ((shop.queue?.length ?? 0) < perfumeQueueCapacity) (shop.queue ??= []).push(guest)
  else shop.missed++
}

export function freshPerfume(lot: RentalLot, now: number, day: number): Perfume {
  const arrivalStart = Math.min(shiftEnd, Math.max(now, opens))
  const shop: Perfume = {
    id: 'perfume', lot, team: initialTeam([]), desks: 1, stock: 0, guest: null,
    orders: [], wrapQueue: [], till: [], units: ingredientStock(perfumeBottleSize), restockOn: true,
    firstGuestId: (day - 1) * 16 + 1, expected: Math.ceil((shiftEnd - arrivalStart) / 60), arrivalGroup: 1, arrivalStart,
    reputation: 0, level: 1, receipts: [], history: {}, arrived: 0, nextArrival: null,
    missed: 0, spent: 250, restockSpent: 0, restockOrders: 0,
    dry: [], watered: [], dirt: [], cleanliness: 100, cleanAt: null,
  }
  shop.nextArrival = now < shiftEnd ? shop.arrivalStart : null
  if (open(now)) arrive(shop, now, day)
  return shop
}

export function migratePerfume(old: LegacyPerfume, day: number, now: number): Perfume {
  const firstGuestId = (day - 1) * 8 + 1
  const next = freshPerfume(old.lot, opens - 1, day)
  const current = old.guest
  const shop: Perfume = {
    ...next, ...old, guest: null, stock: 0, firstGuestId,
    arrivalStart: old.nextArrival === null ? opens : Math.max(opens, old.nextArrival - old.arrived * 60),
    units: ingredientStock(old.stock * 4),
    queue: old.queue?.map(waiting => ({ ...waiting, recipe: formulaPours(content.requestFor(waiting.id)) })),
  }
  if (!current) return shop
  const { id, name, bill } = current
  const recipe = formulaPours(content.requestFor(id))
  const order: PerfumeOrder = {
    id, name, bill, recipe, drops: [], pours: [], technician: current.deadline != null && current.stage === 'treatment' ? 0 : null,
    stage: current.stage === 'treatment' ? 'mixing' : current.stage,
    desk: current.stage === 'checkout' ? null : 0, deadline: current.deadline,
    ...(!bill ? { legacyRate: true } : {}),
  }
  if (current.stage === 'waiting') order.expires = old.team.manager ? Math.min((current.deadline ?? shiftEnd) + welcome, shiftEnd) :
    current.deadline ?? shiftEnd
  if (current.stage === 'checkout') shop.till.push(id)
  if (current.stage === 'treatment') {
    if (current.formula) {
      order.formula = { recipe, pours: formulaPours(current.formula) }
      order.pours = order.formula.pours
      order.drops = dropsFrom(order.formula.pours)
      order.desk = null
      order.stage = 'wrapping'
      shop.wrapQueue.push(id)
    } else order.prepaid = ingredientStock(4)
  }
  shop.orders.push(order)
  fillDesks(shop, now)
  return shop
}

export function buyPerfumeSupply(s: State, shop: Perfume | null, id: PerfumeIngredient, bulk = false, auto = false) {
  if (!shop || !validIngredient(id) || (auto && shop.restockOrders >= perfumeDeliveryLimit(shop))) return false
  const price = auto ? Math.ceil(perfumeSupplyPrice(id) * 1.2) : perfumeSupplyPrice(id, bulk)
  if (s.cash < price) return false
  s.cash -= price
  shop.spent += price
  shop.units[id] += perfumeBottleSize * (bulk ? perfumeBulkSize : 1)
  if (auto) { shop.restockSpent += price; shop.restockOrders++ }
  else schedulePerfume(s, shop, clockMinutes(s))
  return true
}

export function buyPerfumeDesk(s: State, shop: Perfume | null) {
  const item = shop && perfumeDeskUpgrade(shop.desks)
  if (!shop || !item || shop.level < item.level || s.cash < item.price) return false
  shop.desks++
  s.cash -= item.price
  shop.spent += item.price
  fillDesks(shop, clockMinutes(s))
  schedulePerfume(s, shop, clockMinutes(s))
  return true
}

export function hirePerfume(s: State, shop: Perfume | null, role: PerfumeRole) {
  if (!shop || shop.level < 4 || !['technician', 'greeter', 'cashier', 'cleaner'].includes(role) ||
      (role === 'technician' ? shop.team.technicians.length >= shop.desks : shop.team[role])) return false
  const price = hirePrices[role === 'technician' ? 'junior' : role]
  if (s.cash < price) return false
  if (role === 'technician') shop.team.technicians.push('junior')
  else shop.team[role] = true
  s.cash -= price
  shop.spent += price
  schedulePerfume(s, shop, clockMinutes(s))
  return true
}

export function managePerfume(s: State, shop: Perfume | null) {
  if (!shop || shop.team.manager || !canManage(shop.team) ||
      shop.orders.some(o => o.technician === null && (o.stage === 'mixing' || o.stage === 'wrapping'))) return false
  shop.team.manager = true
  schedulePerfume(s, shop, clockMinutes(s))
  return true
}

export function beginPerfume(s: State, shop: Perfume | null, id?: number) {
  const order = shop && (id === undefined ? shop.orders.find(o => o.stage === 'waiting') : find(shop, id))
  if (!shop || !order || order.stage !== 'waiting' || shop.team.manager || !open(clockMinutes(s))) return false
  order.stage = 'mixing'
  order.deadline = null
  delete order.expires
  return true
}

function takeDrop(shop: Perfume, order: PerfumeOrder, id: PerfumeIngredient) {
  if (order.prepaid?.[id]) order.prepaid[id]!--
  else if (shop.units[id] > 0) shop.units[id]--
  else return false
  return true
}

export function pickPerfumeDrop(s: State, shop: Perfume | null, id: number, ingredient: PerfumeIngredient) {
  const order = shop && find(shop, id)
  if (!shop || !order || order.stage !== 'mixing' || order.technician !== null ||
      clockMinutes(s) >= midnight || !validIngredient(ingredient) || (order.held && order.held.ingredient !== ingredient) ||
      order.drops.length + (order.held?.drops ?? 0) >= perfumeMaxDrops || !takeDrop(shop, order, ingredient)) return false
  order.held = { ingredient, drops: (order.held?.drops ?? 0) + 1 }
  return true
}

export function dispensePerfume(s: State, shop: Perfume | null, id: number) {
  const order = shop && find(shop, id)
  if (!order?.held || order.stage !== 'mixing' || order.technician !== null || clockMinutes(s) >= midnight) return false
  order.pours.push(order.held)
  order.drops.push(...dropsFrom([order.held]))
  delete order.held
  return true
}

export function discardPerfumePickup(shop: Perfume | null, id: number) {
  const order = shop && find(shop, id)
  if (!order?.held || order.stage !== 'mixing' || order.technician !== null) return false
  delete order.held
  return true
}

export function discardPerfumeMix(shop: Perfume | null, id: number) {
  const order = shop && find(shop, id)
  if (!order || order.stage !== 'mixing' || order.technician !== null || (!order.drops.length && !order.held)) return false
  order.drops = []
  order.pours = []
  delete order.held
  return true
}

function moveToWrap(s: State, shop: Perfume, order: PerfumeOrder, at: number) {
  order.formula = { recipe: order.recipe, pours: order.pours }
  order.desk = null
  order.stage = 'wrapping'
  order.deadline = null
  delete order.prepaid
  shop.wrapQueue.push(order.id)
  fillDesks(shop, at)
  schedulePerfume(s, shop, at)
}

export function queuePerfumeWrap(s: State, shop: Perfume | null, id: number) {
  const order = shop && find(shop, id)
  if (!shop || !order || order.stage !== 'mixing' || order.technician !== null ||
      !order.pours.length || order.held || clockMinutes(s) >= midnight) return false
  moveToWrap(s, shop, order, clockMinutes(s))
  return true
}

export function measurePerfumeFormula(s: State, shop: Perfume | null, formula: Formula, id?: number) {
  const order = shop && (id === undefined ? shop.orders.find(o => o.stage === 'mixing' && o.technician === null) : find(shop, id))
  if (!shop || !order || order.stage !== 'mixing' || order.technician !== null || !content.validFormula(formula) ||
      order.drops.length || order.held || clockMinutes(s) >= midnight) return false
  const pours = formulaPours(formula)
  const drops = dropsFrom(pours)
  for (const ingredient of drops) if (!takeDrop(shop, order, ingredient)) return false
  order.pours = pours
  order.drops = drops
  moveToWrap(s, shop, order, clockMinutes(s))
  return true
}

function settleBlend(s: State, shop: Perfume, order: PerfumeOrder, pack: content.Packaging | content.LegacyPackaging, at: number) {
  const mix: PerfumeMix = { ...order.formula!, ...pack }
  const mixScore = content.scoreMix(mix.recipe, mix.pours)
  const packaging = content.packagingScore(order.id, pack)
  const score = Math.round(mixScore * .84 + packaging)
  const feedback = content.mixFeedback(mix.recipe, mix.pours)
  const pay = perfumePayout(score)
  order.bill = {
    guestId: order.id, name: order.name, mix, score, staff: order.technician !== null,
    ...pay,
    ...(order.legacyRate ? { total: perfumeBasePrice, tip: 0, legacyRate: true } : {}),
    stars: Math.max(1, Math.round(score / 20)), reputation: score >= 70 ? 2 : 1,
    feedback: feedback === 'perfect' && packaging < 16 ? 'packaging' : feedback,
    ...(order.technician === null ? {} : { technician: order.technician }),
  }
  shop.wrapQueue.shift()
  order.stage = 'checkout'
  delete order.formula
  order.deadline = null
  shop.till.push(order.id)
  schedulePerfume(s, shop, at)
}

function completeWrap(s: State, shop: Perfume | null, id: number, pack: content.Packaging | content.LegacyPackaging) {
  const order = shop && find(shop, id)
  if (!shop || !order?.formula || shop.wrapQueue[0] !== id || order.technician !== null ||
      clockMinutes(s) >= midnight) return false
  settleBlend(s, shop, order, pack, clockMinutes(s))
  return true
}

export function wrapPerfume(s: State, shop: Perfume | null, id: number, paper: content.Paper, decoration: content.Decoration) {
  const pack = { paper, decoration }
  return content.validPackaging(pack) && completeWrap(s, shop, id, pack)
}

export function finishPerfumeBlend(s: State, shop: Perfume | null, blend: Blend, id?: number) {
  if (!shop || !content.validBlend(blend)) return false
  const pack = { bottle: blend.bottle, ribbon: blend.ribbon }
  const wrapping = find(shop, id ?? shop.wrapQueue[0])
  if (wrapping?.stage === 'wrapping') {
    const expected = formulaPours(blend)
    const actual = wrapping.formula!.pours
    if (expected.length !== actual.length ||
        expected.some((p, i) => p.ingredient !== actual[i].ingredient || p.drops !== actual[i].drops)) return false
    return completeWrap(s, shop, wrapping.id, pack)
  }
  const mixing = find(shop, id) ?? (id === undefined ? shop.orders.find(o => o.stage === 'mixing') : undefined)
  return !!mixing && measurePerfumeFormula(s, shop, blend, mixing.id) &&
    completeWrap(s, shop, mixing.id, pack)
}

export function collectPerfume(s: State, shop: Perfume | null, id?: number, at = clockMinutes(s)) {
  const order = shop && find(shop, id ?? shop.till[0])
  if (!shop || !order?.bill || shop.till[0] !== order.id) return false
  const bill = order.bill
  shop.till.shift()
  shop.orders = shop.orders.filter(o => o.id !== order.id)
  shop.receipts.push(bill)
  shop.history[bill.name] = [...(shop.history[bill.name] ?? []), bill].slice(-4)
  shop.reputation += bill.reputation
  shop.level = balance.thresholds.filter(n => n <= shop.reputation).length
  s.cash += bill.total
  const mark = (shop.receipts.length - 1) / 2
  if (Number.isInteger(mark) && !(shop.team.cleaner && cleanerSpares(s.day, mark))) {
    const spots = floorSpots(shop.desks)
    const spot = spots.map((_, i) => spots[(s.day + mark + i) % spots.length]).find(i => !shop.dirt.includes(i))
    if (spot !== undefined) shop.dirt.push(spot)
  }
  refreshCleanliness(shop)
  schedulePerfume(s, shop, at)
  return true
}

function freeTech(shop: Perfume) {
  return shop.team.technicians.findIndex((_, i) => !shop.orders.some(o =>
    o.technician === i && (o.stage === 'mixing' || o.stage === 'wrapping')))
}

export function perfumeCleaningPending(shop: Perfume, at: number) {
  return shop.team.cleaner && at < midnight && (shop.dry.length > 0 || shop.dirt.length > 0)
}

function schedulePerfume(s: State, shop: Perfume, at: number) {
  const tech = freeTech(shop)
  if (open(at)) for (const o of shop.orders) {
    if (o.stage === 'waiting' && ((shop.team.greeter && !o.greeted) || (tech >= 0 && canMix(s, shop, o)))) {
      o.deadline = Math.min(o.deadline ?? Infinity, at + greeting, o.expires!)
    }
  }
  const wrapper = find(shop, shop.wrapQueue[0])
  if (wrapper?.technician != null) wrapper.deadline ??= deadline(at, wrappingTime)
  const cashier = shop.team.cashier && find(shop, shop.till[0])
  if (cashier) cashier.deadline ??= deadline(at, cashierTime)
  if (perfumeCleaningPending(shop, at)) shop.cleanAt ??= deadline(Math.max(at, opens), cleanerTime)
  else shop.cleanAt = null
}

const missingIngredients = (shop: Perfume, order: PerfumeOrder) => perfumeIngredients.filter(id =>
  shop.units[id] + (order.prepaid?.[id] ?? 0) < order.recipe.filter(p => p.ingredient === id).reduce((sum, p) => sum + p.drops, 0))
const autoPrice = (id: PerfumeIngredient) => Math.ceil(perfumeSupplyPrice(id) * 1.2)

function canMix(s: State, shop: Perfume, order: PerfumeOrder) {
  const missing = missingIngredients(shop, order)
  return !missing.length || (shop.team.manager && shop.restockOn &&
    shop.restockOrders + missing.length <= perfumeDeliveryLimit(shop) &&
    missing.reduce((total, id) => total + autoPrice(id), 0) <= s.cash)
}

function staffMix(s: State, shop: Perfume, order: PerfumeOrder, technician: number, at: number) {
  if (!canMix(s, shop, order)) return false
  const required = dropsFrom(order.recipe)
  if (shop.team.manager && shop.restockOn) {
    for (const id of missingIngredients(shop, order)) buyPerfumeSupply(s, shop, id, false, true)
    for (const id of new Set(required)) {
      if (shop.units[id] <= perfumeLowStock) buyPerfumeSupply(s, shop, id, false, true)
    }
  }
  for (const ingredient of required) takeDrop(shop, order, ingredient)
  order.pours = structuredClone(order.recipe)
  order.drops = required
  order.technician = technician
  order.stage = 'mixing'
  order.deadline = deadline(at, mixingTime)
  delete order.expires
  return true
}

const wiltAt = (day: number, pot: Pot) => opens + (shiftEnd - opens) * wiltShare(day, pot)
const thirsty = (s: State, shop: Perfume) => perfumePlants.filter((pot, i) =>
  !shop.dry.includes(pot) && !shop.watered.includes(pot) && !(shop.team.cleaner && cleanerSpares(s.day, i)))

export function carePerfume(s: State, shop: Perfume | null, target: CareTarget, at = clockMinutes(s)) {
  if (!shop) return false
  const first = shop.dry[0] ?? (shop.dirt.length ? 'dirt' + shop.dirt[0] : null)
  if (isPot(target)) {
    const i = shop.dry.indexOf(target)
    if (i < 0) return false
    shop.dry.splice(i, 1)
    shop.watered.push(target)
  } else {
    const i = shop.dirt.findIndex(spot => 'dirt' + spot === target)
    if (i < 0) return false
    shop.dirt.splice(i, 1)
  }
  if (target === first) shop.cleanAt = null
  refreshCleanliness(shop)
  schedulePerfume(s, shop, at)
  return true
}

export function nextPerfumeEvent(s: State) {
  const shop = s.perfume
  if (!shop) return Infinity
  const now = clockMinutes(s)
  // Older saves may have mess and a hired cleaner but no deadline. Wake the scheduler immediately.
  const cleanup = shop.cleanAt ?? (perfumeCleaningPending(shop, now) ? Math.max(opens, now) : Infinity)
  return Math.min(shop.nextArrival ?? Infinity, shop.queue?.[0]?.deadline ?? Infinity, cleanup,
    ...(open(now) ? thirsty(s, shop).map(pot => wiltAt(s.day, pot)) : []),
    ...shop.orders.map(o => o.deadline ?? Infinity))
}

export function advancePerfume(s: State) {
  const shop = s.perfume
  if (!shop) return false
  const now = clockMinutes(s)
  let changed = shop.cleanAt === null && perfumeCleaningPending(shop, now) && now >= opens
  if (open(now)) for (const pot of thirsty(s, shop)) {
    if (!due(wiltAt(s.day, pot), now)) continue
    if (!shop.dry.length && shop.dirt.length) shop.cleanAt = null
    shop.dry.push(pot)
    refreshCleanliness(shop)
    changed = true
  }
  if (due(shop.cleanAt, now)) {
    const target = shop.dry[0] ?? (shop.dirt.length ? `dirt${shop.dirt[0]}` as const : null)
    if (target) carePerfume(s, shop, target, shop.cleanAt!)
    else shop.cleanAt = null
    changed = true
  }
  if (due(shop.queue?.[0]?.deadline, now)) { fillDesks(shop, now); changed = true }
  for (const order of [...shop.orders]) {
    if (!due(order.deadline, now)) continue
    const at = order.deadline!
    if (order.stage === 'waiting') {
      const tech = freeTech(shop)
      if (!open(at) || due(order.expires, at)) {
        shop.orders = shop.orders.filter(o => o !== order)
        shop.missed++
        fillDesks(shop, at)
      } else {
        if (shop.team.greeter) order.greeted = true
        if (tech < 0 || !staffMix(s, shop, order, tech, at)) order.deadline = order.expires!
      }
    } else if (order.stage === 'mixing') {
      // A migrated staff order paid for a kit before v21 and had no saved drops.
      resumeStaffMix(shop, order)
      moveToWrap(s, shop, order, at)
    } else if (order.stage === 'wrapping') {
      settleBlend(s, shop, order, content.packagingFor(order.id), at)
    } else collectPerfume(s, shop, order.id, at)
    changed = true
  }
  while (due(shop.nextArrival, now)) { arrive(shop, shop.nextArrival!, s.day); changed = true }
  if (changed) schedulePerfume(s, shop, now)
  return changed
}

export function closePerfumeForNight(s: State) {
  const shop = s.perfume
  if (!shop) return
  for (const order of shop.orders) if (order.stage === 'mixing' && order.technician !== null) {
    resumeStaffMix(shop, order)
    moveToWrap(s, shop, order, midnight)
  }
  while (shop.wrapQueue.length) {
    const order = find(shop, shop.wrapQueue[0])!
    if (order.technician === null) { shop.wrapQueue.shift(); continue }
    settleBlend(s, shop, order, content.packagingFor(order.id), midnight)
  }
  while (shop.till.length) collectPerfume(s, shop, shop.till[0], midnight)
  shop.missed += shop.orders.length + (shop.queue?.length ?? 0)
  shop.orders = []
  delete shop.queue
  shop.nextArrival = shop.cleanAt = null
}

function resumeStaffMix(shop: Perfume, order: PerfumeOrder) {
  if (order.drops.length) return
  order.pours = structuredClone(order.recipe)
  order.drops = dropsFrom(order.pours)
  for (const ingredient of order.drops) takeDrop(shop, order, ingredient)
}

export function resetPerfumeDay(shop: Perfume | null, day: number) {
  if (!shop) return
  delete shop.queue
  Object.assign(shop, {
    orders: [], wrapQueue: [], till: [], receipts: [], arrived: 0, missed: 0, spent: 0, restockSpent: 0,
    restockOrders: 0, firstGuestId: (day - 1) * 16 + 1, expected: Math.min(perfumeMaxGuests, 8 + 2 * (shop.desks - 1)),
    arrivalGroup: shop.desks, arrivalStart: opens, nextArrival: opens, watered: [], cleanAt: null,
  })
  if (shop.team.cleaner && (shop.dry.length || shop.dirt.length)) shop.cleanAt = opens + cleanerTime
}
