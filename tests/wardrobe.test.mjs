import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook, wardrobeItems } from '../src/content/wardrobe.ts'

const open = store => new Salon(store, () => Date.UTC(2026, 11, 17))
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  return {
    getItem: () => raw,
    setItem: (_, next) => { raw = next }
  }
}

test('the creator accepts either starter and fixes the chosen gender through edits and reloads', () => {
  for (const gender of ['female', 'male']) {
    const store = storage()
    const game = open(store)
    assert.equal(game.state.look, null)
    assert.deepEqual(game.state.wardrobe, [])
    const starter = defaultLook(gender)
    assert.equal(starter.hair, gender === 'female' ? 'bun' : 'crop')
    assert.equal(starter.head, gender === 'female' ? 'bow' : null)
    assert.ok(game.setLook(starter))
    assert.equal(game.setLook(defaultLook(gender === 'female' ? 'male' : 'female')), false)
    const edited = { ...starter, apron: false, hair: 'bob', head: 'bow', wrist: [] }
    assert.ok(game.setLook(edited))
    edited.gender = 'other'
    edited.wrist.push('watch')
    const resumed = open(store)
    assert.deepEqual(game.state.look, { ...starter, apron: false, hair: 'bob', head: 'bow' })
    assert.deepEqual(resumed.state, game.state)
    assert.equal(resumed.state.cash, 30)
    assert.equal(resumed.state.spent, 0)
    assert.equal(resumed.setLook({ ...starter, gender: gender === 'male' ? 'female' : 'male' }), false)
  }
})

test('reject invalid or unowned options before and after setup without changing the save', () => {
  const store = storage()
  const game = open(store)
  const look = defaultLook('female')
  for (const current of [null, look]) {
    if (current) assert.ok(game.setLook(current))
    const before = store.getItem()
    for (const invalid of [
      null, {}, { ...look, gender: 'other' }, { ...look, apron: 0 },
      { ...look, eyes: 'bun' }, { ...look, head: 'cream' }, { ...look, hair: 'pony' },
      { ...look, wrist: ['beads'] }, { ...look, wrist: [null] },
      { ...look, head: ['bow'] }, { ...look, hairColor: 'unknown' }
    ]) {
      assert.equal(game.setLook(invalid), false)
      assert.deepEqual(game.state.look, current)
      assert.equal(store.getItem(), before)
    }
  }
})

test('Fashion checks price, level and ownership and never auto-equips a purchase', () => {
  const store = storage()
  const game = open(store)
  const look = defaultLook('male')
  assert.ok(game.setLook(look))
  for (const id of ['unknown', 'crop', 'bow', 'watch', 'gold', 'pony']) {
    assert.equal(game.buyFashion(id), false)
  }
  assert.equal(game.state.cash, 30)
  assert.ok(game.buyFashion('beads'))
  assert.equal(game.buyFashion('beads'), false)
  assert.ok(game.buyFashion('pearl'))
  assert.equal(game.state.cash, 1)
  assert.equal(game.state.spent, 29)
  assert.deepEqual(game.state.look, look)
  assert.deepEqual(open(store).state.wardrobe, ['beads', 'pearl'])
  const dressed = { ...look, head: 'pearl', wrist: ['beads'] }
  assert.ok(game.setLook(dressed))
  assert.ok(game.setLook(look))
  assert.ok(game.setLook(dressed))
  assert.equal(game.state.spent, 29)
  assert.deepEqual(open(store).state, game.state)
})

test('version 6 opens the creator once and pauses a live technician job without losing a bill or progress', () => {
  const prior = open(storage({ version: 1, cash: 900, reputation: 12, designs: [], owned: [] }))
  prior.setLook(defaultLook('female'))
  prior.buy('decor')
  prior.applyFinish('floor', 'walnut')
  prior.adopt('dog')
  prior.buySupply('milk')
  prior.greet(1)
  prior.start(1)
  prior.finish(1, 100)
  prior.saveDesign(1)
  prior.checkout(1)
  prior.buy('senior')
  prior.tick(60)
  prior.greet(2)
  prior.greet(3)
  prior.tick(15) // guest 2's 13 s senior gel set, then 2 s of guest 3's
  // A version 6 save predates Phase 4: no hunger, thirst or bag. It migrates to full needs and an empty bag.
  const { ownerName, look, wardrobe, hunger, thirst, bag, ...v6 } = structuredClone(prior.state)
  const old = { ...v6, hunger: 100, thirst: 100, bag: [] }
  assert.deepEqual(old.till, [2])
  assert.equal(old.guests[1].remaining, 11)
  assert.equal(old.lookbook.length, 1)
  assert.ok(old.decorOn)
  assert.equal(old.studio.floor, 'walnut')
  const store = storage({version: 6, state: v6})
  const migrated = open(store)
  migrated.tick(300)
  assert.deepEqual(migrated.state, { ...old, ownerName: '', look: null, wardrobe: [] })
  assert.ok(migrated.save())
  const pending = open(store)
  assert.equal(pending.state.look, null)
  assert.ok(pending.setLook(defaultLook('male')))
  assert.equal(JSON.parse(store.getItem()).version, 13)
  const resumed = open(store)
  assert.deepEqual(resumed.state, { ...old, ownerName: 'Alex', look: defaultLook('male'), wardrobe: [] })
  resumed.tick(11)
  assert.deepEqual(resumed.state.till, [2, 3])
  assert.ok(resumed.checkout(2))
  assert.equal(open(store).checkout(2), null)
})

test('a damaged version 7 outfit cannot unlock items or erase the salon or its chosen gender', () => {
  const store = storage()
  const game = open(store)
  game.setLook(defaultLook('male'))
  game.buyFashion('beads')
  game.greet(1)
  game.start(1)
  const bill = game.finish(1, 88)
  const save = JSON.parse(store.getItem())
  save.state.wardrobe.push('beads', 'bow', 'unknown')
  save.state.look.wrist = ['watch']
  const repaired = open(storage(save))
  assert.deepEqual(repaired.state.wardrobe, ['beads'])
  assert.deepEqual(repaired.state.look, defaultLook('male'))
  assert.equal(repaired.setLook(defaultLook('female')), false)
  assert.equal(repaired.state.cash, 16)
  assert.deepEqual(repaired.checkout(1), bill)
})

test('both owners can wear every item, one head accessory and two distinct wrist items', () => {
  const starters = {skin: 6, eyes: 4, hair: 3, hairColor: 6, top: 1, bottoms: 1, shoes: 1, head: 1, wrist: 0}
  assert.equal(new Set(wardrobeItems.map(item => item.id)).size, wardrobeItems.length)
  assert.equal(wardrobeItems.filter(item => item.style).length, 51)
  assert.equal(wardrobeItems.filter(item => item.id.startsWith('hair-')).length, 12)
  for (const [slot, count] of Object.entries(starters)) {
    assert.equal(wardrobeItems.filter(item => item.slot === slot && !item.price).length, count, slot)
  }
  for (const gender of ['female', 'male']) {
    const store = storage({ version: 1, cash: 10000, reputation: 5, owned: [], designs: [] })
    const game = open(store)
    const starter = defaultLook(gender)
    assert.ok(game.setLook(starter))
    for (const {id, slot, price, colors} of wardrobeItems) {
      assert.ok(colors.length && colors.every(c => Number.isInteger(c) && c >= 0 && c <= 0xffffff))
      const outfit = { ...starter, [slot]: slot === 'wrist' ? [id] : id }
      if (price) {
        assert.equal(game.setLook(outfit), false)
        assert.ok(game.buyFashion(id), id)
      }
      assert.equal(game.buyFashion(id), false)
      assert.ok(game.setLook(outfit), id)
    }
    const outfit = { ...starter, wrist: ['gold', 'beads'], head: 'band', hair: 'braid', apron: false }
    assert.ok(game.setLook(outfit))
    assert.equal(game.setLook({ ...outfit, wrist: ['watch', 'watch'] }), false)
    assert.equal(game.setLook({ ...outfit, wrist: ['gold', 'beads', 'watch'] }), false)
    assert.equal(game.setLook({ ...outfit, head: ['band', 'pearl'] }), false)
    assert.deepEqual(open(store).state.look, outfit)
    game.reset()
    assert.deepEqual(open(store).state, open(null).state)
    assert.equal(game.state.look, null)
    assert.deepEqual(game.state.wardrobe, [])
    assert.ok(game.setLook(defaultLook(gender === 'male' ? 'female' : 'male')))
  }
})

test('an older save remains unchanged in the creator across a calendar boundary', () => {
  const prior = open(storage({version: 1, cash: 250, reputation: 5, owned: ['decor'], designs: []}))
  prior.setLook(defaultLook('female'))
  prior.greet(1)
  prior.tick(30)
  const { ownerName, look, wardrobe, hunger, thirst, bag, ...v6 } = structuredClone(prior.state)
  const old = { ...v6, hunger: 100, thirst: 100, bag: [] }
  const store = storage({ version: 6, state: v6 })
  const game = new Salon(store, () => Date.UTC(2027, 0, 1))
  game.tick(180)
  assert.deepEqual(game.state, { ...old, ownerName: '', look: null, wardrobe: [] })
  game.setLook(defaultLook('male'))
  assert.equal(game.state.season, 'Rainy season')
  assert.equal(game.state.display, 'Christmas')
  assert.equal(game.state.elapsed, 30)
  assert.equal(game.state.guests[1].patience, old.guests[1].patience)
})

test('rename the owner and change clothes in one save, preserving a Unicode name on later changes', () => {
  const store = storage()
  const game = open(store)
  assert.equal(game.state.ownerName, '')
  const starter = defaultLook('female')
  assert.ok(game.setLook(starter, '   Zoë 李   '))
  assert.equal(open(store).state.ownerName, 'Zoë 李')
  const edited = { ...starter, hair: 'bob' }
  const full = '💅'.repeat(24)
  assert.ok(game.setLook(edited, full))
  const saved = JSON.parse(store.getItem())
  assert.equal(saved.version, 13)
  assert.equal(saved.state.ownerName, full)
  assert.deepEqual(saved.state.look, edited)
  const again = open(store)
  assert.ok(again.setLook(starter))
  assert.equal(again.state.ownerName, full)
  assert.ok(again.setLook(starter, '杏'))
  assert.equal(open(store).state.ownerName, '杏')
  again.reset()
  assert.equal(open(store).state.ownerName, '')
})

test('invalid names and rejected outfits leave both fields and the saved salon unchanged', () => {
  const store = storage()
  const game = open(store)
  const starter = defaultLook('female')
  const edit = { ...starter, apron: false }
  for (const created of [false, true]) {
    if (created) assert.ok(game.setLook(starter, 'Jordan'))
    const state = structuredClone(game.state)
    const before = store.getItem()
    for (const name of ['', '   ', '<Alex', 'Alex>', 'A\u0000B', 'A\nB', '\tAlex', 'A\u007f', 'A\u0085',
      '🚀'.repeat(25), 'x'.repeat(25), null, 123, {}]) {
      assert.equal(game.setLook(edit, name), false)
    }
    assert.equal(game.setLook({ ...edit, wrist: ['watch'] }, 'Charlie'), false)
    if (created) assert.equal(game.setLook(defaultLook('male'), 'Charlie'), false)
    assert.deepEqual(game.state, state)
    assert.equal(store.getItem(), before)
  }
})

test('unnamed version 7 owners default to Alex while unfinished setup keeps the name blank', () => {
  const game = open(null)
  for (const created of [false, true]) {
    if (created) {
      assert.ok(game.setLook(defaultLook('male')))
      assert.equal(game.state.ownerName, 'Alex')
      game.buyFashion('beads')
    }
    const { ownerName, ...state } = game.state
    const store = storage({ version: 7, state })
    const migrated = open(store)
    assert.deepEqual(migrated.state, { ...state, ownerName: created ? 'Alex' : '' })
    assert.ok(migrated.setLook(defaultLook('male'), ' André '))
    assert.equal(open(store).state.ownerName, 'André')
  }
})
