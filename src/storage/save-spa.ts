import { balance } from '../content/salon.ts'
import { type UniformPair } from '../content/uniform.ts'
import { opens, shiftEnd, midnight } from '../game/clock.ts'
import { finishes, servicePrices, serviceQueueCapacity,
  type ServiceShopId, type Spa, type SpaBill, type SpaGuest, type WaitingServiceGuest } from '../game/spa.ts'
import { perfumePriceCeiling, perfumePriceFloor, type LegacyPerfume } from '../game/perfume.ts'
import { canManage } from '../game/team.ts'
import type { SpaDayReport, Team } from '../game/api.ts'
import { validBlend, validFormula, validMixBlend } from '../content/perfume.ts'
import { rentalLots } from '../town/layout.ts'

const count = (n: number) => Number.isSafeInteger(n) && n >= 0
const minute = (n: number) => Number.isFinite(n) && n >= opens && n <= midnight
const record = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x)
const name = (s: string) => typeof s === 'string' && /^[A-Z][a-z]{1,19}$/.test(s)

function validTeam(team: Team) {
  return record(team) && Array.isArray(team.technicians) && team.technicians.length <= 1 &&
    team.technicians.every(rank => rank === 'junior') && team.cleaner === false &&
    [team.greeter, team.cashier, team.manager].every(flag => typeof flag === 'boolean') &&
    (!team.manager || canManage(team))
}

export function validServiceBill(bill: SpaBill, id: ServiceShopId, variable = false) {
  return record(bill) && count(bill.guestId) && bill.guestId > 0 && name(bill.name) &&
    Number.isFinite(bill.score) && bill.score >= 0 && bill.score <= 100 &&
    count(bill.stars) && bill.stars >= 1 && bill.stars <= 5 &&
    count(bill.reputation) && bill.reputation >= 1 && bill.reputation <= 2 &&
    typeof bill.staff === 'boolean' && (id === 'perfume' && variable
      ? count(bill.total) && bill.total >= perfumePriceFloor && bill.total <= perfumePriceCeiling
      : bill.total === servicePrices[id].service) &&
    (id === 'perfume'
      ? (variable && 'mix' in bill ? validMixBlend(bill.mix) && !('blend' in bill) : 'blend' in bill && validBlend(bill.blend))
      : !('blend' in bill) && !('mix' in bill))
}

export function validSpaReport(report: SpaDayReport, id: ServiceShopId = 'spa') {
  return record(report) && Array.isArray(report.receipts) && report.receipts.every(bill => validServiceBill(bill, id, true)) &&
    [report.earned, report.missed, report.spent, report.restockSpent, report.restockOrders,
      report.rent, report.wages, report.billsDue, report.billsPaid, report.level, report.reputation].every(count) &&
    report.earned === report.receipts.reduce((sum, bill) => sum + bill.total, 0) &&
    report.rent === servicePrices[id].rent && report.billsDue === report.rent + report.wages &&
    (report.billsPaid === 0 || report.billsPaid === report.billsDue)
}

function validGuest(guest: SpaGuest, id: ServiceShopId) {
  if (!record(guest) || !count(guest.id) || guest.id === 0 || !name(guest.name) ||
      !(guest.deadline === null || minute(guest.deadline))) return false
  if (guest.formula !== undefined && (id !== 'perfume' || guest.stage !== 'treatment' || guest.deadline !== null ||
    !validFormula(guest.formula))) return false
  if (guest.stage === 'waiting') return guest.bill === null && guest.deadline !== null && guest.deadline <= shiftEnd
  if (guest.stage === 'treatment') return guest.bill === null
  return guest.stage === 'checkout' && validServiceBill(guest.bill!, id) &&
    guest.bill!.guestId === guest.id && guest.bill!.name === guest.name
}

function validQueue(queue: WaitingServiceGuest[], current: SpaGuest | null) {
  return Array.isArray(queue) && queue.length <= serviceQueueCapacity && (!queue.length || current !== null) &&
    queue.every((guest, index) => {
      const before = queue[index - 1]
      return record(guest) && count(guest.id) && guest.id > (before?.id ?? current?.id ?? 0) &&
        name(guest.name) && minute(guest.deadline) && guest.deadline <= shiftEnd &&
        (!before || guest.deadline >= before.deadline)
    })
}

/** Reject unknown or inconsistent store records without dropping their progress. */
export function readServiceShop<I extends ServiceShopId>(raw: unknown, day: number, id: I):
  ((I extends 'spa' ? Spa : LegacyPerfume) & { uniform: UniformPair | null }) | null {
  if (!record(raw)) return null
  const spa = raw as (I extends 'spa' ? Spa : LegacyPerfume) & { uniform: UniformPair | null }
  const keys = ['id', 'lot', 'team', 'stock', 'level', 'reputation', 'guest', 'receipts', 'history',
    'arrived', 'nextArrival', 'missed', 'spent', 'restockSpent', 'restockOrders', 'uniform', 'finish', 'cabinet', 'queue']
  if (Object.keys(spa).some(key => !keys.includes(key)) ||
      (spa.finish !== undefined && !finishes.includes(spa.finish)) ||
      (spa.cabinet !== undefined && typeof spa.cabinet !== 'boolean') ||
      spa.id !== id || !rentalLots.includes(spa.lot) || !validTeam(spa.team) ||
      ![spa.stock, spa.reputation, spa.arrived, spa.missed, spa.spent, spa.restockSpent, spa.restockOrders].every(count) ||
      spa.level !== balance.thresholds.filter(n => n <= spa.reputation).length ||
      spa.restockSpent > spa.spent || spa.arrived > 8 ||
      (spa.nextArrival !== null && (!minute(spa.nextArrival) || spa.nextArrival >= shiftEnd)) ||
      (spa.guest !== null && !validGuest(spa.guest, id)) ||
      (spa.queue !== undefined && !validQueue(spa.queue, spa.guest)) ||
      !Array.isArray(spa.receipts) || !spa.receipts.every(bill => validServiceBill(bill, id)) ||
      !record(spa.history) || !Object.entries(spa.history).every(([key, visits]) =>
        name(key) && Array.isArray(visits) && visits.length <= 4 && visits.every(bill => validServiceBill(bill, id) && bill.name === key))) return null
  const ids = [...spa.receipts.map(bill => bill.guestId), ...(spa.guest ? [spa.guest.id] : []),
    ...(spa.queue?.map(guest => guest.id) ?? [])]
  if (spa.arrived !== ids.length + spa.missed || new Set(ids).size !== ids.length ||
      ids.some(id => id <= (day - 1) * 8 || id > (day - 1) * 8 + spa.arrived) ||
      (!spa.team.manager && (spa.receipts.some(bill => bill.staff) ||
        (spa.guest?.stage !== 'waiting' && spa.guest?.deadline != null)))) return null
  return spa
}
