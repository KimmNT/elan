import test from 'node:test'
import assert from 'node:assert/strict'
import { shiftControls } from '../src/game/shift-preference.ts'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { outing } from '../src/town/visit.ts'
import { clockMinutes } from '../src/game/clock.ts'

test('workday length persists outside the salon save and rejects unsupported choices', () => {
  const data = new Map([['elan.salon', 'unchanged'], ['elan.shiftMinutes', '2']])
  const store = { getItem: key => data.get(key), setItem: (k, v) => data.set(k, v) }
  const preference = shiftControls(store)
  assert.equal(preference.get(), 8)
  for (const minutes of [12, 16, 8]) {
    assert.ok(preference.set(minutes))
    assert.equal(shiftControls(store).get(), minutes)
  }
  assert.equal(preference.set(10), false)
  assert.equal(data.get('elan.shiftMinutes'), '8')
  assert.equal(data.get('elan.salon'), 'unchanged')
})

test('storage refusal still permits a page-only choice', () => {
  const denied = () => { throw Error('denied') }
  const preference = shiftControls({ getItem: denied, setItem: denied })
  assert.equal(preference.get(), 8)
  assert.equal(preference.set(16), false)
  assert.equal(preference.get(), 16)
})

test('the salon and town share one clock, pause in menus and save after a real second', () => {
  const data = new Map()
  const store = { getItem: key => data.get(key) ?? null, setItem: (k, v) => data.set(k, v) }
  const game = new Salon(store)
  assert.ok(game.setLook(defaultLook('female')))
  assert.ok(game.greet(game.state.guests[0].id))
  game.tick(60, 8)
  assert.equal(clockMinutes(game.state), 600)
  const town = outing(game)
  town.tick(90, true, 12)
  assert.equal(clockMinutes(game.state), 600)
  town.tick(90, false, 12)
  assert.equal(clockMinutes(game.state), 660)
  game.tick(1, 16)
  const restored = new Salon(store)
  assert.equal(clockMinutes(restored.state), 660.5)
  assert.equal(restored.state.guests[0].id, game.state.guests[0].id)
})
