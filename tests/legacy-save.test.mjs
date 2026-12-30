import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Salon } from '../src/game/salon.ts'
import { managersReady } from '../src/game/team.ts'
import { bills } from '../src/game/studio.ts'
import { sharedStore } from '../src/storage/progress.ts'

const now = () => Date.UTC(2026, 11, 16)

// Fixed synthetic saves captured from the flat v17 writer before migration.
// The v16 fixture omits precisely the uniform fields introduced in v17.
function fixture(version) {
  if (version === 15) {
    const old = fixture(16)
    old.version = 15
    delete old.state.musicBox
    return old
  }
  return JSON.parse(readFileSync(new URL(`./fixtures/flat-v${version}.json`, import.meta.url), 'utf8'))
}

function storage(value) {
  let raw = JSON.stringify(value)
  return { getItem: () => raw, setItem: (_, next) => { raw = next } }
}

for (const version of [15, 16, 17]) {
  test(`flat v${version} preserves the owner, shop, clock and progress across reload`, () => {
    const saved = fixture(version)
    const store = storage(saved)
    const game = new Salon(store, now)
    const expected = { musicBox: false, uniformUnlock: false, uniforms: {}, ...saved.state }
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(game.state[key], value, key)
    }
    assert.equal(managersReady([game.state]), version === 17)
    assert.equal(game.state.musicBox, version >= 16)
    assert.deepEqual(game.uniformFor('nails'), version === 17 ? { uniform: 'emerald', apron: 'butter' } : null)
    assert.ok(game.save())
    const upgraded = JSON.parse(store.getItem())
    assert.equal(upgraded.version, 21)
    const state = upgraded.state
    assert.equal(state.cash, expected.cash)
    assert.equal(state.clock.elapsed, expected.elapsed)
    assert.equal(state.clock.day, expected.day)
    assert.equal(state.musicBox, version >= 16)
    assert.equal(state.uniformUnlock, version === 17)
    assert.equal(state.stores.length, 1)
    assert.equal(managersReady(state.stores), expected.team.manager)
    const shop = state.stores[0]
    assert.equal(shop.id, 'nails')
    assert.equal(shop.lot, 'salon')
    assert.equal(shop.uniform?.uniform, version === 17 ? 'emerald' : undefined)
    assert.deepEqual(shop.guests, expected.guests)
    assert.deepEqual(shop.team, expected.team)
    assert.deepEqual(shop.receipts, expected.receipts)
    assert.deepEqual(shop.units, expected.units)
    assert.equal(state.debt, expected.studio.debt)
    assert.equal(state.borrowed, expected.studio.borrowed)
    assert.equal(state.repaid, expected.studio.repaid)
    assert.equal(Object.hasOwn(shop, 'cash'), false)
    assert.equal(Object.hasOwn(shop, 'elapsed'), false)
    assert.equal(Object.hasOwn(shop.studio, 'debt'), false)
    assert.equal(Object.hasOwn(state, 'guests'), false)
    assert.equal(Object.hasOwn(state, 'uniforms'), false)
    const reloaded = new Salon(store, now)
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(reloaded.state[key], value, key)
    }
  })

  test(`flat v${version} resumes a confirmed order and pays the existing unpaid bill once`, () => {
    const saved = fixture(version)
    const store = storage(saved)
    const game = new Salon(store, now)
    const unpaid = saved.state.guests.find(guest => guest.id === 2).bill
    const pending = saved.state.guests.find(guest => guest.id === 3).order
    assert.deepEqual(game.state.till, [2])
    assert.deepEqual(game.state.guests.find(guest => guest.id === 3).order, pending)
    assert.equal(game.checkout(1), null)
    assert.deepEqual(game.checkout(2), unpaid)
    const reloaded = new Salon(store, now)
    assert.equal(reloaded.checkout(2), null)
    assert.equal(reloaded.state.cash, saved.state.cash + unpaid.total)
    assert.equal(reloaded.state.reputation, saved.state.reputation + unpaid.reputation)
    assert.deepEqual(reloaded.state.receipts, [...saved.state.receipts, unpaid])
    assert.deepEqual(reloaded.state.history[unpaid.name][0], unpaid)
    assert.deepEqual(reloaded.state.guests.find(guest => guest.id === 3).order, pending)
    assert.deepEqual(reloaded.finish(3, 90)?.design, pending.design)
  })
}

test('a rejected upgrade leaves the flat v17 save usable for a later retry', () => {
  const store = storage(fixture(17))
  const before = store.getItem()
  const game = new Salon({ getItem: store.getItem, setItem() { throw Error('quota') } }, now)
  assert.equal(game.save(), false)
  assert.equal(store.getItem(), before)
  const retry = new Salon(store, now)
  assert.equal(retry.state.till[0], 2)
  assert.ok(retry.save())
  assert.equal(JSON.parse(store.getItem()).version, 21)
})

test('a stale legacy tab cannot replace a newer nested payment with its old unpaid bill', () => {
  const disk = storage(fixture(17))
  const old = new Salon(sharedStore(disk), now)
  const other = new Salon(sharedStore(disk), now)
  assert.ok(other.checkout(2))
  const paid = disk.getItem()
  assert.equal(old.save(), false)
  assert.equal(disk.getItem(), paid)
  assert.equal(new Salon(disk, now).checkout(2), null)
})

test('legacy loan principal and daily loan activity live with the shared wallet', () => {
  const old = fixture(17)
  Object.assign(old.state.studio, { debt: 650, borrowed: 500, repaid: 100 })
  const disk = storage(old)
  const game = new Salon(disk, now)
  const due = bills(game.state)
  assert.equal(due.interest, 3)
  assert.ok(game.save())
  const saved = JSON.parse(disk.getItem()).state
  assert.deepEqual([saved.debt, saved.borrowed, saved.repaid], [650, 500, 100])
  assert.deepEqual(Object.keys(saved.stores[0].studio).sort(), ['finishes', 'floor', 'wall', 'wallHex'])
  const reloaded = new Salon(disk, now)
  assert.deepEqual(reloaded.state.studio, old.state.studio)
  assert.deepEqual(bills(reloaded.state), due)
})

test('v18 and v19 repair an invalid uniform pair without discarding the salon or unlock', () => {
  const disk = storage(fixture(17))
  assert.ok(new Salon(disk, now).save())
  const old = JSON.parse(readFileSync(new URL('./fixtures/stores-v18.json', import.meta.url), 'utf8'))
  for (const saved of [old, JSON.parse(disk.getItem())]) {
    saved.state.stores[0].uniform = { uniform: 'emerald', apron: 'unknown' }
    const game = new Salon(storage(saved), now)
    assert.deepEqual(game.uniformFor('nails'), { uniform: 'emerald', apron: 'butter' })
    assert.equal(game.state.uniformUnlock, true)
    assert.equal(game.state.cash, saved.state.cash)
    assert.deepEqual(game.state.till, [2])
  }
})

test('opening a newer save in an older build cannot replace its stores with a fresh salon', () => {
  const disk = storage({ version: 22, state: { stores: [{ id: 'nails' }, { id: 'spa' }] } })
  const before = disk.getItem()
  const game = new Salon(sharedStore(disk), now)
  assert.equal(game.save(), false)
  assert.equal(disk.getItem(), before)
})

test('unsupported or malformed store lists cannot be loaded as just the nail salon or overwritten', () => {
  const store = storage(fixture(17))
  assert.ok(new Salon(store, now).save())
  const baseline = JSON.parse(store.getItem())
  for (const damage of [
    s => { s.stores = [] },
    s => { s.stores = null },
    s => { s.stores[0].id = 'spa' },
    s => { s.stores[0].lot = 'shop' },
    s => { s.stores.push(structuredClone(s.stores[0])) },
    s => { s.stores.push({ ...s.stores[0], id: 'spa', lot: 'shop' }) },
    s => { s.stores[0].cash = 1 },
    s => { s.clock = [] },
  ]) {
    const broken = structuredClone(baseline)
    damage(broken.state)
    const disk = storage(broken)
    const bytes = disk.getItem()
    const loaded = new Salon(disk, now)
    assert.equal(loaded.state.look, null)
    assert.equal(loaded.save(), false)
    assert.equal(disk.getItem(), bytes)
  }
})
