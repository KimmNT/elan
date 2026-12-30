import type { State, Team } from './api.ts'
import { clockMinutes, midnight, opens, shiftEnd } from './clock.ts'
import { canManage, hirePrices, initialTeam } from './team.ts'
import { perfumeStore, spaStore } from '../content/uniform.ts'
import { balance } from '../content/salon.ts'
import { requestFor, scoreBlend, validBlend, validFormula, type Blend, type Formula } from '../content/perfume.ts'
import type { RentalLot } from '../town/layout.ts'

export type SpaRole = 'technician' | 'greeter' | 'cashier'
export const spaPrices = {
  lease: 250, rent: 30, service: 30, stock: 18,
  technician: hirePrices.junior, greeter: hirePrices.greeter, cashier: hirePrices.cashier,
} as const
export const perfumePrices = { ...spaPrices, service: 45, stock: 24 } as const
export const servicePrices = { spa: spaPrices, perfume: perfumePrices }
export type ServiceShopId = keyof typeof servicePrices
export const finishes = ['original', 'lagoon', 'honey'] as const
export type ShopFinish = typeof finishes[number]
export const cabinetPrice = 75

export interface SpaBill {
  guestId: number
  name: string
  score: number
  stars: number
  reputation: number
  staff: boolean
  total: number
}

export interface PerfumeBill extends SpaBill { blend: Blend }

export interface WaitingServiceGuest {
  id: number
  name: string
  deadline: number // absolute town-clock minute when patience runs out
}

export interface ServiceGuest<B extends SpaBill> {
  id: number
  name: string
  stage: 'waiting' | 'treatment' | 'checkout'
  deadline: number | null
  bill: B | null
  formula?: Formula
}

export interface ServiceShop<I extends ServiceShopId, B extends SpaBill> {
  id: I
  lot: RentalLot
  finish?: ShopFinish
  cabinet?: boolean
  team: Team
  stock: number
  reputation: number
  level: number
  guest: ServiceGuest<B> | null
  queue?: WaitingServiceGuest[]
  receipts: B[]
  history: Record<string, B[]>
  arrived: number
  nextArrival: number | null
  missed: number
  spent: number
  restockSpent: number
  restockOrders: number
}

export type Spa = ServiceShop<typeof spaStore, SpaBill>
export type SpaGuest = ServiceGuest<SpaBill>
export type Perfume = ServiceShop<typeof perfumeStore, PerfumeBill>
export type PerfumeGuest = ServiceGuest<PerfumeBill>
const guestNames = {
  spa: ['Alice', 'Ben', 'Clara', 'Daniel', 'Eva', 'Finn', 'Grace', 'Hugo'],
  perfume: ['Amelia', 'Caleb', 'Chloe', 'Ethan', 'Isabel', 'Jack', 'Nora', 'Oliver'],
}
export const spaStockPack = 6
export const serviceQueueCapacity = 2
const greeting = 8
const welcomePatience = 45
const benchPatience = balance.patience * (shiftEnd - opens) / balance.duration
const treatment = 25
const checkout = 12
const beforeClose = (minutes: number) => minutes < shiftEnd - 1e-7
const dueAt = (deadline: number, minutes: number) => deadline <= minutes + 1e-7

export function freshShop<I extends ServiceShopId, B extends SpaBill>(
  id: I, lot: RentalLot, minutes: number, day: number,
): ServiceShop<I, B> {
  const shop: ServiceShop<I, B> = {
    id, lot, team: initialTeam([]), stock: spaStockPack,
    level: 1, reputation: 0, guest: null, receipts: [], history: {},
    arrived: 0, nextArrival: minutes < opens ? opens : null,
    missed: 0, spent: servicePrices[id].lease, restockSpent: 0, restockOrders: 0,
  }
  if (minutes >= opens && minutes < shiftEnd) arriveShop(shop, minutes, day)
  return shop
}

type AnyShop = ServiceShop<ServiceShopId, SpaBill>

function arriveShop(shop: AnyShop, minutes: number, day: number) {
  const guests = guestNames[shop.id]
  const name = guests[(day % guests.length + shop.arrived) % guests.length]
  const id = (day - 1) * guests.length + ++shop.arrived
  shop.nextArrival = minutes + 60 < shiftEnd ? minutes + 60 : null
  if (!shop.guest) welcomeShopGuest(shop, { id, name, deadline: shiftEnd }, minutes)
  else if ((shop.queue?.length ?? 0) < serviceQueueCapacity) {
    (shop.queue ??= []).push({ id, name, deadline: Math.min(minutes + benchPatience, shiftEnd) })
  } else shop.missed++
}

function welcomeShopGuest(shop: AnyShop, guest: WaitingServiceGuest, minutes: number) {
  const deadline = Math.min(guest.deadline, minutes + (shop.team.manager ? greeting : welcomePatience))
  shop.guest = { id: guest.id, name: guest.name, stage: 'waiting', deadline, bill: null }
}

function expireWaitingGuests(shop: AnyShop, minutes: number) {
  const queue = shop.queue
  if (!queue?.length) return false
  let expired = 0
  while (queue[expired] && dueAt(queue[expired].deadline, minutes)) expired++
  if (!expired) return false
  queue.splice(0, expired)
  shop.missed += expired
  if (!queue.length) delete shop.queue
  return true
}

function promoteWaitingGuest(shop: AnyShop, minutes: number) {
  expireWaitingGuests(shop, minutes)
  if (shop.guest || !beforeClose(minutes)) return
  const guest = shop.queue?.shift()
  if (guest) welcomeShopGuest(shop, guest, minutes)
  if (!shop.queue?.length) delete shop.queue
}

export function spaPhase(s: State): 'morning' | 'open' | 'closing' | 'closed' {
  const minutes = clockMinutes(s)
  if (!s.spa && !s.perfume) return 'closed'
  if (minutes < opens) return 'morning'
  if (beforeClose(minutes)) return 'open'
  return s.spa?.guest || s.perfume?.guest ? 'closing' : 'closed'
}

export function furnishShop(s: State, shop: AnyShop | null, item: ShopFinish | 'cabinet') {
  if (!shop) return false
  if (item === 'cabinet') {
    if (shop.cabinet || s.cash < cabinetPrice) return false
    shop.cabinet = true
    shop.spent += cabinetPrice
    s.cash -= cabinetPrice
  } else {
    if (!finishes.includes(item)) return false
    shop.finish = item
  }
  return true
}

export const packSize = (shop: AnyShop) => spaStockPack + (shop.cabinet ? 2 : 0)

export function stockShop(s: State, shop: AnyShop | null, automatic = false) {
  if (!shop) return false
  const price = automatic ? Math.ceil(servicePrices[shop.id].stock * 1.2) : servicePrices[shop.id].stock
  if (s.cash < price || (automatic && shop.restockOrders >= 2)) return false
  shop.stock += packSize(shop)
  shop.spent += price
  s.cash -= price
  if (automatic) {
    shop.restockSpent += price
    shop.restockOrders++
  }
  return true
}

export function beginShop(s: State, shop: AnyShop | null, staff = false, minutes = clockMinutes(s)) {
  if (!shop || shop.guest?.stage !== 'waiting' || !beforeClose(minutes)) return false
  if (staff && shop.stock < 2) stockShop(s, shop, true)
  if (!shop.stock) return false
  shop.stock--
  shop.guest.stage = 'treatment'
  shop.guest.deadline = staff ? Math.min(midnight, minutes + treatment) : null
  return true
}

function finishShop<I extends ServiceShopId, B extends SpaBill>(
  shop: ServiceShop<I, B> | null, score: number, makeBill: (bill: SpaBill) => B, staff: boolean, minutes: number,
) {
  const guest = shop?.guest
  if (!shop || guest?.stage !== 'treatment' || staff !== (guest.deadline !== null) ||
      !Number.isFinite(score) || score < 0 || score > 100 || (!staff && minutes >= midnight)) return false
  guest.bill = makeBill({
    guestId: guest.id, name: guest.name, score, staff, total: servicePrices[shop.id].service,
    stars: Math.max(1, Math.round(score / 20)), reputation: score >= 70 ? 2 : 1,
  })
  guest.stage = 'checkout'
  guest.deadline = shop.team.manager ? Math.min(midnight, minutes + checkout) : null
  return true
}

function spaResult(shop: Spa | null, score: number, staff: boolean, minutes: number) {
  return finishShop(shop, score, bill => bill, staff, minutes)
}

function perfumeResult(shop: Perfume | null, blend: Blend, staff: boolean, minutes: number) {
  if (!shop?.guest || !validBlend(blend)) return false
  const { top, heart, base, drops, bottle, ribbon } = blend
  return finishShop(shop, scoreBlend(shop.guest.id, blend),
    bill => ({ ...bill, blend: { top, heart, base, drops: [drops[0], drops[1], drops[2]], bottle, ribbon } }), staff, minutes)
}

export function finishSpa(s: State, score: number) {
  return spaResult(s.spa, score, false, clockMinutes(s))
}

export function measurePerfume(s: State, formula: Formula) {
  const guest = s.perfume?.guest
  if (guest?.stage !== 'treatment' || guest.deadline !== null || guest.formula ||
      clockMinutes(s) >= midnight || !validFormula(formula)) return false
  const { top, heart, base, drops } = formula
  guest.formula = { top, heart, base, drops: [...drops] }
  return true
}

export function finishPerfume(s: State, blend: Blend) {
  const guest = s.perfume?.guest
  if (!guest || !validBlend(blend)) return false
  const f = guest.formula
  if (f && (f.top !== blend.top || f.heart !== blend.heart || f.base !== blend.base ||
    f.drops.some((n, i) => n !== blend.drops[i]))) return false
  if (!perfumeResult(s.perfume, blend, false, clockMinutes(s))) return false
  delete guest.formula
  return true
}

function finishStaff(shop: Spa | Perfume, at: number) {
  if (shop.id === 'spa') return spaResult(shop, balance.staffQuality, true, at)
  return !!shop.guest && perfumeResult(shop, requestFor(shop.guest.id), true, at)
}

export function collectShop<I extends ServiceShopId, B extends SpaBill>(s: State, shop: ServiceShop<I, B> | null,
  minutes = clockMinutes(s)) {
  if (!shop || shop.guest?.stage !== 'checkout' || !shop.guest.bill) return false
  const bill = shop.guest.bill
  shop.guest = null
  shop.receipts.push(bill)
  shop.history[bill.name] = [...(shop.history[bill.name] ?? []), bill].slice(-4)
  s.cash += bill.total
  shop.reputation += bill.reputation
  shop.level = balance.thresholds.filter(n => n <= shop.reputation).length
  promoteWaitingGuest(shop, minutes)
  return true
}

export function hireShop(s: State, shop: AnyShop | null, role: SpaRole) {
  if (!shop || shop.level < 4 || !['technician', 'greeter', 'cashier'].includes(role) ||
      (role === 'technician' ? shop.team.technicians.length > 0 : shop.team[role])) return false
  const price = servicePrices[shop.id][role]
  if (s.cash < price) return false
  if (role === 'technician') shop.team.technicians.push('junior')
  else shop.team[role] = true
  s.cash -= price
  shop.spent += price
  return true
}

export function manageShop(s: State, shop: AnyShop | null) {
  if (!shop || shop.team.manager || !canManage(shop.team) || shop.guest?.stage === 'treatment') return false
  shop.team.manager = true
  const guest = shop.guest
  const minutes = clockMinutes(s)
  if (guest?.stage === 'waiting') guest.deadline = Math.min(guest.deadline!, minutes + greeting)
  if (guest?.stage === 'checkout') guest.deadline = Math.min(midnight, minutes + checkout)
  return true
}

/** The shared clock steps to each shop deadline, including while the owner is away. */
function nextShopEvent(shop: AnyShop | null) {
  return Math.min(shop?.nextArrival ?? Infinity, shop?.guest?.deadline ?? Infinity, shop?.queue?.[0]?.deadline ?? Infinity)
}

export function nextServiceEvent(s: State) {
  return Math.min(nextShopEvent(s.spa), nextShopEvent(s.perfume))
}

function advanceShop(s: State, shop: Spa | Perfume | null) {
  if (!shop) return false
  const minutes = clockMinutes(s)
  const due = (deadline: number | null): deadline is number => deadline !== null && dueAt(deadline, minutes)
  const guest = shop.guest
  let changed = expireWaitingGuests(shop, minutes)
  if (guest && due(guest.deadline)) {
    const at = guest.deadline
    if (guest.stage === 'waiting') {
      if (!shop.team.manager || !beginShop(s, shop, true, at)) {
        shop.guest = null
        shop.missed++
        promoteWaitingGuest(shop, at)
      }
    } else if (guest.stage === 'treatment') finishStaff(shop, at)
    else collectShop(s, shop, at)
    changed = true
  }
  if (due(shop.nextArrival)) {
    arriveShop(shop, shop.nextArrival, s.day)
    changed = true
  }
  return changed
}

export function advanceServiceShops(s: State) {
  const spa = advanceShop(s, s.spa)
  const perfume = advanceShop(s, s.perfume)
  return spa || perfume
}

function closeShopForNight(s: State, shop: Spa | Perfume | null) {
  if (!shop) return
  const guest = shop.guest
  if (guest?.stage === 'treatment' && guest.deadline !== null) finishStaff(shop, midnight)
  collectShop(s, shop, midnight)
  shop.missed += shop.queue?.length ?? 0
  delete shop.queue
  if (shop.guest) shop.missed++
  shop.guest = null
  shop.nextArrival = null
}

export function closeServiceShopsForNight(s: State) {
  closeShopForNight(s, s.spa)
  closeShopForNight(s, s.perfume)
}

export function resetServiceDay(shop: AnyShop | null) {
  if (!shop) return
  delete shop.queue
  Object.assign(shop, {
    guest: null, receipts: [], arrived: 0, nextArrival: opens, missed: 0,
    spent: 0, restockSpent: 0, restockOrders: 0,
  })
}
