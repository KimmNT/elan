import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { Salon } from '../src/game/salon.ts'
import { freshShop } from '../src/game/spa.ts'

registerHooks({ load(url, context, next) {
  return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
} })
const { reportBody } = await import('../src/ui/report.ts')
function state() { return structuredClone(new Salon(undefined, () => Date.UTC(2026, 11, 31)).state) }

test('report separates store earnings, spending, bills and service from combined totals', () => {
  const s = state()
  s.receipts = [{ name: 'Lily', total: 40, stars: 5, tip: 2, seasonal: 0, bonus: 0, staff: false, comment: 'Lovely!' }]
  s.missed = 1; s.spent = 10
  s.spa = freshShop('spa', 'shop', 420, 1)
  s.spa.receipts = [{ guestId: 1, name: 'Alice', total: 30, stars: 3, staff: true }]
  s.spa.missed = 2; s.spa.spent = 20
  s.perfume = freshShop('perfume', 'shop2', 420, 1)
  s.perfume.receipts = []; s.perfume.spent = 5
  const html = reportBody(s)
  assert.match(html, /Earned today<\/span><b>\+70 coins/)
  assert.match(html, /Spent today<\/span><b>−35 coins/)
  assert.match(html, /Salon & shared spending<\/span><b>−10 coins/)
  assert.match(html, /All stores · service<\/h2><p>Served 2 · 3 missed · Avg\. review 4\.0 \/ 5/)
  const nails = html.split('élan · Nail salon')[1].split('Massage & Spa')[0]
  assert.match(nails, /Earned today<\/span><b>\+40 coins/)
  assert.match(nails, /Served 1 · 1 missed · Avg\. review 5\.0 \/ 5/)
  assert.match(nails, /Lily/)
  const spa = html.split('Massage & Spa')[1].split('Perfume Shop')[0]
  assert.match(spa, /Earned today<\/span><b>\+30 coins/)
  assert.match(spa, /Spent today<\/span><b>−20 coins/)
  assert.match(spa, /Served 1 · 2 missed · Avg\. review 3\.0 \/ 5/)
  assert.match(spa, /Alice · 30 coins · ★★★/)
  assert.match(html, /Perfume Shop.*?Served 0 · 0 missed · Avg\. review No reviews/)
})

test('single-store report retains nail details and handles no reviews', () => {
  const html = reportBody(state())
  assert.match(html, /Served 0 · 0 missed · Avg\. review No reviews/)
  assert.match(html, /élan · Nail salon/)
  assert.doesNotMatch(html, /Massage & Spa|Perfume Shop|All stores · service/)
  assert.match(html, /Cleanliness/)
})
