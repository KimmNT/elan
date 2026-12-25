// Staff uniforms, steps 1 and 2: the owner-wide unlock, each store's pair, and the Décor store purchase.
// Written against the planned API; red until step 1 is built on save version 17.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { sharedStore } from '../src/storage/progress.ts'
import {
  firstStore, uniformPrice, defaultUniform, uniformColours, apronColours, apronReadable, staffOutfit
} from '../src/content/uniform.ts'
import { buyUniform, changeUniform, uniformOffered } from '../src/ui/uniform.ts'
import { pageCheck, setPageCheck } from '../src/ui/page-check.ts'
import { vi } from '../src/i18n/vi.ts'

const december = () => Date.UTC(2026, 11, 16)
const shop = firstStore
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  let writes = 0, broken = false
  return {
    getItem: () => raw,
    setItem: (_, next) => { if (broken) throw new Error('quota'); writes++; raw = next },
    get raw() { return raw }, set raw(next) { raw = next }, get writes() { return writes },
    set broken(on) { broken = on }
  }
}
function open(store = storage(), cash = 500) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  game.state.cash = cash
  assert.ok(game.save())
  return game
}
const here = { stillHere: () => true, stale: () => false }
const lost = { stillHere: () => false, stale: () => false }
const stale = { stillHere: () => true, stale: () => true }
const pairs = () => {
  const out = []
  for (const u of uniformColours) for (const a of apronColours) if (apronReadable(u.id, a.id)) out.push({ uniform: u.id, apron: a.id })
  return out
}
const other = () => pairs().find(p => p.uniform !== defaultUniform.uniform)

test('the uniform costs 150 coins; a new owner has none, so staff look as today', () => {
  assert.equal(uniformPrice, 150)
  assert.equal(firstStore, 'nails')
  const game = open()
  assert.equal(game.state.uniformUnlock, false)
  assert.equal(game.uniformFor(shop), null)
  assert.equal(staffOutfit(game.uniformFor(shop)), undefined)
})

test('only the Décor store sells the uniform, never the computer or another store', () => {
  assert.equal(uniformOffered('decor'), true)
  for (const where of [undefined, 'supply', 'fashion', 'cafe']) assert.equal(uniformOffered(where), false)
})

test('buying charges once and saves coins, spent and the unlock in one write, with no pair stored yet', () => {
  const store = storage()
  const game = open(store)
  const spent = game.state.spent
  const writes = store.writes
  assert.equal(buyUniform(game, here), 'bought')
  assert.equal(store.writes, writes + 1)
  assert.equal(game.state.cash, 350)
  assert.equal(game.state.spent, spent + 150)
  assert.equal(game.state.uniformUnlock, true)
  const saved = JSON.parse(store.raw)
  assert.equal(saved.version, 17)
  assert.equal(saved.state.uniformUnlock, true)
  assert.deepEqual(saved.state.uniforms, {})
  // A store with no saved pair wears the default pair.
  assert.deepEqual(game.uniformFor(shop), defaultUniform)
  assert.equal(buyUniform(game, here), 'owned')
  assert.equal(game.state.cash, 350)
})

test('a purchase without the coins, or from a stale or lost page, charges and writes nothing', () => {
  const store = storage()
  const poor = open(store, 149)
  const writes = store.writes
  assert.equal(buyUniform(poor, here), 'coins')
  assert.equal(store.writes, writes)
  assert.equal(poor.state.cash, 149)
  for (const [check, answer] of [[lost, 'lost'], [stale, 'stale']]) {
    const fresh = storage()
    const game = open(fresh)
    const before = fresh.writes
    assert.equal(buyUniform(game, check), answer)
    assert.equal(fresh.writes, before)
    assert.equal(game.state.cash, 500)
    assert.equal(game.state.uniformUnlock, false)
  }
})

test('a failed save puts the coins, spent and the unlock back', () => {
  const store = storage()
  const game = open(store)
  const spent = game.state.spent
  store.broken = true
  assert.equal(buyUniform(game, here), 'unsaved')
  assert.equal(game.state.cash, 500)
  assert.equal(game.state.spent, spent)
  assert.equal(game.state.uniformUnlock, false)
  assert.equal(game.uniformFor(shop), null)
})

test('a colour change needs the unlock, a known store, valid ids and an apron that reads against the uniform', () => {
  const game = open()
  assert.equal(changeUniform(game, here, shop, other()), 'locked')
  assert.equal(buyUniform(game, here), 'bought')
  assert.equal(changeUniform(game, here, shop, { uniform: 'nope', apron: 'butter' }), 'invalid')
  assert.equal(changeUniform(game, here, shop, { uniform: 'royal' }), 'invalid')
  assert.equal(changeUniform(game, here, shop, null), 'invalid')
  const clash = uniformColours.flatMap(u => apronColours.filter(a => !apronReadable(u.id, a.id)).map(a => ({ uniform: u.id, apron: a.id })))[0]
  assert.equal(changeUniform(game, here, shop, clash), 'invalid')
  for (const unknown of ['hair', '__proto__', 'constructor', '']) {
    assert.equal(changeUniform(game, here, unknown, other()), 'invalid', unknown)
    assert.equal(game.uniformFor(unknown), null, unknown)
  }
  assert.deepEqual(game.state.uniforms, {})
  assert.deepEqual(game.uniformFor(shop), defaultUniform)
})

test('a colour change saves, and is refused untouched when the page is stale or lost', () => {
  const store = storage()
  const game = open(store)
  assert.equal(buyUniform(game, here), 'bought')
  const next = other()
  const writes = store.writes
  assert.equal(changeUniform(game, here, shop, next), 'set')
  assert.equal(store.writes, writes + 1)
  assert.deepEqual(JSON.parse(store.raw).state.uniforms[shop], next)
  assert.equal(changeUniform(game, here, shop, next), 'same')
  assert.equal(store.writes, writes + 1)
  const third = pairs().find(p => p.uniform !== next.uniform)
  assert.equal(changeUniform(game, lost, shop, third), 'lost')
  assert.equal(changeUniform(game, stale, shop, third), 'stale')
  assert.equal(store.writes, writes + 1)
  assert.deepEqual(game.uniformFor(shop), next)
})

test('a failed colour save restores the previous pair exactly, including "no pair saved"', () => {
  // Case 1: nothing stored yet (the store was on the default pair): the key must be gone again, not set to the default.
  const store = storage()
  const game = open(store)
  assert.equal(buyUniform(game, here), 'bought')
  store.broken = true
  assert.equal(changeUniform(game, here, shop, other()), 'unsaved')
  assert.deepEqual(game.state.uniforms, {})
  assert.equal(Object.hasOwn(game.state.uniforms, shop), false)
  assert.deepEqual(game.uniformFor(shop), defaultUniform)
  // Case 2: a stored pair stays the same object contents.
  store.broken = false
  const first = other()
  assert.equal(changeUniform(game, here, shop, first), 'set')
  store.broken = true
  const second = pairs().find(p => p.uniform !== first.uniform)
  assert.equal(changeUniform(game, here, shop, second), 'unsaved')
  assert.deepEqual(game.state.uniforms, { [shop]: first })
  assert.deepEqual(game.uniformFor(shop), first)
})

test('reload, hiring and the next day keep the pair; Start over removes the unlock', () => {
  const store = storage()
  const game = open(store, 2000)
  assert.equal(buyUniform(game, here), 'bought')
  const next = other()
  assert.equal(changeUniform(game, here, shop, next), 'set')
  game.state.level = 4 // hiring starts at level 4
  assert.ok(game.hire('junior'))
  assert.deepEqual(game.uniformFor(shop), next)
  assert.ok(game.closeEarly())
  assert.equal(game.sleep(), 'slept')
  assert.deepEqual(game.uniformFor(shop), next)
  const again = new Salon(store, december)
  assert.equal(again.state.uniformUnlock, true)
  assert.deepEqual(again.uniformFor(shop), next)
  assert.notEqual(staffOutfit(again.uniformFor(shop)), undefined)
  again.reset()
  assert.equal(again.state.uniformUnlock, false)
  assert.deepEqual(again.state.uniforms, {})
  assert.equal(again.uniformFor(shop), null)
})

test('uniformFor hands out a fresh copy, so a caller cannot change the default or the save', () => {
  const game = open()
  assert.equal(buyUniform(game, here), 'bought')
  const a = game.uniformFor(shop)
  a.uniform = 'red'
  assert.deepEqual(game.uniformFor(shop), defaultUniform)
  assert.notEqual(game.uniformFor(shop), game.uniformFor(shop))
  assert.equal(defaultUniform.uniform, 'royal')
})

test('a version 16 save loads with no unlock and keeps its music box', () => {
  const store = storage()
  const game = open(store)
  game.state.musicBox = true
  assert.ok(game.save())
  const old = JSON.parse(store.raw)
  old.version = 16
  delete old.state.uniformUnlock
  delete old.state.uniforms
  const loaded = new Salon(storage(old), december)
  assert.equal(loaded.state.uniformUnlock, false)
  assert.deepEqual(loaded.state.uniforms, {})
  assert.equal(loaded.uniformFor(shop), null)
  assert.equal(loaded.state.musicBox, true)
  assert.equal(loaded.state.cash, 500)
})

test('a damaged save is repaired to a valid pair, unknown stores are dropped, and the save is never lost', () => {
  const store = storage()
  const game = open(store)
  assert.equal(buyUniform(game, here), 'bought')
  const base = JSON.parse(store.raw)
  for (const [damage, uniform] of [
    [{ uniform: 'nope', apron: 'nope' }, defaultUniform.uniform],
    [{ uniform: 'magenta' }, 'magenta'],
    [{ apron: 'ink' }, defaultUniform.uniform],
    [7, defaultUniform.uniform],
    [null, defaultUniform.uniform],
    [{ uniform: 'purple', apron: 'purple' }, 'purple']
  ]) {
    const save = structuredClone(base)
    save.state.uniforms = { [shop]: damage, hair: { uniform: 'red', apron: 'butter' }, __proto__x: 1 }
    const loaded = new Salon(storage(save), december)
    assert.equal(loaded.state.cash, 350, JSON.stringify(damage))
    const pair = loaded.uniformFor(shop)
    assert.equal(apronReadable(pair.uniform, pair.apron), true, JSON.stringify(damage))
    assert.equal(pair.uniform, uniform, JSON.stringify(damage))
    assert.deepEqual(Object.keys(loaded.state.uniforms), [shop], 'unknown store keys are dropped on load')
    assert.equal(loaded.uniformFor('hair'), null)
  }
  // Not an object at all, or an unlock that is not a boolean: no unlock, no crash, the rest of the save intact.
  for (const bad of [undefined, null, 'yes', 1, []]) {
    const save = structuredClone(base)
    save.state.uniformUnlock = bad
    save.state.uniforms = bad
    const loaded = new Salon(storage(save), december)
    assert.equal(loaded.state.uniformUnlock, false)
    assert.deepEqual(loaded.state.uniforms, {})
    assert.equal(loaded.state.cash, 350)
  }
  // A pair saved without the unlock does not dress anyone.
  const loose = structuredClone(base)
  loose.state.uniformUnlock = false
  loose.state.uniforms = { [shop]: other() }
  assert.equal(new Salon(storage(loose), december).uniformFor(shop), null)
})

test('the salon page registers its claim and freshness check once, and a colour change goes through it', () => {
  assert.equal(pageCheck(), undefined, 'nothing registered yet: the Team panel must refuse rather than skip the check')
  const store = storage()
  const game = open(store)
  assert.equal(buyUniform(game, here), 'bought')
  let claimed = true, changed = false
  setPageCheck({ stillHere: () => claimed, stale: () => changed })
  const next = other()
  // Another window took the salon: refused before anything is written.
  claimed = false
  const writes = store.writes
  assert.equal(changeUniform(game, pageCheck(), shop, next), 'lost')
  assert.equal(store.writes, writes)
  // Another window saved since this one read: refused, nothing written.
  claimed = true; changed = true
  assert.equal(changeUniform(game, pageCheck(), shop, next), 'stale')
  assert.equal(store.writes, writes)
  assert.deepEqual(game.uniformFor(shop), defaultUniform)
  // Both clear: the change saves.
  changed = false
  assert.equal(changeUniform(game, pageCheck(), shop, next), 'set')
  assert.equal(store.writes, writes + 1)
  setPageCheck(undefined)
  assert.equal(pageCheck(), undefined)
})

test('the panel notes for a refused colour change are translated', () => {
  for (const word of ['Your salon changed in another tab. Reload this page to keep working.',
    'Buy the staff uniform at the Décor store first.', 'Those colours do not go together. Pick again.']) {
    assert.equal(typeof vi[word], 'string', word)
  }
})

test('two pages: a page that bought after another one saved is refused', () => {
  const real = storage()
  const first = open(real)
  const page = sharedStore(real)
  const second = new Salon(page, december)
  first.state.cash = 499
  assert.ok(first.save())
  assert.equal(buyUniform(second, { stillHere: () => true, stale: () => page.stale }), 'stale')
  assert.equal(second.state.uniformUnlock, false)
  assert.equal(second.state.cash, 500)
})

// The Décor card (src/ui/decor.ts) imports the world layer, which Node cannot load, so it is checked live, not here.
test('every uniform word has a Vietnamese entry', () => {
  const words = [
    ...uniformColours.map(c => c.name), ...apronColours.map(c => c.name),
    'Staff uniform', 'Uniform colour', 'Apron colour', 'Save colours', '{uniform} uniform, {apron} apron', 'In use', 'Owned',
    'One uniform and apron colour for all the staff in each store. Buy it once and it works in every store.',
    'Your staff wear the uniform in every store.', 'Staff uniform bought. Your staff wear it now.',
    // The Uniform section of the Team panel (src/ui/team.ts).
    'Uniform', 'Colours saved. Your staff wear them now.', 'Couldn’t save. Your colours are unchanged.',
    'Staff uniforms are sold at the Décor store in town. Buy one there, then choose your staff’s colours here.',
    'Everyone on staff wears these colours in this store, whatever their job. The picture shows the colours before you save them.'
  ]
  for (const word of words) assert.equal(typeof vi[word], 'string', word)
  assert.equal(vi.Sunflower, 'Vàng hướng dương')
  assert.equal(vi.Berry, 'Đỏ mọng')
})

test('another page saving first makes a purchase or a colour write fail and roll back', () => {
  const disk = storage()
  open(disk)
  const tracked = sharedStore(disk)
  const game = new Salon(tracked, december)
  const rival = JSON.parse(disk.raw)
  rival.state.cash = 499
  disk.raw = JSON.stringify(rival)
  // The check passed a moment earlier; the tracked write still refuses over the newer save.
  assert.equal(buyUniform(game, here), 'unsaved')
  assert.equal(game.state.uniformUnlock, false)
  assert.equal(game.state.cash, 500)
  assert.equal(JSON.parse(disk.raw).state.cash, 499)
  // Same for a colour change on a page that held the unlock.
  const disk2 = storage()
  const owner = open(disk2)
  assert.equal(buyUniform(owner, here), 'bought')
  const tracked2 = sharedStore(disk2)
  const page = new Salon(tracked2, december)
  const newer = JSON.parse(disk2.raw)
  newer.state.cash = 1
  disk2.raw = JSON.stringify(newer)
  assert.equal(changeUniform(page, here, shop, other()), 'unsaved')
  assert.deepEqual(page.state.uniforms, {})
})

test('saves from older versions load with no unlock and keep their coins', () => {
  for (const version of [10, 12, 15]) {
    const store = storage()
    const game = open(store)
    const old = JSON.parse(store.raw)
    delete old.state.uniformUnlock
    delete old.state.uniforms
    delete old.state.musicBox
    old.version = version
    const loaded = new Salon(storage(old), december)
    assert.equal(loaded.state.uniformUnlock, false, `v${version}`)
    assert.deepEqual(loaded.state.uniforms, {}, `v${version}`)
    assert.equal(loaded.uniformFor(shop), null)
    assert.equal(loaded.state.cash, game.state.cash, `v${version}`)
  }
})
