import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage() {
  let raw = null
  const store = { broken: false, writes: 0, getItem: () => raw, setItem: (_, next) => { if (store.broken) throw new Error('quota'); store.writes++; raw = next } }
  return store
}
function open(store = storage()) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`)
const saved = store => JSON.parse(store.getItem()).state

test('a finished game costs Stamina, fills the ring and saves in one write', () => {
  const store = storage()
  const game = open(store)
  const before = store.writes
  assert.equal(game.train('good'), 'trained')
  assert.equal(store.writes, before + 1)
  near(game.state.stamina, 85)
  near(game.state.strengthProgress, 0.1)
  near(saved(store).strengthProgress, 0.1)
})

test('a level-up raises current Stamina with the tank, and sleep then fills the new tank keeping progress', () => {
  const store = storage()
  const game = open(store)
  Object.assign(game.state, { stamina: 25, strengthProgress: 0.95 })
  assert.equal(game.train('great'), 'trained')
  assert.equal(game.state.strength, 2)
  near(game.state.strengthProgress, 0.1)
  near(game.state.stamina, 30)
  // Close and sleep: a full 120 tank, progress kept.
  game.state.phase = 'closed'
  assert.equal(game.sleep(), 'slept')
  assert.equal(game.state.stamina, 120)
  near(game.state.strengthProgress, 0.1)
})

test('a tired owner, or one at level 10, is refused and nothing changes', () => {
  const store = storage()
  const game = open(store)
  game.state.stamina = 24.99
  const writes = store.writes
  assert.equal(game.train('great'), 'tired')
  assert.equal(game.state.stamina, 24.99)
  assert.equal(game.state.strengthProgress, 0)
  Object.assign(game.state, { stamina: 280, strength: 10 })
  assert.equal(game.train('great'), 'top')
  assert.equal(store.writes, writes)
})

test('a failed save leaves no level behind, even after a later autosave and reload', () => {
  const store = storage()
  const game = open(store)
  Object.assign(game.state, { stamina: 25, strengthProgress: 0.95 })
  game.save()
  store.broken = true
  assert.equal(game.train('great'), 'unsaved')
  assert.equal(game.state.strength, 1)
  near(game.state.strengthProgress, 0.95)
  near(game.state.stamina, 25)
  store.broken = false
  assert.ok(game.save())
  const reloaded = open(store)
  assert.equal(reloaded.state.strength, 1)
  near(reloaded.state.strengthProgress, 0.95)
})
