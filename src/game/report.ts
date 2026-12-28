import type { DayReport, SpaDayReport, State } from './api.ts'
import { bills, loanSize } from './studio.ts'
import { spaPhase } from './spa.ts'

function spaReport(s: State, due: ReturnType<typeof bills>['spa']): SpaDayReport | null {
  const spa = s.spa
  if (!spa || !due) return null
  return {
    receipts: structuredClone(spa.receipts),
    earned: spa.receipts.reduce((sum, bill) => sum + bill.total, 0),
    missed: spa.missed, spent: spa.spent, restockSpent: spa.restockSpent, restockOrders: spa.restockOrders,
    rent: due.rent, wages: due.wages, billsDue: due.total, billsPaid: 0,
    level: spa.level, reputation: spa.reputation,
  }
}

/** A live quote only. Purchases and repayments have already come out of the wallet. */
export function daySummary(s: State) {
  const due = bills(s)
  const spa = spaReport(s, due.spa)
  const earned = s.receipts.reduce((total, receipt) => total + receipt.total, spa?.earned ?? 0)
  const spent = s.spent + (spa?.spent ?? 0)
  const { borrowed, repaid } = s.studio
  const opening = s.cash - earned + spent + repaid - borrowed
  const automaticLoan = s.phase === 'closed' && spaPhase(s) === 'closed' ? Math.ceil(due.shortfall / loanSize) * loanSize : 0
  return { due, spa, earned, spent, opening, automaticLoan, afterBills: s.cash + automaticLoan - due.total }
}

/** Today's closing report as it stands now. Unread, and not yet settled (no bills paid, no loan). */
export function reportOf(s: State): DayReport {
  const due = bills(s)
  return {
    day: s.day,
    receipts: structuredClone(s.receipts),
    missed: s.missed,
    declined: s.declined,
    substitutes: structuredClone(s.substitutes),
    spent: s.spent,
    restockSpent: s.restock.spent,
    restockOrders: s.restock.orders,
    cleanliness: s.cleanliness,
    display: s.display,
    billsDue: due.total,
    billsPaid: 0,
    loan: 0,
    debt: s.studio.debt,
    level: s.level,
    reputation: s.reputation,
    unread: true,
    loanUnread: false,
    spa: spaReport(s, due.spa),
  }
}

/** What the player saw in a report: a change here makes a read report unread again. Settlement does not count. */
export function activity(r: DayReport) {
  const { day, receipts, missed, declined, substitutes, spent, restockSpent, restockOrders, cleanliness, display } = r
  return JSON.stringify({ day, receipts, missed, declined, substitutes, spent, restockSpent, restockOrders, cleanliness, display, spa: r.spa ?? null })
}
