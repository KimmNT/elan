import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { hungerRate, thirstRate, walkFactor, unhappy, withNeeds } from '../src/content/food.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  return { getItem: () => raw, setItem: (_, next) => { raw = next } }
}
function open(store = storage()) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≈ ${expected}`)

test('a new salon starts full with an empty bag', () => {
  const { state } = open()
  assert.equal(state.hunger, 100)
  assert.equal(state.thirst, 100)
  assert.deepEqual(state.bag, [])
})

test('hunger and thirst fall with the shift clock, and at half rate after closing', () => {
  const game = open()
  const s = game.state
  // Day one's clock waits for Lily's welcome.
  assert.ok(game.greet(s.guests[0].id))
  const before = s.elapsed
  game.tick(20)
  const run = s.elapsed - before
  assert.ok(run > 0, 'the clock ran')
  near(s.hunger, 100 - hungerRate * run)
  near(s.thirst, 100 - thirstRate * run)
  assert.ok(game.closeEarly())
  const { hunger, thirst } = s
  game.tick(30)
  assert.notEqual(s.phase, 'open')
  near(s.hunger, hunger - hungerRate / 2 * 30)
  near(s.thirst, thirst - thirstRate / 2 * 30)
})

test('buying an iced tea from 30 cash leaves 27 cash, 3 spent and one tea after a reload', () => {
  const store = storage()
  const game = open(store)
  assert.equal(game.state.cash, 30)
  assert.equal(game.state.spent, 0)
  assert.ok(game.buyFood('tea'))
  const again = open(store)
  assert.equal(again.state.cash, 27)
  assert.equal(again.state.spent, 3)
  assert.deepEqual(again.state.bag, ['tea'])
})

test('buying an energy drink saves one can but recovering stamina requires drinking it from the bag', () => {
  const store = storage()
  const game = open(store)
  game.walk(1000)
  game.state.hunger = 55
  game.state.thirst = 70
  assert.equal(game.state.stamina, 20)
  assert.equal(walkFactor(game.state), 0.8)
  assert.ok(unhappy(game.state))
  assert.ok(game.buyFood('energy'))
  const bought = open(store)
  assert.equal(bought.state.cash, 22)
  assert.equal(bought.state.spent, 8)
  assert.equal(bought.state.stamina, 20)
  assert.equal(bought.state.thirst, 70)
  assert.equal(bought.state.hunger, 55)
  assert.deepEqual(bought.state.bag, ['energy'])
  assert.ok(bought.useItem(0))
  const consumed = open(store)
  assert.equal(consumed.state.stamina, 60)
  assert.equal(consumed.state.thirst, 80)
  assert.equal(consumed.state.hunger, 55)
  assert.equal(consumed.state.cash, 22)
  assert.equal(consumed.state.spent, 8)
  assert.deepEqual(consumed.state.bag, [])
  assert.equal(consumed.useItem(0), false)
  assert.equal(walkFactor(consumed.state), 1)
  assert.equal(unhappy(consumed.state), false)
})

test('buying refuses an unknown item, too few coins and a full bag', () => {
  const game = open()
  const s = game.state
  assert.equal(game.buyFood('pizza'), false)
  s.cash = 7
  assert.equal(game.buyFood('noodles'), false)
  assert.equal(game.buyFood('energy'), false)
  assert.ok(game.buyFood('rice'))
  assert.equal(s.cash, 0)
  s.cash = 100
  while (s.bag.length < 12) assert.ok(game.buyFood('tea'))
  const cash = s.cash
  assert.equal(game.buyFood('tea'), false)
  assert.equal(game.buyFood('energy'), false)
  assert.equal(s.cash, cash)
  assert.equal(s.bag.length, 12)
})

test('eating raises the stats up to 100 and frees the slot; dropping frees it without eating; both save', () => {
  const store = storage()
  const game = open(store)
  const s = game.state
  s.cash = 50
  assert.ok(game.buyFood('noodles'))
  assert.ok(game.buyFood('coffee'))
  s.hunger = 30
  s.thirst = 95
  s.stamina = 28
  assert.ok(game.useItem(0))
  assert.equal(s.hunger, 90)
  assert.equal(s.thirst, 100)
  assert.equal(s.stamina, 28)
  assert.deepEqual(s.bag, ['coffee'])
  assert.deepEqual(open(store).state.bag, ['coffee'])
  assert.equal(open(store).state.hunger, 90)
  assert.equal(game.useItem(5), false)
  assert.equal(game.useItem(-1), false)
  assert.equal(game.dropItem(1), false)
  assert.ok(game.dropItem(0))
  assert.deepEqual(open(store).state.bag, [])
  assert.equal(open(store).state.thirst, 100)
  assert.equal(open(store).state.stamina, 28)
})

test('an energy drink caps stamina at the higher Strength level and thirst at 100', () => {
  const store = storage()
  const game = open(store)
  game.state.strength = 5
  game.state.strengthProgress = 0.5
  game.state.stamina = 165
  game.state.thirst = 96
  assert.ok(game.buyFood('energy'))
  assert.ok(game.buyFood('coffee'))
  assert.ok(game.useItem(0))
  assert.equal(game.state.stamina, 180)
  assert.equal(game.state.thirst, 100)
  game.walk(125)
  assert.ok(game.useItem(0))
  const restored = open(store)
  assert.equal(restored.state.stamina, 170)
  assert.equal(restored.state.strength, 5)
  assert.equal(restored.state.strengthProgress, 0.5)
  assert.deepEqual(restored.state.bag, [])
})

test('each low stat slows the owner to 0.8, both to 0.64, and makes them unhappy', () => {
  assert.equal(walkFactor({ hunger: 25, thirst: 25 }), 1)
  assert.equal(unhappy({ hunger: 25, thirst: 25 }), false)
  assert.equal(walkFactor({ hunger: 24.9, thirst: 80 }), 0.8)
  assert.equal(walkFactor({ hunger: 80, thirst: 0 }), 0.8)
  near(walkFactor({ hunger: 10, thirst: 10 }), 0.64)
  assert.equal(unhappy({ hunger: 80, thirst: 10 }), true)
})

test('an older or damaged save loads with usable needs and keeps everything else', () => {
  const game = open()
  game.tick(20)
  const { hunger, thirst, bag, ...v11 } = structuredClone(game.state)
  const migrated = open(storage({ version: 11, state: v11 }))
  assert.equal(migrated.state.hunger, 100)
  assert.equal(migrated.state.thirst, 100)
  assert.deepEqual(migrated.state.bag, [])
  assert.equal(migrated.state.cash, v11.cash)
  assert.deepEqual(migrated.state.guests, v11.guests)
  const damaged = open(storage({ version: 12, state: { ...v11, hunger: 'lots', thirst: 140, bag: ['tea', 'pizza', 7, ...Array(15).fill('coffee')] } }))
  assert.equal(damaged.state.hunger, 100)
  assert.equal(damaged.state.thirst, 100)
  assert.equal(damaged.state.bag.length, 12)
  assert.equal(damaged.state.bag[0], 'tea')
  assert.ok(damaged.state.bag.every(id => id === 'tea' || id === 'coffee'))
  assert.deepEqual(withNeeds({ hunger: -5, thirst: 20, bag: 'x' }), { hunger: 0, thirst: 20, bag: [] })
})

test('a purchase, a meal or a drop that cannot be saved is undone and reported', () => {
  const store = storage()
  const game = open(store)
  game.state.cash = 30
  assert.ok(game.buyFood('tea'))
  const before = JSON.stringify(game.state)
  store.setItem = () => { throw new Error('QuotaExceededError') }
  assert.equal(game.buyFood('coffee'), false)
  assert.equal(game.useItem(0), false)
  assert.equal(game.dropItem(0), false)
  assert.equal(JSON.stringify(game.state), before)
})

test('failed energy drink consumption rolls back stamina, thirst and the can; a retry saves once', () => {
  const store = storage()
  const game = open(store)
  game.walk(1000)
  game.state.thirst = 65
  assert.ok(game.buyFood('energy'))
  const before = JSON.stringify(game.state)
  const persisted = store.getItem()
  const setItem = store.setItem
  store.setItem = () => { throw new Error('QuotaExceededError') }
  assert.equal(game.useItem(0), false)
  assert.equal(JSON.stringify(game.state), before)
  assert.equal(store.getItem(), persisted)
  store.setItem = setItem
  assert.ok(game.useItem(0))
  assert.equal(open(store).state.stamina, 60)
  assert.equal(open(store).state.thirst, 75)
  assert.deepEqual(open(store).state.bag, [])
})
