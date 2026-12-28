import { balance } from '../content/salon.ts'
import { spaStore, type UniformPair } from '../content/uniform.ts'
import { opens, shiftEnd, midnight } from '../game/clock.ts'
import { spaPrices, type Spa, type SpaBill, type SpaGuest } from '../game/spa.ts'
import { canManage } from '../game/team.ts'
import type { SpaDayReport, Team } from '../game/api.ts'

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

function validBill(bill: SpaBill) {
  return record(bill) && count(bill.guestId) && bill.guestId > 0 && name(bill.name) &&
    Number.isFinite(bill.score) && bill.score >= 0 && bill.score <= 100 &&
    count(bill.stars) && bill.stars >= 1 && bill.stars <= 5 &&
    count(bill.reputation) && bill.reputation >= 1 && bill.reputation <= 2 &&
    typeof bill.staff === 'boolean' && bill.total === spaPrices.service
}

export function validSpaReport(report: SpaDayReport) {
  return record(report) && Array.isArray(report.receipts) && report.receipts.every(validBill) &&
    [report.earned, report.missed, report.spent, report.restockSpent, report.restockOrders,
      report.rent, report.wages, report.billsDue, report.billsPaid, report.level, report.reputation].every(count) &&
    report.earned === report.receipts.reduce((sum, bill) => sum + bill.total, 0) &&
    report.rent === spaPrices.rent && report.billsDue === report.rent + report.wages &&
    (report.billsPaid === 0 || report.billsPaid === report.billsDue)
}

function validGuest(guest: SpaGuest) {
  if (!record(guest) || !count(guest.id) || guest.id === 0 || !name(guest.name) ||
      !(guest.deadline === null || minute(guest.deadline))) return false
  if (guest.stage === 'waiting') return guest.bill === null && guest.deadline !== null && guest.deadline <= shiftEnd
  if (guest.stage === 'treatment') return guest.bill === null
  return guest.stage === 'checkout' && validBill(guest.bill!) &&
    guest.bill!.guestId === guest.id && guest.bill!.name === guest.name
}

/** Reject unknown or inconsistent store records without dropping their progress. */
export function readSpa(raw: unknown, day: number): (Spa & { uniform: UniformPair | null }) | null {
  if (!record(raw)) return null
  const spa = raw as Spa & { uniform: UniformPair | null }
  const keys = ['id', 'lot', 'team', 'stock', 'level', 'reputation', 'guest', 'receipts', 'history',
    'arrived', 'nextArrival', 'missed', 'spent', 'restockSpent', 'restockOrders', 'uniform']
  if (Object.keys(spa).some(key => !keys.includes(key)) ||
      spa.id !== spaStore || spa.lot !== 'shop' || !validTeam(spa.team) ||
      ![spa.stock, spa.reputation, spa.arrived, spa.missed, spa.spent, spa.restockSpent, spa.restockOrders].every(count) ||
      spa.level !== balance.thresholds.filter(n => n <= spa.reputation).length ||
      spa.restockSpent > spa.spent || spa.arrived > 8 ||
      (spa.nextArrival !== null && (!minute(spa.nextArrival) || spa.nextArrival >= shiftEnd)) ||
      (spa.guest !== null && !validGuest(spa.guest)) ||
      !Array.isArray(spa.receipts) || !spa.receipts.every(validBill) ||
      !record(spa.history) || !Object.entries(spa.history).every(([key, visits]) =>
        name(key) && Array.isArray(visits) && visits.length <= 4 && visits.every(bill => validBill(bill) && bill.name === key))) return null
  const ids = [...spa.receipts.map(bill => bill.guestId), ...(spa.guest ? [spa.guest.id] : [])]
  if (spa.arrived !== ids.length + spa.missed || new Set(ids).size !== ids.length ||
      ids.some(id => id <= (day - 1) * 8 || id > (day - 1) * 8 + spa.arrived) ||
      (!spa.team.manager && (spa.receipts.some(bill => bill.staff) ||
        (spa.guest?.stage !== 'waiting' && spa.guest?.deadline != null)))) return null
  return spa
}
