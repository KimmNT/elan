import test from 'node:test'
import assert from 'node:assert/strict'
import { requestFor, scoreBlend, validBlend } from '../src/content/perfume.ts'

test('a guest remembers the same formula and cares about scent, dose and gift wrap', () => {
  const order = requestFor(1)
  assert.deepEqual(requestFor(1), order)
  assert.notDeepEqual(requestFor(2), order)
  assert.equal(scoreBlend(1, order), 100)
  assert.equal(scoreBlend(1, { ...order, top: 'pear' }), 82)
  assert.equal(scoreBlend(1, { ...order, drops: [1, 2, 1] }), 90)
  assert.equal(scoreBlend(1, { ...order, ribbon: 'sage' }), 92)
})

test('a perfume order requires three valid quantities, notes, a bottle and ribbon', () => {
  for (let i = 1; i <= 48; i++) assert.ok(validBlend(requestFor(i)))
  const blend = requestFor(1)
  for (const drops of [[0, 1, 1], [1, 5, 1], [2.5, 1, 1], [2, 4], [1, 1, 1, 1], Array(3), null]) {
    assert.equal(validBlend({ ...blend, drops }), false)
  }
  for (const key of ['top', 'heart', 'base', 'bottle', 'ribbon']) assert.equal(validBlend({ ...blend, [key]: 'unknown' }), false)
  assert.equal(validBlend(null), false)
})
