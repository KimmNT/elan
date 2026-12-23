import type { DayReport } from '../game/api.ts'
import { balance } from '../content/salon.ts'
import { symbol } from './pictures.ts'
import { review, t, tn } from '../i18n/index.ts'

const line = (label: string, amount: string | number) => '<div class="line"><span>' + label + '</span><b>' + amount + '</b></div>'
const coins = (n: number) => t('{n} coins', { n })

/** Tonight's bills, for a report read before bed. */
export interface Tonight { due: number; shortfall: number; cash: number; nextDay: number }

/**
 * A closing report's body, from the stored snapshot. Read before bed (`tonight` given) it says what bedtime will pay;
 * read the morning after, it says what was paid and borrowed.
 */
export function reportBody(r: DayReport, tonight?: Tonight) {
  const sum = (key: 'total' | 'tip' | 'seasonal' | 'bonus') => r.receipts.reduce((n, b) => n + b[key], 0)
  const next = balance.thresholds[r.level]
  const staff = r.receipts.filter(b => b.staff).length
  const count = r.receipts.length
  const average = count ? (r.receipts.reduce((n, b) => n + b.stars, 0) / count).toFixed(1) + ' / 5' : t('No reviews')
  const clean = t(r.cleanliness < 80 ? 'Bring cleanliness back to 80% to remove the booking penalty.' : 'No cleanliness penalty.')
  const due = tonight ? tonight.due : r.billsPaid
  return '<div class="totals"><span>' + symbol('cash').outerHTML + t('Total income') + '<b>' + coins(sum('total')) + '</b></span><span>' + symbol('door').outerHTML + t('Served') + '<b>' + count + '</b></span><span>' + symbol('stars').outerHTML + t('Avg. review') + '<b>' + average + '</b></span></div>' +
    '<p>' + t('{n} missed', { n: r.missed }) + ' · ' + (r.declined ? t('{n} declined', { n: r.declined }) + ' · ' : '') + t('{n} served by staff', { n: staff }) + '</p>' +
    '<small>' + t('{tips} tips · {seasonal} seasonal and trending · {bonus} room bonus', { tips: sum('tip'), seasonal: sum('seasonal'), bonus: sum('bonus') }) + '</small>' +
    line(t('Purchases'), r.spent) + line(t(tonight ? 'Bills due' : 'Bills paid'), due) + line(t('Income after costs'), sum('total') - r.spent - due) +
    (r.debt ? line(t('Loan balance'), r.debt) : '') +
    '<p>' + t('Level {level} · {reputation} reputation', { level: r.level, reputation: r.reputation + (next ? ' / ' + next : '') }) + '</p>' +
    (r.substitutes.length ? '<details><summary>' + t('{n} swapped for lack of stock', { n: r.substitutes.length }) + '</summary>' +
      r.substitutes.map(x => '<p>' + x.name + '<small>' + t('Wanted {wanted} · got {got}', { wanted: tn(x.wanted), got: tn(x.got) }) + '</small></p>').join('') + '</details>' : '') +
    (r.restockOrders ? '<p>' + t(r.restockOrders === 1 ? 'Auto-restock: {n} order · {coins} coins, included in purchases' :
      'Auto-restock: {n} orders · {coins} coins, included in purchases', { n: r.restockOrders, coins: r.restockSpent }) + '</p>' : '') +
    (count ? '<details><summary>' + t('Guest reviews') + '</summary>' + r.receipts.map(b => '<p>' + b.name + ' ' + '★'.repeat(b.stars) + '<small>' + review(b.comment) + '</small></p>').join('') + '</details>' : '') +
    '<div class="summary">' + t('Cleanliness {n}% · {display} display', { n: r.cleanliness, display: t(r.display ?? 'Everyday') }) + '<small>' + clean + '</small></div>' +
    (tonight
      ? '<p>' + (tonight.shortfall
        ? t('Bedtime pays {due} coins. You are {n} short, so élan takes a loan when you go to bed.', { due: tonight.due, n: tonight.shortfall })
        : t('Bedtime pays {due} coins and leaves {left}. You can stay to clean or decorate.', { due: tonight.due, left: tonight.cash - tonight.due })) + '</p>' +
        '<p>' + t('Walk home and go to bed to start day {n}.', { n: tonight.nextDay }) + '</p>'
      : (r.loan ? '<p role="status">' + t('élan took a loan of {n} coins last night to pay the bills.', { n: r.loan }) + '</p>' : ''))
}
