import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { canPaint, casePrice, fill, hasRecipe, runningLow, stock } from '../src/content/recipes.ts'

// 16 December 2026 falls in the Opening Day week, which fixes the day-2 requests used here.
const december = () => Date.UTC(2026, 11, 16)

function store(saved) {
  let raw = saved === undefined ? null : JSON.stringify(saved)
  return { getItem: () => raw, setItem: (_, value) => { raw = value } }
}
const funded = (cash = 500, reputation = 0) => store({ version: 1, cash, reputation, owned: [], designs: [] })

function open(st) {
  const game = new Salon(st, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female'), 'Alex'))
  return game
}
function arrival(game, id) {
  for (let i = 0; i < 400 && !game.state.guests.some(g => g.id === id); i++) game.tick(1)
  const guest = game.state.guests.find(g => g.id === id)
  assert.ok(guest, 'guest ' + id + ' arrives')
  return guest
}

test('bottles hold 50, packs hold 25, and a case of 5 costs the price of 4', () => {
  assert.equal(fill('mist'), 50)
  assert.equal(fill('star'), 25)
  assert.equal(stock('velvet').price, 28)
  assert.equal(casePrice('velvet'), 112)
})

test('a confirmed set uses 5 units once, kept across a reload, and too few units block the set', () => {
  const st = funded()
  const game = open(st)
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  assert.ok(game.greet(11))
  assert.ok(game.decline(11))
  const mia = arrival(game, 12)
  assert.ok(game.greet(12))
  assert.equal(mia.offers[0].design.id, 'recipe-aura')
  assert.equal(game.start(12), false)
  assert.ok(game.buySupply('mist'))
  assert.ok(game.buySupply('sponge'))
  assert.ok(game.start(12))
  assert.deepEqual(game.state.units, { mist: 45 })
  const again = open(st)
  assert.deepEqual(again.state.units, { mist: 45 })
  assert.ok(again.finish(12, 100))
  assert.ok(again.checkout(12))
  assert.deepEqual(again.state.units, { mist: 45 })
  const design = mia.offers[0].design
  again.state.units.mist = 5
  assert.equal(runningLow('mist', again.state), true)
  assert.equal(canPaint(design, again.state), true)
  again.state.units.mist = 4
  assert.equal(canPaint(design, again.state), false)
})

test('a version 9 salon arrives with one full bottle or pack of each polish and art it owned, and saves as version 10', () => {
  const prior = open(funded())
  assert.ok(prior.buySupply('velvet'))
  assert.ok(prior.buySupply('magnet'))
  assert.ok(prior.buySupply('star'))
  const { units, substitutes, ...old } = structuredClone(prior.state)
  const st = store({ version: 9, state: old })
  const game = open(st)
  assert.deepEqual(game.state.units, { velvet: 50, star: 25 })
  assert.deepEqual(game.state.substitutes, [])
  assert.equal(game.state.cash, old.cash)
  assert.ok(game.save())
  assert.equal(JSON.parse(st.getItem()).version, 17)
})

test('a specialty with paid art uses 5 of the pack as well as 5 of the bottle, once across a reload', () => {
  const st = funded()
  const game = open(st)
  assert.ok(game.buySupply('mist'))
  assert.ok(game.buySupply('star'))
  assert.ok(game.buySupply('pick'))
  assert.ok(game.greet(1))
  assert.ok(game.chooseStyle(1, 'y2k'))
  assert.ok(game.start(1))
  assert.deepEqual(game.state.units, { mist: 45, star: 20 })
  const again = open(st)
  assert.deepEqual(again.state.units, { mist: 45, star: 20 })
  assert.equal(again.state.guests[0].order.design.id, 'recipe-y2k')
})

test('the last 5 units serve one set only, and two sets or fewer read as running low', () => {
  const game = open(funded())
  assert.ok(game.buySupply('mist'))
  assert.ok(game.buySupply('sponge'))
  assert.equal(runningLow('mist', { supplies: ['mist'], units: { mist: 11 } }), false)
  assert.equal(runningLow('mist', { supplies: ['mist'], units: { mist: 10 } }), true)
  game.state.units.mist = 5
  assert.ok(game.greet(1))
  assert.ok(game.chooseStyle(1, 'aura'))
  assert.ok(game.start(1))
  assert.deepEqual(game.state.units, { mist: 0 })
  // Time stops while the owner paints, so check the next claim directly: no desk can start Aura now.
  assert.equal(hasRecipe('aura', game.state), false)
  assert.equal(canPaint(game.state.guests[0].order.design, game.state), false)
})

test('a version 10 save that lost its counts keeps its coins and reads as out of stock', () => {
  const game = open(funded())
  assert.ok(game.buySupply('velvet'))
  const { units, substitutes, ...rest } = structuredClone(game.state)
  for (const state of [rest, { ...rest, units: null, substitutes: null }]) {
    const loaded = open(store({ version: 10, state })).state
    assert.deepEqual(loaded.units, {})
    assert.deepEqual(loaded.supplies, ['velvet'])
    assert.equal(loaded.cash, 472)
  }
})

test('a save holding units of a supply it never bought, or a negative count, is rejected', () => {
  const game = open(funded())
  assert.ok(game.buySupply('velvet'))
  for (const units of [{ velvet: 50, mist: 50 }, { velvet: -5 }, { velvet: 2.5 }, { magnet: 1 }]) {
    const loaded = open(store({ version: 10, state: { ...structuredClone(game.state), units } })).state
    assert.deepEqual(loaded.units, {}, JSON.stringify(units))
    assert.equal(loaded.cash, 30) // a fresh salon
  }
  const kept = open(store({ version: 10, state: structuredClone(game.state) })).state
  assert.deepEqual(kept.units, { velvet: 50 })
  assert.equal(kept.cash, 472)
})

test('a technician swaps an out-of-stock request for a stocked set, bills it as a mismatch, and lists it until the next day', () => {
  const game = open(funded(5000, 20))
  for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  for (let i = 0; i < 300 && !game.state.substitutes.length; i++) game.tick(1)
  assert.deepEqual(game.state.substitutes, [{ name: 'Mia', wanted: 'Aura', got: 'Minimalist' }])
  const mia = game.state.guests.find(g => g.name === 'Mia')
  assert.equal(mia.offers[0].design.id, 'recipe-aura') // her request is kept for the bill
  assert.equal(mia.order.design.id, 'recipe-minimal')
  assert.equal(mia.staff, true)
  for (let i = 0; i < 300 && !game.state.receipts.some(b => b.name === 'Mia'); i++) game.tick(1)
  const bill = game.state.receipts.find(b => b.name === 'Mia')
  // Running out costs the art fee, the trending premium and the tip: 35 instead of 60.
  assert.deepEqual([bill.price, bill.art, bill.seasonal, bill.tip, bill.fit], [35, 0, 0, 0, 0])
  assert.match(bill.comment, /^I asked for lilac mist\./)
  for (let i = 0; i < 600 && game.state.phase !== 'closed'; i++) game.tick(1)
  assert.ok(game.nextDay())
  assert.deepEqual(game.state.substitutes, [])
})
