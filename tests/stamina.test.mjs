import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { walkFactor, unhappy } from '../src/content/food.ts'
import { staminaMax, staminaPerMetre, isTired, withBody } from '../src/content/body.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  return { getItem: () => raw, setItem: (_, next) => { raw = next }, get raw() { return raw } }
}
function open(store = storage()) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`)

test('a new owner starts rested at Strength 1', () => {
  const { state } = open()
  assert.equal(state.stamina, 100)
  assert.equal(state.strength, 1)
  assert.equal(state.strengthProgress, 0)
})

test('Strength sets the size of the stamina tank', () => {
  assert.equal(staminaMax(1), 100)
  assert.equal(staminaMax(2), 120)
  assert.equal(staminaMax(3), 140)
  assert.equal(staminaPerMetre, 0.08)
})

test('only walking drains stamina, by the metre, never below 0', () => {
  const game = open()
  // Day one holds the clock for Lily until the owner steps out; after that the shift's time really passes.
  game.stepOut()
  const before = game.state.elapsed
  game.tick(30) // a stretch of the shift without walking costs nothing
  assert.ok(game.state.elapsed > before, 'the shift clock moved')
  assert.equal(game.state.stamina, 100)
  game.walk(100)
  near(game.state.stamina, 100 - 8)
  for (const bad of [-5, NaN, Infinity, 0]) game.walk(bad)
  near(game.state.stamina, 92)
  game.walk(100000)
  assert.equal(game.state.stamina, 0)
})

test('below 25 the owner is tired: slower and frowning, whatever the tank size', () => {
  assert.equal(isTired(25), false)
  assert.equal(isTired(24.9), true)
  assert.equal(walkFactor({ hunger: 80, thirst: 80, stamina: 24 }), 0.8)
  assert.equal(walkFactor({ hunger: 80, thirst: 80, stamina: 25 }), 1)
  near(walkFactor({ hunger: 10, thirst: 80, stamina: 10 }), 0.64)
  assert.equal(unhappy({ hunger: 80, thirst: 80, stamina: 10 }), true)
  assert.equal(unhappy({ hunger: 80, thirst: 80, stamina: 30 }), false)
  // A stronger owner walks the same distance and is further from tired.
  const metres = 1000
  assert.equal(isTired(staminaMax(1) - metres * staminaPerMetre), true)
  assert.equal(isTired(staminaMax(3) - metres * staminaPerMetre), false)
})

test('sleeping refills stamina to the tank size, in the same save', () => {
  const store = storage()
  const game = open(store)
  game.state.strength = 3
  game.walk(1000)
  assert.ok(game.closeEarly())
  assert.equal(game.sleep(), 'slept')
  assert.equal(game.state.stamina, 140)
  assert.equal(JSON.parse(store.raw).state.stamina, 140)
})

test('walking is kept by the next save', () => {
  const store = storage()
  const game = open(store)
  game.walk(50)
  game.save()
  near(open(store).state.stamina, 96)
})

test('older and damaged saves load with usable body stats and save as version 18', () => {
  const store = storage()
  const game = open(store)
  game.save()
  assert.equal(JSON.parse(store.raw).version, 18)
  const { stamina, strength, strengthProgress, ...v13 } = structuredClone(game.state)
  const migrated = open(storage({ version: 13, state: v13 }))
  assert.equal(migrated.state.stamina, 100)
  assert.equal(migrated.state.strength, 1)
  assert.equal(migrated.state.strengthProgress, 0)
  assert.equal(migrated.state.cash, v13.cash)
  const damaged = open(storage({ version: 14, state: { ...v13, stamina: 999, strength: 2.7, strengthProgress: 4 } }))
  assert.equal(damaged.state.strength, 2)
  assert.equal(damaged.state.stamina, 120)
  assert.equal(damaged.state.strengthProgress, 1)
  assert.deepEqual(withBody({ stamina: 'x', strength: -3, strengthProgress: NaN }), { stamina: 100, strength: 1, strengthProgress: 0 })
})
