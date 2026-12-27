import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { deliveryPrice } from '../src/content/recipes.ts'

// 16 December 2026 falls in the Opening Day week, which fixes the day-2 requests used here.
const december = () => Date.UTC(2026, 11, 16)

function store(saved) {
  let raw = saved === undefined ? null : JSON.stringify(saved)
  return { getItem: () => raw, setItem: (_, value) => { raw = value } }
}
const funded = (cash = 5000, reputation = 20) => store({ version: 1, cash, reputation, owned: [], designs: [] })

function open(st) {
  const game = new Salon(st, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female'), 'Alex'))
  return game
}
/** A salon whose team can run the shift, in Manager mode, holding the given supplies. */
function managed(buy = [], cash = 5000) {
  const game = open(funded(cash + 1000))
  for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  for (const id of buy) assert.ok(game.buySupply(id))
  return game
}
/** Reload a copy of the salon with its counts and cash changed, as if earlier sets had used them up. */
function stocked(game, units, cash = game.state.cash) {
  const st = store({ version: 11, state: { ...structuredClone(game.state), units: { ...game.state.units, ...units }, cash } })
  return { st, game: open(st) }
}

test('delivery adds 20% to a bottle, a pack or a case, rounded to whole coins', () => {
  assert.equal(deliveryPrice('velvet', 'single'), 34)
  assert.equal(deliveryPrice('ink', 'single'), 19)
  assert.equal(deliveryPrice('star', 'single'), 17)
  assert.equal(deliveryPrice('velvet', 'case'), 134)
  assert.equal(deliveryPrice('star', 'case'), 67)
})

test('Manager mode stays on for good, and Restock opens only after it', () => {
  const game = open(funded())
  assert.ok(game.buySupply('star'))
  assert.equal(game.setRestock({ on: true }), false)
  assert.equal(game.setRestockRule('star', { under: 3 }), false)
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  assert.equal(game.setManager(false), false)
  assert.ok(game.setManager(true))
  assert.equal(game.setManager(false), false)
  assert.equal(game.setManager(true), false)
  assert.equal(game.state.team.manager, true)
  assert.equal(game.state.restock.on, false) // off until the player turns it on
  assert.ok(game.setRestock({ on: true }))
  assert.ok(game.setRestock({ limit: 250 }))
  for (const bad of [{ limit: 151 }, { limit: -50 }, { on: 'yes' }, null]) assert.equal(game.setRestock(bad), false)
  assert.equal(game.state.restock.limit, 250)
  // Rules exist for bought polish and art only: never for an unbought item, a tool or a starter shade.
  assert.equal(game.setRestockRule('velvet', { under: 3 }), false)
  assert.ok(game.buySupply('sponge'))
  assert.equal(game.setRestockRule('sponge', { under: 3 }), false)
  assert.equal(game.setRestockRule('rose', { under: 3 }), false)
  for (const bad of [{ under: 0 }, { under: 6 }, { under: 2.5 }, { amount: 'crate' }, { on: 1 }]) {
    assert.equal(game.setRestockRule('star', bad), false, JSON.stringify(bad))
  }
  assert.ok(game.setRestockRule('star', { under: 3, amount: 'case' }))
  assert.deepEqual(game.state.restock.rules.star, { on: true, under: 3, amount: 'case' })
  // A missing value keeps the old one, so the rule always reaches the save whole and the salon still loads.
  assert.ok(game.setRestockRule('star', { under: undefined, on: false }))
  assert.deepEqual(game.state.restock.rules.star, { on: false, under: 3, amount: 'case' })
  assert.equal(game.setRestockRule('bogus', { on: true }), false) // unknown id: refused, not thrown
  assert.equal(new Salon(store({ version: 11, state: structuredClone(game.state) }), december).state.restock.rules.star.under, 3)
})

test('turning Auto-restock on reorders what is under its rule, charges delivery and counts it in purchases', () => {
  const start = managed(['star', 'velvet', 'ink'])
  // Star charms at 5 units (1 set) is under the default 2 sets; Magnetic jade at 10 (2 sets) is not.
  const { st, game } = stocked(start, { star: 5, velvet: 10, ink: 4 })
  assert.ok(game.setRestockRule('ink', { on: false }))
  assert.equal(game.state.units.star, 5) // nothing happens while the master switch is off
  const cash = game.state.cash, spent = game.state.spent
  assert.ok(game.setRestock({ on: true }))
  assert.deepEqual(game.state.units, { star: 30, velvet: 10, ink: 4 })
  assert.equal(game.state.cash, cash - 17)
  assert.equal(game.state.spent, spent + 17)
  assert.deepEqual([game.state.restock.orders, game.state.restock.spent], [1, 17])
  // The order and the rules survive a reload, and the switch does not reorder twice.
  const again = open(st)
  assert.deepEqual(again.state.units, { star: 30, velvet: 10, ink: 4 })
  assert.deepEqual(again.state.restock.rules, { ink: { on: false, under: 2, amount: 'single' } })
  assert.ok(again.setRestock({ on: true }))
  assert.equal(again.state.restock.orders, 1)
  assert.equal(JSON.parse(st.getItem()).version, 17)
})

test('a case rule and a higher threshold order more, and the daily limit and empty wallet stop orders', () => {
  const start = managed(['star', 'velvet', 'ink'])
  const { game } = stocked(start, { star: 20, velvet: 0, ink: 0 })
  assert.ok(game.setRestockRule('star', { under: 5, amount: 'case' })) // 20 units is 4 sets, under 5
  assert.ok(game.setRestock({ limit: 100 }))
  assert.ok(game.setRestock({ on: true }))
  // Supplies are checked in buying order: star case 67, then velvet 34 would pass 100, then ink 19 fits.
  assert.deepEqual(game.state.units, { star: 145, velvet: 0, ink: 50 })
  assert.deepEqual([game.state.restock.orders, game.state.restock.spent], [2, 86])
  assert.ok(game.setRestock({ limit: 150 }))
  assert.equal(game.state.units.velvet, 50)
  assert.deepEqual([game.state.restock.orders, game.state.restock.spent], [3, 120])

  const poor = stocked(managed(['velvet']), { velvet: 0 }, 33).game
  assert.ok(poor.setRestock({ on: true }))
  assert.deepEqual([poor.state.units.velvet, poor.state.cash, poor.state.restock.orders], [0, 33, 0])
})

test('a technician set that leaves too little reorders before the next set, and the day resets the count', () => {
  const start = managed()
  assert.ok(start.closeEarly())
  assert.ok(start.nextDay())
  // Mia arrives asking for Aura. Stock its kit after she arrives, before a technician takes her order.
  for (let i = 0; i < 300 && !start.state.guests.some(g => g.name === 'Mia'); i++) start.tick(1)
  assert.equal(start.state.guests.find(g => g.name === 'Mia').offers[0].design.id, 'recipe-aura')
  assert.ok(start.buySupply('mist'))
  assert.ok(start.buySupply('sponge'))
  // Lilac mist at 10 units is exactly 2 sets, so turning Auto-restock on orders nothing yet.
  const { game } = stocked(start, { mist: 10 })
  assert.ok(game.setRestock({ on: true }))
  assert.equal(game.state.restock.orders, 0)
  for (let i = 0; i < 300 && !game.state.guests.some(g => g.name === 'Mia' && g.staff); i++) game.tick(1)
  const mia = game.state.guests.find(g => g.name === 'Mia')
  assert.equal(mia.order.design.id, 'recipe-aura') // stocked, so no swap
  assert.deepEqual(game.state.substitutes, [])
  // Her set took 5 (10 → 5), which is under 2 sets, so a bottle arrived at once: 55 left, 14 coins with delivery.
  assert.equal(game.state.units.mist, 55)
  assert.deepEqual([game.state.restock.orders, game.state.restock.spent], [1, 14])
  for (let i = 0; i < 600 && game.state.phase !== 'closed'; i++) game.tick(1)
  for (const id of [...game.state.till]) game.checkout(id)
  assert.ok(game.nextDay())
  assert.deepEqual([game.state.restock.orders, game.state.restock.spent], [0, 0])
  assert.equal(game.state.restock.on, true)
})

test('a version 10 salon arrives with Auto-restock off and default rules, and a damaged rule is rejected', () => {
  const game = managed(['star'])
  const { restock, ...old } = structuredClone(game.state)
  const loaded = open(store({ version: 10, state: old })).state
  assert.deepEqual(loaded.restock, { on: false, limit: 150, rules: {}, spent: 0, orders: 0 })
  assert.equal(loaded.team.manager, true)
  for (const rules of [{ velvet: { on: true, under: 2, amount: 'single' } }, { star: { on: true, under: 9, amount: 'single' } },
    { star: { on: true, under: 2, amount: 'crate' } }]) {
    const bad = open(store({ version: 11, state: { ...structuredClone(game.state), restock: { ...restock, rules } } })).state
    assert.equal(bad.cash, 30, JSON.stringify(rules)) // a fresh salon
  }
})
