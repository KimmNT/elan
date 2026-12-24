import { test } from 'node:test'
import assert from 'node:assert/strict'
import { statRings } from '../src/ui/stats.ts'

const state = (extra = {}) => ({ hunger: 80, thirst: 60, stamina: 100, strength: 1, strengthProgress: 0, ...extra })
const ring = (s, stat) => statRings(s).find(r => r.stat === stat)

test('every stat is a ring, in order: hunger, thirst, stamina, strength', () => {
  assert.deepEqual(statRings(state()).map(r => r.stat), ['hunger', 'thirst', 'stamina', 'strength'])
})

test('hunger and thirst read out of 100 and turn low below 25', () => {
  assert.deepEqual(ring(state({ hunger: 24.2 }), 'hunger'),
    { stat: 'hunger', fill: 25, now: 25, max: 100, low: true, label: 'Hunger {n} of 100', values: { n: '25' }, centre: null })
  assert.equal(ring(state({ thirst: 25 }), 'thirst').low, false)
})

test('the stamina ring fills against the tank Strength gives, and is low below 25 points', () => {
  const weak = ring(state({ stamina: 60 }), 'stamina')
  assert.deepEqual(weak, { stat: 'stamina', fill: 60, now: 60, max: 100, low: false, label: 'Stamina {n} of {max}', values: { n: '60', max: '100' }, centre: null })
  const strong = ring(state({ strength: 3, stamina: 70 }), 'stamina')
  assert.equal(strong.max, 140)
  assert.equal(strong.fill, 50)
  assert.equal(ring(state({ strength: 3, stamina: 24.5 }), 'stamina').low, true)
})

test('the strength ring carries the level for its badge and fills toward the next level', () => {
  assert.deepEqual(ring(state(), 'strength'),
    { stat: 'strength', fill: 0, now: 0, max: 100, low: false, label: 'Strength level {n}', values: { n: '1' }, centre: '1' })
  const r = ring(state({ strength: 2, strengthProgress: 0.456 }), 'strength')
  assert.equal(r.fill, 46)
  assert.equal(r.centre, '2')
  assert.deepEqual(r.values, { n: '2' })
})

test('an unfinished strength ring never reads 100%', () => {
  const r = ring(state({ strength: 2, strengthProgress: 0.99952 }), 'strength')
  assert.equal(r.fill, 99)
  assert.equal(r.now, 99)
})

test('at the top level (10) the strength ring shows full and says it is the most', () => {
  const r = ring(state({ strength: 10, strengthProgress: 0, stamina: 280 }), 'strength')
  assert.equal(r.fill, 100)
  assert.equal(r.now, 100)
  assert.equal(r.centre, '10')
  assert.equal(r.label, 'Strength level {n} (max)')
})
