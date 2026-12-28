import type { State, Team } from './api.ts'
import { clockMinutes, midnight, opens, shiftEnd } from './clock.ts'
import { canManage, hirePrices, initialTeam } from './team.ts'
import { spaStore } from '../content/uniform.ts'
import { balance } from '../content/salon.ts'

export type SpaRole = 'technician' | 'greeter' | 'cashier'
export const spaPrices = {
  lease: 250, rent: 30, service: 30, stock: 18,
  technician: hirePrices.junior, greeter: hirePrices.greeter, cashier: hirePrices.cashier,
} as const

export interface SpaBill {
  guestId: number
  name: string
  score: number
  stars: number
  reputation: number
  staff: boolean
  total: number
}

export interface SpaGuest {
  id: number
  name: string
  stage: 'waiting' | 'treatment' | 'checkout'
  deadline: number | null
  bill: SpaBill | null
}

export interface Spa {
  id: typeof spaStore
  lot: 'shop'
  team: Team
  stock: number
  reputation: number
  level: number
  guest: SpaGuest | null
  receipts: SpaBill[]
  history: Record<string, SpaBill[]>
  arrived: number
  nextArrival: number | null
  missed: number
  spent: number
  restockSpent: number
  restockOrders: number
}

const guests = ['Alice', 'Ben', 'Clara', 'Daniel', 'Eva', 'Finn', 'Grace', 'Hugo']
export const spaStockPack = 6
const greeting = 8
const treatment = 25
const checkout = 12
const delivery = Math.ceil(spaPrices.stock * 1.2)
const beforeClose = (minutes: number) => minutes < shiftEnd - 1e-7

export function freshSpa(minutes: number, day: number): Spa {
  const spa: Spa = {
    id: spaStore, lot: 'shop', team: initialTeam([]), stock: spaStockPack,
    level: 1, reputation: 0, guest: null, receipts: [], history: {},
    arrived: 0, nextArrival: minutes < opens ? opens : null,
    missed: 0, spent: spaPrices.lease, restockSpent: 0, restockOrders: 0,
  }
  if (minutes >= opens && minutes < shiftEnd) arriveSpa(spa, minutes, day)
  return spa
}

function arriveSpa(spa: Spa, minutes: number, day: number) {
  const name = guests[(day % guests.length + spa.arrived) % guests.length]
  const id = (day - 1) * guests.length + ++spa.arrived
  spa.nextArrival = minutes + 60 < shiftEnd ? minutes + 60 : null
  if (spa.guest) {
    spa.missed++
    return
  }
  spa.guest = { id, name, stage: 'waiting', deadline: Math.min(minutes + (spa.team.manager ? greeting : 45), shiftEnd), bill: null }
}

export function spaPhase(s: State): 'morning' | 'open' | 'closing' | 'closed' {
  const minutes = clockMinutes(s)
  if (!s.spa) return 'closed'
  if (minutes < opens) return 'morning'
  if (beforeClose(minutes)) return 'open'
  return s.spa.guest ? 'closing' : 'closed'
}

export function stockSpa(s: State, automatic = false) {
  const spa = s.spa
  const price = automatic ? delivery : spaPrices.stock
  if (!spa || s.cash < price || (automatic && spa.restockOrders >= 2)) return false
  spa.stock += spaStockPack
  spa.spent += price
  s.cash -= price
  if (automatic) {
    spa.restockSpent += price
    spa.restockOrders++
  }
  return true
}

export function beginSpa(s: State, staff = false, minutes = clockMinutes(s)) {
  const spa = s.spa
  if (!spa || spa.guest?.stage !== 'waiting' || !beforeClose(minutes)) return false
  if (staff && spa.stock < 2) stockSpa(s, true)
  if (!spa.stock) return false
  spa.stock--
  spa.guest.stage = 'treatment'
  spa.guest.deadline = staff ? Math.min(midnight, minutes + treatment) : null
  return true
}

export function finishSpa(s: State, score: number, staff = false, minutes = clockMinutes(s)) {
  const spa = s.spa
  const guest = spa?.guest
  if (!spa || guest?.stage !== 'treatment' || staff !== (guest.deadline !== null) ||
      !Number.isFinite(score) || score < 0 || score > 100 || (!staff && minutes >= midnight)) return false
  guest.bill = {
    guestId: guest.id, name: guest.name, score, staff, total: spaPrices.service,
    stars: Math.max(1, Math.round(score / 20)), reputation: score >= 70 ? 2 : 1,
  }
  guest.stage = 'checkout'
  guest.deadline = spa.team.manager ? Math.min(midnight, minutes + checkout) : null
  return true
}

export function collectSpa(s: State) {
  const spa = s.spa
  if (!spa || spa.guest?.stage !== 'checkout' || !spa.guest.bill) return false
  const bill = spa.guest.bill
  spa.guest = null
  spa.receipts.push(bill)
  spa.history[bill.name] = [...(spa.history[bill.name] ?? []), bill].slice(-4)
  s.cash += bill.total
  spa.reputation += bill.reputation
  spa.level = balance.thresholds.filter(n => n <= spa.reputation).length
  return true
}

export function hireSpa(s: State, role: SpaRole) {
  const spa = s.spa
  if (!spa || spa.level < 4 || !['technician', 'greeter', 'cashier'].includes(role) ||
      (role === 'technician' ? spa.team.technicians.length > 0 : spa.team[role])) return false
  const price = spaPrices[role]
  if (s.cash < price) return false
  if (role === 'technician') spa.team.technicians.push('junior')
  else spa.team[role] = true
  s.cash -= price
  spa.spent += price
  return true
}

export function manageSpa(s: State) {
  const spa = s.spa
  if (!spa || spa.team.manager || !canManage(spa.team) || spa.guest?.stage === 'treatment') return false
  spa.team.manager = true
  const guest = spa.guest
  const minutes = clockMinutes(s)
  if (guest?.stage === 'waiting') guest.deadline = Math.min(guest.deadline!, minutes + greeting)
  if (guest?.stage === 'checkout') guest.deadline = Math.min(midnight, minutes + checkout)
  return true
}

/** The shared clock steps to each spa deadline, including while the owner is away. */
export function nextSpaEvent(spa: Spa | null) {
  return Math.min(spa?.nextArrival ?? Infinity, spa?.guest?.deadline ?? Infinity)
}

export function advanceSpa(s: State) {
  const spa = s.spa
  if (!spa) return false
  const minutes = clockMinutes(s)
  const due = (deadline: number | null): deadline is number => deadline !== null && deadline <= minutes + 1e-7
  const guest = spa.guest
  let changed = false
  if (guest && due(guest.deadline)) {
    const at = guest.deadline
    if (guest.stage === 'waiting') {
      if (!spa.team.manager || !beginSpa(s, true, at)) {
        spa.guest = null
        spa.missed++
      }
    } else if (guest.stage === 'treatment') finishSpa(s, balance.staffQuality, true, at)
    else collectSpa(s)
    changed = true
  }
  if (due(spa.nextArrival)) {
    arriveSpa(spa, spa.nextArrival, s.day)
    changed = true
  }
  return changed
}

export function closeSpaForNight(s: State) {
  const spa = s.spa
  if (!spa) return
  const guest = spa.guest
  if (guest?.stage === 'treatment' && guest.deadline !== null) finishSpa(s, balance.staffQuality, true, midnight)
  collectSpa(s)
  if (spa.guest) spa.missed++
  spa.guest = null
  spa.nextArrival = null
}

export function resetSpaDay(spa: Spa | null) {
  if (!spa) return
  Object.assign(spa, {
    guest: null, receipts: [], arrived: 0, nextArrival: opens, missed: 0,
    spent: 0, restockSpent: 0, restockOrders: 0,
  })
}
