import type { DayReport, State } from './api.ts'
import { bills, loanSize } from './studio.ts'

/** A live quote only. Purchases and repayments have already come out of the wallet. */
export function daySummary(s: State) {
  const due = bills(s)
  const earned = s.receipts.reduce((total, receipt) => total + receipt.total, 0)
  const { borrowed, repaid } = s.studio
  const opening = s.cash - earned + s.spent + repaid - borrowed
  const automaticLoan = s.phase === 'closed' ? Math.ceil(due.shortfall / loanSize) * loanSize : 0
  return { due, earned, opening, automaticLoan, afterBills: s.cash + automaticLoan - due.total }
}

/** Today's closing report as it stands now. Unread, and not yet settled (no bills paid, no loan). */
export function reportOf(s: State): DayReport {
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
    billsDue: bills(s).total,
    billsPaid: 0,
    loan: 0,
    debt: s.studio.debt,
    level: s.level,
    reputation: s.reputation,
    unread: true,
    loanUnread: false,
  }
}

/** What the player saw in a report: a change here makes a read report unread again. Settlement does not count. */
export function activity(r: DayReport) {
  const { day, receipts, missed, declined, substitutes, spent, restockSpent, restockOrders, cleanliness, display } = r
  return JSON.stringify({ day, receipts, missed, declined, substitutes, spent, restockSpent, restockOrders, cleanliness, display })
}
