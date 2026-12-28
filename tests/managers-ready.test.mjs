import { test } from 'node:test'
import assert from 'node:assert/strict'
import { managersReady } from '../src/game/team.ts'

const store = (id, manager) => ({
  id,
  team: { technicians: ['junior'], greeter: true, cashier: true, cleaner: false, manager }
})

test('every owned store must already have Manager mode on even with a qualified team', () => {
  const nails = store('nails', true)
  const spa = store('spa', false)
  assert.equal(managersReady([store('nails', false)]), false)
  assert.equal(managersReady([nails]), true)
  assert.equal(managersReady([nails, spa]), false)
  assert.equal(managersReady([spa, nails]), false)
  assert.equal(spa.team.manager, false)
  assert.equal(managersReady([nails, store('spa', true)]), true)
})
