import type { State } from '../game/api.ts'
import { balance } from '../content/salon.ts'
import { daySummary } from '../game/report.ts'
import { review, t, tn } from '../i18n/index.ts'
import { blendSummary, blendText, mixBlendSummary, mixFeedbackText, mixSummary, packagingSummary } from '../perfume/blend-i18n.ts'
import { packagingFor, requestFor } from '../content/perfume.ts'
import type { PerfumeBill } from '../game/perfume.ts'
import './report.css'

const coins = (n: number) => t('{n} coins', { n })
const line = (label: string, amount: number, signed = false) =>
  '<div class="money-row"><span>' + t(label) + '</span><b>' +
  (amount < 0 ? '−' : signed && amount > 0 ? '+' : '') + coins(Math.abs(amount)) + '</b></div>'

/** Both the salon and town quote the live wallet. Only going to bed settles the bills. */
export function reportBody(s: State) {
  const { due, earned, spent, spa, perfume, opening, closed, automaticLoan, afterBills } = daySummary(s)
  const multipleStores = !!(spa || perfume)
  const { borrowed, repaid, debt } = s.studio
  const receipts = [...s.receipts, ...(spa?.receipts ?? []), ...(perfume?.receipts ?? [])]
  return '<div class="day-money">' +
    line('Starting balance', opening) + line('Earned today', earned, true) + line('Spent today', -spent) +
    (borrowed ? line('Borrowed today', borrowed, true) : '') + (repaid ? line('Loan repayment', -repaid) : '') +
    line(closed ? 'Bills due' : 'Estimated bills', -due.total) +
    (automaticLoan ? line('Automatic loan at bedtime', automaticLoan, true) : '') +
    '<div class="wake-balance">' + (afterBills < 0 ? line('Shortfall so far', -afterBills) :
      line(closed ? 'Wake up with' : 'After estimated bills', afterBills)) + '</div>' +
    '<small>' + t('Bills are paid automatically when you go to bed.') + '</small>' +
    (multipleStores ? '<h2>' + t('All stores · service') + '</h2>' +
      serviceSummary(receipts, s.missed + (spa?.missed ?? 0) + (perfume?.missed ?? 0)) : '') +
    (debt ? line('Loan balance', debt) : '') +
    '<h2>' + t('Stores') + '</h2>' +
    '<details class="store-bill"><summary><span>' + t('élan · Nail salon') + '</span><b>' + t('Bills') + ' · ' + coins(due.nailsTotal) + '</b></summary>' +
    (multipleStores ? line('Earned today', earned - (spa?.earned ?? 0) - (perfume?.earned ?? 0), true) + line('Salon & shared spending', -s.spent) : '') +
    line('Rent', due.rent) + line('Water bill', due.water) + line('Electricity', due.electricity) +
    line('Employee wages', due.wages) + line('Interest', due.interest) + dayDetails(s) + '</details>' +
    storeBill('Massage & Spa', spa) + storeBill('Perfume Shop', perfume) + '</div>'
}

function serviceSummary(receipts: { stars: number }[], missed: number) {
  const average = receipts.length ? (receipts.reduce((n, b) => n + b.stars, 0) / receipts.length).toFixed(1) + ' / 5' : t('No reviews')
  return '<p>' + t('Served') + ' ' + receipts.length + ' · ' + t('{n} missed', { n: missed }) +
    ' · ' + t('Avg. review') + ' ' + average + '</p>'
}

function storeBill(title: string, shop: ReturnType<typeof daySummary>['spa' | 'perfume']) {
  if (!shop) return ''
  return '<details class="store-bill"><summary><span>' + t(title) + '</span><b>' + t('Bills') + ' · ' + coins(shop.billsDue) + '</b></summary>' +
    line('Earned today', shop.earned, true) + line('Spent today', -shop.spent) +
    line('Rent', shop.rent) + line('Employee wages', shop.wages) +
    serviceSummary(shop.receipts, shop.missed) +
    '<p>' + t('{n} served by staff', { n: shop.receipts.filter(b => b.staff).length }) + '</p>' +
    '<p>' + t('Level {level} · {reputation} reputation', { level: shop.level, reputation: shop.reputation }) + '</p>' +
    (shop.restockOrders ? '<p>' + t(shop.restockOrders === 1 ? 'Auto-restock: {n} order · {coins} coins, included in purchases' :
      'Auto-restock: {n} orders · {coins} coins, included in purchases', { n: shop.restockOrders, coins: shop.restockSpent }) + '</p>' : '') +
    shop.receipts.map(b => '<p>' + b.name + ' · ' + coins(b.total) + ' · ' + '★'.repeat(b.stars) +
      ('mix' in b || 'blend' in b ? perfumeReceiptDetails(b) : '') + '</p>').join('') +
    '</details>'
}

function perfumeReceiptDetails(bill: PerfumeBill) {
  let detail: string
  if ('mix' in bill) {
    const legacy = 'bottle' in bill.mix ? requestFor(bill.guestId) : undefined
    const packaging = legacy
      ? blendText('bottle') + ' · ' + blendText(legacy.bottle) + ', ' + blendText('ribbon') + ' · ' + blendText(legacy.ribbon)
      : packagingSummary(packagingFor(bill.guestId))
    detail = '<small>' + blendText('request') + ' · ' + mixSummary(bill.mix.recipe) + ' · ' + packaging + '</small>' +
      '<small>' + blendText('savedPours') + ' · ' + mixBlendSummary(bill.mix) + '</small>'
  } else detail = '<small>' + blendSummary(bill.blend) + '</small>'
  const feedback = bill.feedback ? '<small>' + mixFeedbackText(bill.feedback) + '</small>' : ''
  const tip = bill.tip ? '<small>' + t('Tip') + ' · ' + coins(bill.tip) + '</small>' : ''
  return detail + feedback + tip
}

function dayDetails(r: State) {
  const sum = (key: 'tip' | 'seasonal' | 'bonus') => r.receipts.reduce((n, b) => n + b[key], 0)
  const next = balance.thresholds[r.level]
  const staff = r.receipts.filter(b => b.staff).length
  const count = r.receipts.length
  const clean = t(r.cleanliness < 80 ? 'Bring cleanliness back to 80% to remove the booking penalty.' : 'No cleanliness penalty.')
  return serviceSummary(r.receipts, r.missed) +
    '<p>' + (r.declined ? t('{n} declined', { n: r.declined }) + ' · ' : '') + t('{n} served by staff', { n: staff }) + '</p>' +
    '<small>' + t('{tips} tips · {seasonal} seasonal and trending · {bonus} room bonus', { tips: sum('tip'), seasonal: sum('seasonal'), bonus: sum('bonus') }) + '</small>' +
    '<p>' + t('Level {level} · {reputation} reputation', { level: r.level, reputation: r.reputation + (next ? ' / ' + next : '') }) + '</p>' +
    (r.substitutes.length ? '<details><summary>' + t('{n} swapped for lack of stock', { n: r.substitutes.length }) + '</summary>' +
      r.substitutes.map(x => '<p>' + x.name + '<small>' + t('Wanted {wanted} · got {got}', { wanted: tn(x.wanted), got: tn(x.got) }) + '</small></p>').join('') + '</details>' : '') +
    (r.restock.orders ? '<p>' + t(r.restock.orders === 1 ? 'Auto-restock: {n} order · {coins} coins, included in purchases' :
      'Auto-restock: {n} orders · {coins} coins, included in purchases', { n: r.restock.orders, coins: r.restock.spent }) + '</p>' : '') +
    (count ? '<details><summary>' + t('Guest reviews') + '</summary>' + r.receipts.map(b => '<p>' + b.name + ' ' + '★'.repeat(b.stars) + '<small>' + review(b.comment) + '</small></p>').join('') + '</details>' : '') +
    '<p>' + t('Cleanliness {n}% · {display} display', { n: r.cleanliness, display: t(r.display ?? 'Everyday') }) + '<small>' + clean + '</small></p>'
}
