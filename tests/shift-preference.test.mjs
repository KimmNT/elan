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
  assert.equal(preference.get(), 4)
  for (const minutes of [6, 8, 4]) {
    assert.ok(preference.set(minutes))
    assert.equal(shiftControls(store).get(), minutes)
  }
  assert.equal(preference.set(12), false)
  assert.equal(preference.get(), 4)
  assert.equal(data.get('elan.shiftMinutes'), '2')
  assert.equal(data.get('elan.salon'), 'unchanged')
})

test('old explicit choices keep their speed tier and a new eight-minute choice survives reload', () => {
  for (const [oldMinutes, newMinutes] of [[8, 4], [12, 6], [16, 8]]) {
    const data = new Map([['elan.shiftMinutes', String(oldMinutes)]])
    const store = { getItem: key => data.get(key) ?? null, setItem: (k, v) => data.set(k, v) }
    const preference = shiftControls(store)
    assert.equal(preference.get(), newMinutes)
    assert.ok(preference.set(8))
    assert.equal(shiftControls(store).get(), 8)
    assert.equal(data.get('elan.shiftMinutes'), String(oldMinutes))
  }
})

test('refresh picks up changes in another tab using the new preference before the legacy one', () => {
  const data = new Map([['elan.shiftMinutes', '12']])
  const store = { getItem: key => data.get(key) ?? null, setItem: (k, v) => data.set(k, v) }
  const first = shiftControls(store), second = shiftControls(store)
  assert.equal(first.get(), 6)
  assert.ok(second.set(8))
  first.refresh()
  assert.equal(first.get(), 8)
  data.set('elan.shiftMinutes', '8')
  first.refresh()
  assert.equal(first.get(), 8)
  data.set('elan.shiftMinutes.v2', '12')
  first.refresh()
  assert.equal(first.get(), 4)
  data.clear()
  first.refresh()
  assert.equal(first.get(), 4)
})

test('storage refusal still permits a page-only choice', () => {
  const denied = () => { throw Error('denied') }
  const preference = shiftControls({ getItem: denied, setItem: denied })
  assert.equal(preference.get(), 4)
  assert.equal(preference.set(8), false)
  assert.equal(preference.get(), 8)
})

test('the salon and town share one clock, pause in menus and save after a real second', () => {
  const data = new Map()
  const store = { getItem: key => data.get(key) ?? null, setItem: (k, v) => data.set(k, v) }
  const game = new Salon(store)
  assert.ok(game.setLook(defaultLook('female')))
  assert.ok(game.greet(game.state.guests[0].id))
  game.tick(30, 4)
  assert.equal(clockMinutes(game.state), 600)
  const town = outing(game)
  town.tick(45, true, 6)
  assert.equal(clockMinutes(game.state), 600)
  town.tick(45, false, 6)
  assert.equal(clockMinutes(game.state), 660)
  game.tick(1, 8)
  const restored = new Salon(store)
  assert.equal(clockMinutes(restored.state), 661)
  assert.equal(restored.state.guests[0].id, game.state.guests[0].id)
})
