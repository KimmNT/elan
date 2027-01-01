import { walls, floors } from '../content/finishes.ts'
import type { Pet } from '../content/home.ts'
import type { State } from './api.ts'
import { allStoresClosed, servicePrices, type Perfume, type Spa } from './spa.ts'

export const petPrice: Record<Pet, number> = { cat: 0, kitten: 40, dog: 65, rabbit: 50 }
export const loanSize = 500
export const interestPercent = 2
export const supportPay = 5
export const payroll = {
  junior: { base: 10, perJob: 2 },
  senior: { base: 16, perJob: 3 }
}
export interface Studio {
  wall: string
  wallHex: string
  floor: string
  finishes: string[]
  debt: number
  borrowed: number
  repaid: number
}

export function freshStudio(): Studio {
  return { wall: 'original', wallHex: '#ad8b7e', floor: 'original', finishes: [],
    debt: 0, borrowed: 0, repaid: 0 }
}

const isHex = (color: string) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
const paid = new Set([ ...walls, ...floors ].filter(item => item.price).map(item => item.id))
export function validStudio(x: Studio): boolean {
  return !!x && isHex(x.wallHex) && Array.isArray(x.finishes)
    && new Set(x.finishes).size === x.finishes.length && x.finishes.every(id => paid.has(id))
    && walls.some(item => item.id === x.wall && (!item.price || x.finishes.includes(x.wall)))
    && floors.some(item => item.id === x.floor && (!item.price || x.finishes.includes(x.floor)))
    && [x.debt, x.borrowed, x.repaid].every(n => Number.isSafeInteger(n) && n >= 0)
    && x.borrowed % loanSize === 0 && x.debt + x.repaid >= x.borrowed
}

export function applyFinish(s: State, kind: 'wall' | 'floor', id: string, hex?: string) {
  const item = (kind === 'wall' ? walls : kind === 'floor' ? floors : []).find(f => f.id === id)
  const room = s.studio
  if (!item || (hex !== undefined && (id !== 'rgb' || !isHex(hex)))) return false
  if (item.price && !room.finishes.includes(id)) {
    if (item.price > s.cash) return false
    s.cash -= item.price
    s.spent += item.price
    room.finishes.push(id)
  }
  room[kind] = id
  if (hex) room.wallHex = hex.toLowerCase()
  return true
}

// Quote only. The single debit happens at bedtime (Salon.endDay), never on opening a panel.
export function bills(s: State) {
  const { debt, borrowed } = s.studio
  const water = 2 + s.receipts.length
  const electricity = 5 + s.receipts.filter(b => b.service === 'gel').length
  const rent = s.owned.includes('wing') ? 65 : s.owned.includes('desk') ? 50 : s.level >= 3 ? 35 : 25
  const helpers = [s.team.greeter, s.team.cashier, s.team.cleaner].filter(Boolean).length
  // Pay each technician at their rank on reopening. Pre-roster receipts belong to the first hire.
  const technicians = s.team.technicians.map((rank, index) => {
    const jobs = s.receipts.filter(b => b.staff && (b.technician ?? 0) === index).length
    const { base, perJob } = payroll[rank]
    return { rank, jobs, base, perJob, total: base + jobs * perJob }
  })
  const wages = technicians.reduce((sum, worker) => sum + worker.total, supportPay * helpers)
  // New advances get the rest of closing night free. Repayments reduce older principal first.
  const interest = Math.ceil(Math.max(0, debt - borrowed) * interestPercent / 100)
  const nailsTotal = water + electricity + rent + wages + interest
  const spa = s.spa ? serviceBills(s.spa) : null
  const perfume = s.perfume ? serviceBills(s.perfume) : null
  const total = nailsTotal + (spa?.total ?? 0) + (perfume?.total ?? 0)
  return { water, electricity, rent, wages, technicians, helpers, interest, nailsTotal, spa, perfume, total, shortfall: Math.max(0, total - s.cash) }
}

function serviceBills(shop: Spa | Perfume) {
  const helpers = Number(shop.team.greeter) + Number(shop.team.cashier) + Number(shop.team.cleaner)
  const technicians = shop.team.technicians.map((rank, index) => {
    const jobs = shop.id === 'perfume'
      ? shop.receipts.filter(bill => bill.staff && (bill.technician ?? 0) === index).length
      : shop.receipts.filter(bill => bill.staff).length
    const { base, perJob } = payroll[rank]
    return { rank, jobs, base, perJob, total: base + jobs * perJob }
  })
  const wages = technicians.reduce((total, tech) => total + tech.total, supportPay * helpers)
  const rent = servicePrices[shop.id].rent
  return { rent, wages, total: rent + wages, technicians, helpers }
}

export function borrow(s: State) {
  if (!allStoresClosed(s) || !bills(s).shortfall) return false
  s.cash += loanSize
  s.studio.debt += loanSize
  s.studio.borrowed += loanSize
  return true
}

export function repay(s: State, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > s.studio.debt || amount > s.cash) return false
  // Reserve enough for today's bills, including the reduced interest after paying down principal.
  const after = { ...s, studio: { ...s.studio, debt: s.studio.debt - amount } }
  if (s.cash - amount < bills(after).total) return false
  s.cash -= amount
  s.studio.debt -= amount
  s.studio.repaid += amount
  return true
}

export function settleDay(s: State) {
  if (!allStoresClosed(s)) return false
  const due = bills(s)
  if (due.shortfall) return false
  s.cash -= due.total
  return true
}

export function resetDaily(s: State) {
  s.studio.borrowed = s.studio.repaid = 0
}
