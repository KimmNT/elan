import type { UniformPair } from '../content/uniform.ts'
import { bottles, ribbons } from '../content/perfume.ts'
import { opens, shiftEnd, midnight } from '../game/clock.ts'
import { canManage } from '../game/team.ts'
import {
  migratePerfume, perfumeIngredients, perfumeMaxDrops, perfumeMaxGuests, perfumePayout, perfumePlants, perfumeQueueCapacity,
  type Perfume, type PerfumeBill, type PerfumeOrder, type PerfumePour,
} from '../game/perfume.ts'
import { floorSpots } from '../content/home.ts'
import { readServiceShop, validServiceBill } from './save-spa.ts'

type RecordWithUniform = Perfume & { uniform: UniformPair | null }
const count = (v: number) => Number.isSafeInteger(v) && v >= 0
const minute = (v: number) => Number.isFinite(v) && v >= opens && v <= midnight
const name = (value: unknown) => typeof value === 'string' && /^[A-Z][a-z]{1,19}$/.test(value)
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const unique = <T>(items: T[]) => new Set(items).size === items.length
const ingredient = (value: unknown) => perfumeIngredients.some(id => id === value)
const pour = (v: unknown): v is PerfumePour =>
  object(v) && ingredient(v.ingredient) && typeof v.drops === 'number' && count(v.drops) && v.drops > 0 && v.drops <= perfumeMaxDrops
const pours = (value: unknown): value is PerfumePour[] =>
  Array.isArray(value) && value.every(pour) && value.reduce((sum, item) => sum + item.drops, 0) <= perfumeMaxDrops
const samePours = (a: PerfumePour[], b: PerfumePour[]) =>
  a.length === b.length && a.every((p, i) => p.ingredient === b[i].ingredient && p.drops === b[i].drops)

function bill(v: PerfumeBill) {
  if (!validServiceBill(v, 'perfume', true) ||
      (v.technician !== undefined && (!count(v.technician) || v.technician >= 4 || !v.staff))) return false
  if (!('mix' in v)) return v.total === 45
  const pay = perfumePayout(v.score)
  return object(v.mix) && pours(v.mix.recipe) && v.mix.recipe.length > 0 &&
    pours(v.mix.pours) && v.mix.pours.length > 0 && bottles.includes(v.mix.bottle) && ribbons.includes(v.mix.ribbon) &&
    (v.feedback === undefined || ['perfect', 'ingredient', 'measure', 'order', 'packaging'].includes(v.feedback)) &&
    v.tier === pay.tier && (v.legacyRate === true ? v.total === 45 && v.tip === 0 : v.total === pay.total && v.tip === pay.tip)
}

function order(o: PerfumeOrder, shop: Perfume) {
  if (!object(o) || !count(o.id) || !name(o.name) || !pours(o.recipe) || !o.recipe.length ||
      !pours(o.pours) || !Array.isArray(o.drops) || !o.drops.every(ingredient) ||
      (o.deadline !== null && !minute(o.deadline)) ||
      (o.held !== undefined && (o.stage !== 'mixing' || o.technician !== null || !pour(o.held))) ||
      (o.prepaid !== undefined && (!object(o.prepaid) || Object.entries(o.prepaid).some(([id, n]) =>
        !ingredient(id) || typeof n !== 'number' || !count(n) || n > 4))) ||
      (o.legacyRate !== undefined && o.legacyRate !== true) ||
      (o.greeted !== undefined && o.greeted !== true) ||
      (o.technician !== null && (!count(o.technician) || o.technician >= shop.team.technicians.length))) return false
  const expanded = o.pours.flatMap(p => Array(p.drops).fill(p.ingredient))
  if (expanded.length !== o.drops.length || expanded.some((id, i) => id !== o.drops[i]) ||
      expanded.length + (o.held?.drops ?? 0) > perfumeMaxDrops) return false
  if (o.stage === 'waiting') return count(o.desk!) && o.desk! < shop.desks && minute(o.expires!) &&
    o.expires! <= shiftEnd && o.deadline !== null && o.deadline <= o.expires! && o.bill === null &&
    o.technician === null && !o.pours.length && o.formula === undefined
  if (o.stage === 'mixing') return count(o.desk!) && o.desk! < shop.desks && o.bill === null &&
    o.formula === undefined && (o.technician === null) === (o.deadline === null)
  if (o.stage === 'wrapping') return o.desk === null && o.bill === null && object(o.formula) &&
    pours(o.formula.recipe) && pours(o.formula.pours) && o.pours.length > 0 &&
    samePours(o.recipe, o.formula.recipe) && samePours(o.pours, o.formula.pours)
  return o.stage === 'checkout' && o.desk === null && !!o.bill && bill(o.bill) && o.bill.guestId === o.id && o.bill.name === o.name
}

export function readOldPerfume(raw: unknown, day: number, now: number): RecordWithUniform | null {
  const saved = readServiceShop(raw, day, 'perfume')
  if (!saved) return null
  const { uniform, ...old } = saved
  return { ...migratePerfume(old, day, now), uniform }
}

export function readPerfume(raw: unknown, day: number): RecordWithUniform | null {
  if (!object(raw)) return null
  // Check shared identity, progression and furniture with the legacy reader. Orders, stock, team and receipts are validated below.
  const { desks, orders, wrapQueue, till, units, restockOn, firstGuestId, expected, arrivalGroup, arrivalStart,
    dry, watered, dirt, cleanliness, cleanAt, ...common } = raw
  const originalTeam = common.team
  if (!object(originalTeam) || !['greeter', 'cashier', 'manager', 'cleaner'].every(key => typeof originalTeam[key] === 'boolean') ||
      !Array.isArray(originalTeam.technicians) || !originalTeam.technicians.every(rank => rank === 'junior' || rank === 'senior')) return null
  if (!readServiceShop({ ...common, arrived: 0, missed: 0, queue: undefined, nextArrival: null, receipts: [], history: {},
    team: { technicians: [], cleaner: false, manager: false, greeter: false, cashier: false } }, day, 'perfume')) return null
  const shop = raw as unknown as RecordWithUniform
  if (shop.guest !== null || shop.stock !== 0 || !count(shop.desks) || shop.desks < 1 || shop.desks > 4 ||
      shop.team.technicians.length > shop.desks || (shop.team.manager && !canManage(shop.team)) ||
      typeof shop.restockOn !== 'boolean' || !count(shop.expected) || shop.expected > perfumeMaxGuests ||
      !count(shop.arrived) || shop.arrived > shop.expected || !count(shop.missed) ||
      !count(shop.arrivalGroup) || shop.arrivalGroup < 1 || shop.arrivalGroup > shop.desks ||
      !minute(shop.arrivalStart) || shop.arrivalStart > shiftEnd ||
      !(shop.firstGuestId === (day - 1) * 16 + 1 || shop.firstGuestId === (day - 1) * 8 + 1) ||
      (shop.nextArrival !== null && (!minute(shop.nextArrival) || shop.nextArrival >= shiftEnd)) ||
      !object(shop.units) || Object.keys(shop.units).length !== perfumeIngredients.length ||
      !perfumeIngredients.every(id => count(shop.units[id])) ||
      !Array.isArray(shop.orders) || !shop.orders.every(item => order(item, shop)) ||
      !Array.isArray(shop.receipts) || !shop.receipts.every(bill) ||
      !object(shop.history) || !Object.entries(shop.history).every(([key, bills]) => name(key) &&
        Array.isArray(bills) && bills.length <= 4 && bills.every(item => bill(item) && item.name === key))) return null
  const queue = shop.queue ?? []
  if (!Array.isArray(queue) || queue.length > perfumeQueueCapacity || !queue.every((guest, i) =>
    object(guest) && count(guest.id) && name(guest.name) && minute(guest.deadline) && guest.deadline <= shiftEnd &&
    (guest.recipe === undefined || pours(guest.recipe) && guest.recipe.length > 0) &&
    (!i || queue[i - 1].id < guest.id && queue[i - 1].deadline <= guest.deadline))) return null
  const ids = [...queue.map(o => o.id), ...shop.orders.map(o => o.id), ...shop.receipts.map(b => b.guestId)]
  const desksInUse = shop.orders.flatMap(o => o.desk === null ? [] : [o.desk])
  const technicians = shop.orders.flatMap(o => (o.stage === 'mixing' || o.stage === 'wrapping') && o.technician !== null ? [o.technician] : [])
  if (!unique(ids) || ids.length + shop.missed !== shop.arrived || !unique(desksInUse) || !unique(technicians) ||
      ids.some(id => id < shop.firstGuestId || id >= shop.firstGuestId + shop.arrived)) return null
  for (const [line, stage] of [[shop.wrapQueue, 'wrapping'], [shop.till, 'checkout']] as const) {
    const relevant = shop.orders.filter(o => o.stage === stage)
    if (!Array.isArray(line) || line.length !== relevant.length || !unique(line) ||
        line.some(id => !relevant.some(o => o.id === id)) ||
        line.slice(1).some(id => relevant.find(o => o.id === id)!.deadline !== null)) return null
  }
  if (!Array.isArray(shop.dry) || !Array.isArray(shop.watered) ||
      !unique([...shop.dry, ...shop.watered]) ||
      ![...shop.dry, ...shop.watered].every(pot => perfumePlants.some(id => id === pot)) ||
      !Array.isArray(shop.dirt) || !unique(shop.dirt) || !shop.dirt.every(spot => floorSpots(shop.desks).includes(spot)) ||
      shop.cleanliness !== Math.max(0, 100 - 25 * shop.dry.length - 15 * shop.dirt.length) ||
      (shop.cleanAt !== null && (!minute(shop.cleanAt) || !shop.team.cleaner || !(shop.dry.length || shop.dirt.length)))) return null
  return shop
}
