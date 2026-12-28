import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { sharedStore } from '../src/storage/progress.ts'
import { daySummary } from '../src/game/report.ts'

function disk() {
  let raw = JSON.stringify({ version: 1, cash: 1500, reputation: 20, owned: [], designs: [] })
  const save = {
    fail: false,
    getItem: () => raw,
    setItem: (_, next) => { if (save.fail) throw new Error('quota'); raw = next }
  }
  return save
}

function load(save) {
  return new Salon(sharedStore(save), () => Date.UTC(2026, 11, 28))
}

function prepare(save) {
  const game = load(save)
  assert.ok(game.setLook(defaultLook('female')))
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  for (const lesson of ['area', 'pressure', 'strokes']) assert.equal(game.studySpa(lesson, 70), 'passed')
  assert.equal(game.buySpaPermit(), 'issued')
  return game
}

test('a lease requires the salon Manager and saves the first shop and 250 coins once', () => {
  const save = disk()
  const game = prepare(save)
  const cash = game.state.cash
  assert.equal(game.openSpa(), false)
  assert.equal(game.state.cash, cash)
  assert.ok(game.setManager(true))
  const stale = load(save)
  const previous = save.getItem()
  save.fail = true
  assert.equal(game.openSpa(), false)
  assert.equal(game.state.cash, cash)
  assert.equal(game.state.spa, null)
  assert.equal(save.getItem(), previous)
  save.fail = false
  assert.equal(game.openSpa(), true)
  assert.equal(game.state.cash, cash - 250)
  assert.equal(game.openSpa(), false)
  assert.equal(stale.openSpa(), false)
  assert.equal(stale.state.cash, cash)
  const loaded = load(save)
  assert.equal(loaded.openSpa(), false)
  assert.equal(loaded.state.cash, cash - 250)
  assert.deepEqual(loaded.state.spa, game.state.spa)
  const stored = JSON.parse(save.getItem())
  assert.equal(stored.version, 19)
  assert.deepEqual(stored.state.stores.map(({ id, lot }) => [id, lot]), [['nails', 'salon'], ['spa', 'shop']])
})

test('an untrained salon, a missing permit, and a short wallet each refuse the lease', () => {
  const save = disk()
  const game = load(save)
  assert.ok(game.setLook(defaultLook('female')))
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  let raw = save.getItem()
  assert.equal(game.openSpa(), false)
  assert.equal(save.getItem(), raw)
  for (const lesson of ['area', 'pressure', 'strokes']) assert.equal(game.studySpa(lesson, 70), 'passed')
  raw = save.getItem()
  assert.equal(game.openSpa(), false)
  assert.equal(save.getItem(), raw)
  assert.equal(game.buySpaPermit(), 'issued')
  const poor = JSON.parse(save.getItem())
  poor.state.cash = 249
  save.setItem('elan.salon', JSON.stringify(poor))
  const reopened = load(save)
  assert.equal(reopened.openSpa(), false)
  assert.equal(reopened.state.cash, 249)
  assert.equal(reopened.state.spa, null)
})

function leased(save = disk()) {
  const game = prepare(save)
  assert.ok(game.setManager(true))
  assert.ok(game.openSpa())
  return game
}

test('a spa visit resumes through treatment and checkout while nails keep serving', () => {
  const save = disk()
  const game = leased(save)
  assert.equal(game.hireSpa('technician'), false)
  assert.ok(game.beginSpa())
  assert.equal(game.beginSpa(), false)
  assert.equal(game.state.spa.stock, 5)
  game.tick(10)
  assert.ok(Math.abs(game.state.hunger - 98.2142857143) < 1e-9)
  assert.ok(game.state.guests.some(guest => guest.staff))
  const treating = load(save)
  assert.equal(treating.state.spa.guest.stage, 'treatment')
  assert.equal(treating.finishSpa(NaN), false)
  assert.ok(treating.finishSpa(90))
  const checkout = load(save)
  const cash = checkout.state.cash
  save.fail = true
  assert.equal(checkout.collectSpa(), false)
  assert.equal(checkout.state.cash, cash)
  assert.equal(checkout.state.spa.guest.stage, 'checkout')
  save.fail = false
  assert.ok(checkout.collectSpa())
  assert.equal(checkout.collectSpa(), false)
  assert.equal(checkout.state.cash, cash + 30)
  const loaded = load(save)
  const spa = loaded.state.spa
  assert.equal(spa.reputation, 2)
  assert.equal(spa.level, 1)
  assert.equal(spa.history[spa.receipts[0].name].length, 1)
  assert.equal(loaded.collectSpa(), false)
})

test('the spa unlocks its own Manager, earns away from home and settles both bills once', () => {
  const save = disk()
  const game = leased(save)
  for (let visit = 0; visit < 4; visit++) {
    if (visit) game.tick(15)
    assert.ok(game.beginSpa())
    assert.ok(game.finishSpa(90))
    assert.ok(game.collectSpa())
  }
  assert.equal(game.state.spa.level, 4)
  assert.equal(game.manageSpa(), false)
  for (const role of ['technician', 'greeter', 'cashier']) assert.ok(game.hireSpa(role))
  assert.ok(game.manageSpa())
  assert.equal(game.manageSpa(), false)
  const away = load(save)
  away.tick(90)
  assert.equal(away.state.receipts.length, 4)
  assert.equal(away.state.spa.receipts.length, 8)
  assert.equal(away.state.spa.receipts.filter(bill => bill.staff).length, 4)
  assert.equal(away.state.spa.restockOrders, 1)
  assert.equal(away.state.studio.borrowed, 0)
  const summary = daySummary(away.state)
  assert.equal(summary.spa.earned, 240)
  assert.equal(summary.spa.rent, 30)
  assert.equal(summary.spa.wages, 28)
  assert.equal(summary.spa.billsDue, 58)
  assert.equal(summary.earned, 240 + away.state.receipts.reduce((total, bill) => total + bill.total, 0))
  const cash = away.state.cash
  const ready = load(save)
  save.fail = true
  assert.equal(ready.sleep(), 'unsaved')
  assert.equal(ready.state.day, 1)
  assert.equal(ready.state.cash, cash)
  save.fail = false
  assert.equal(ready.sleep(), 'slept')
  assert.equal(ready.sleep(), 'refused')
  const morning = load(save)
  assert.equal(morning.state.cash, cash - summary.due.total)
  assert.equal(morning.state.report.spa.billsPaid, 58)
  assert.equal(morning.state.spa.receipts.length, 0)
  assert.equal(morning.state.spa.restockOrders, 0)
  morning.tick(65)
  assert.equal(morning.state.day, 2)
  assert.ok(morning.state.receipts.length)
  assert.ok(morning.state.spa.receipts.length)
})

test('closing nails early leaves spa arrivals on the town clock and midnight clears an unfinished treatment', () => {
  const save = disk()
  const game = leased(save)
  game.tick(0.13)
  assert.ok(game.closeEarly())
  assert.equal(game.canSleep(), 'open')
  game.tick(18)
  assert.equal(game.state.spa.missed, 1)
  assert.ok(game.beginSpa())
  const before = game.state.cash
  game.tick(1000)
  assert.equal(game.bedtimeDue, true)
  assert.equal(game.finishSpa(90), false)
  assert.equal(game.state.cash, before)
  const midnight = load(save)
  assert.equal(midnight.state.spa.guest.stage, 'treatment')
  assert.equal(midnight.sleep(), 'slept')
  assert.equal(midnight.state.report.spa.missed, 8)
  assert.equal(midnight.state.report.spa.billsPaid, 30)
  assert.equal(midnight.state.spa.guest, null)
  assert.equal(midnight.state.spa.stock, 5)
})

test('bedtime borrows for the shared shortfall once, and rejects a stale settlement', () => {
  const save = disk()
  const game = leased(save)
  assert.ok(game.closeEarly())
  game.tick(1000)
  const raw = JSON.parse(save.getItem())
  raw.state.cash = 0
  save.setItem('elan.salon', JSON.stringify(raw))
  const first = load(save)
  const stale = load(save)
  const estimated = daySummary(first.state)
  assert.equal(estimated.due.total, 92)
  assert.equal(estimated.automaticLoan, 500)
  assert.equal(first.sleep(), 'slept')
  const bytes = save.getItem()
  assert.equal(stale.sleep(), 'unsaved')
  assert.equal(stale.state.day, 1)
  assert.equal(stale.state.studio.debt, 0)
  assert.equal(save.getItem(), bytes)
  const morning = load(save)
  assert.equal(morning.state.cash, 408)
  assert.equal(morning.state.studio.debt, 500)
  assert.equal(morning.state.report.billsPaid, 92)
  assert.equal(morning.state.report.spa.billsPaid, 30)
})

test('spa uniform choices stay separate, and a damaged spa record cannot overwrite the save', () => {
  const save = disk()
  const game = leased(save)
  assert.equal(game.buyUniform(), 'bought')
  assert.equal(game.setUniform('spa', { uniform: 'purple', apron: 'butter' }), 'set')
  const loaded = load(save)
  assert.deepEqual(loaded.uniformFor('spa'), { uniform: 'purple', apron: 'butter' })
  assert.deepEqual(loaded.uniformFor('nails'), { uniform: 'royal', apron: 'butter' })
  const invalid = JSON.parse(save.getItem())
  invalid.state.stores[1].lot = 'rentNorth'
  const bytes = JSON.stringify(invalid)
  save.setItem('elan.salon', bytes)
  const refused = load(save)
  assert.equal(refused.save(), false)
  assert.equal(save.getItem(), bytes)
})
