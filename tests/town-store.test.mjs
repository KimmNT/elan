import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { storePrice } from '../src/content/recipes.ts'
import { outing } from '../src/town/visit.ts'

// 16 December 2026 falls in the Opening Day week, like the other salon tests.
const december = () => Date.UTC(2026, 11, 16)

function store(saved) {
  let raw = saved === undefined ? null : JSON.stringify(saved)
  return { getItem: () => raw, setItem: (_, value) => { raw = value } }
}
function open(st = store({ version: 1, cash: 5000, reputation: 20, owned: [], designs: [] })) {
  const game = new Salon(st, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female'), 'Alex'))
  return game
}
/** A salon whose team can run the shift, in Manager mode. */
function managed() {
  const game = open(store({ version: 1, cash: 6000, reputation: 20, owned: [], designs: [] }))
  for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  return game
}
/** Run the shift in town-sized steps until the staff close, or give up. */
function untilClosed(trip, game) {
  for (let i = 0; i < 20000 && game.state.phase !== 'closed'; i++) trip.tick(0.2)
  assert.equal(game.state.phase, 'closed')
}

test('the Nail supply store charges 15% less, rounded, for bottles, packs, cases, tools and handles', () => {
  assert.equal(storePrice(28), 24)
  assert.equal(storePrice(112), 95)
  assert.equal(storePrice(14), 12)
  assert.equal(storePrice(56), 48)
  const st = store({ version: 1, cash: 1000, reputation: 20, owned: [], designs: [] })
  const game = open(st)
  const cash = () => game.state.cash
  let before = cash()
  assert.ok(game.buySupply('velvet', false, true))
  assert.equal(before - cash(), 24)
  before = cash()
  assert.ok(game.buySupply('velvet', true, true))
  assert.equal(before - cash(), 95)
  assert.equal(game.state.units.velvet, 50 + 250)
  before = cash()
  assert.ok(game.buySupply('magnet', false, true))
  assert.equal(before - cash(), 10)
  before = cash()
  assert.ok(game.buyHandle('bonsai', true))
  assert.equal(before - cash(), 17)
  // The computer keeps its own prices.
  before = cash()
  assert.ok(game.buySupply('star'))
  assert.equal(before - cash(), 14)
  // Bought in town, delivered to the salon: a fresh load of the save holds it all.
  const again = open(st)
  assert.equal(again.state.units.velvet, 300)
  assert.ok(again.state.supplies.includes('magnet'))
  assert.ok(again.state.handles.includes('bonsai'))
  assert.equal(again.state.cash, 1000 - (24 + 95 + 10 + 17 + 14))
})

test('a handle the owner cannot afford at the store price is refused', () => {
  const game = open(store({ version: 1, cash: 16, reputation: 20, owned: [], designs: [] }))
  assert.equal(game.buyHandle('bonsai', true), false)
  assert.equal(game.state.cash, 16)
  const exact = open(store({ version: 1, cash: 17, reputation: 20, owned: [], designs: [] }))
  assert.ok(exact.buyHandle('bonsai', true))
  assert.equal(exact.state.cash, 0)
})

test('before Manager mode the shift waits while the owner is in town', () => {
  const game = open()
  const trip = outing(game)
  const elapsed = game.state.elapsed
  trip.tick(0.2)
  trip.tick(0.2)
  assert.equal(game.state.elapsed, elapsed)
  assert.deepEqual(trip.status(), ['Your salon is paused'])
  assert.equal(trip.home(), './game.html?from=town')
})

test('in Manager mode the staff keep the salon open in town and close it at 17:00', () => {
  const game = managed()
  const trip = outing(game)
  const elapsed = game.state.elapsed
  trip.tick(0.2)
  assert.ok(game.state.elapsed > elapsed)
  assert.equal(trip.status()[0], 'Staff are running élan · {time}')
  assert.match(trip.status()[1].time, /^(09|1[0-6]):[0-5]\d$/)
  assert.equal(trip.home(), './game.html?from=town')
  untilClosed(trip, game)
  // The report came due while the owner was out, so élan's door opens it.
  assert.deepEqual(trip.status(), ['élan has closed · Your day report is waiting'])
  assert.equal(trip.home(), './game.html?from=town&report')
})

test('a report already seen before walking out does not open again', () => {
  const game = managed()
  untilClosed(outing(game), game)
  const trip = outing(game)
  assert.deepEqual(trip.status(), ['élan is closed for the night'])
  assert.equal(trip.home(), './game.html?from=town')
})
