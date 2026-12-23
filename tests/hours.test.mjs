import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hours, isOpen, opensAt } from '../src/content/hours.ts'

test('the stores keep shop hours, 09:00 to 17:00', () => {
  for (const room of ['supply', 'fashion', 'decor']) {
    assert.deepEqual(hours[room], [540, 1020])
    assert.equal(isOpen(room, 539), false, room)
    assert.equal(isOpen(room, 540), true, room)
    assert.equal(isOpen(room, 1019), true, room)
    assert.equal(isOpen(room, 1020), false, room)
  }
})

test('the restaurant and café open from 07:00 until 22:00', () => {
  for (const room of ['restaurant', 'cafe']) {
    assert.equal(isOpen(room, 419), false, room)
    assert.equal(isOpen(room, 420), true, room)
    assert.equal(isOpen(room, 1319), true, room)
    assert.equal(isOpen(room, 1320), false, room)
  }
})

test('home is always open', () => {
  assert.equal(hours.home, null)
  assert.equal(isOpen('home', 0), true)
  assert.equal(isOpen('home', 1439), true)
})

test('a closed door names the time it opens', () => {
  assert.equal(opensAt('fashion'), 540)
  assert.equal(opensAt('cafe'), 420)
  assert.equal(opensAt('home'), null)
})
