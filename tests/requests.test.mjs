import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { people, recommendations } from '../src/content/salon.ts'
import { recipes } from '../src/content/recipes.ts'

// 16 December 2026 falls in the Opening Day week, whose trending sets are Minimalist, Lip Gloss and Classic French.
const december = () => Date.UTC(2026, 11, 16)

function localStore(initial = null) {
  let raw = initial
  return {
    getItem(key) { assert.equal(key, 'elan.salon'); return raw },
    setItem(key, value) { assert.equal(key, 'elan.salon'); raw = value }
  }
}

function open(store = null) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}

const funded = (extra = {}) =>
  localStore(JSON.stringify({ version: 1, cash: 500, reputation: 0, owned: [], designs: [], ...extra }))

function arrival(game, id) {
  for (let i = 0; i < 400 && !game.state.guests.some(g => g.id === id); i++) game.tick(1)
  const guest = game.state.guests.find(g => g.id === id)
  assert.ok(guest, 'guest ' + id + ' arrives')
  return guest
}

function serve(game, id) {
  arrival(game, id)
  assert.ok(game.greet(id))
  assert.ok(game.start(id))
  assert.ok(game.finish(id, 100))
  return game.checkout(id)
}

function tidy(game) {
  for (const id of [...game.state.dry]) assert.ok(game.care(id))
  for (const spot of [...game.state.dirt]) assert.ok(game.care('dirt' + spot))
}

// A quiet first day: close before anyone is served and open day 2.
function skipToDayTwo(game) {
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  assert.equal(game.state.day, 2)
}

test('the second guest of day 2 dreams of a set the starter kit cannot make, and declining costs nothing', () => {
  const store = funded()
  const game = open(store)
  skipToDayTwo(game)
  const s = game.state
  assert.ok(game.greet(11))
  assert.ok(game.decline(11))
  const mia = arrival(game, 12)
  assert.equal(mia.name, 'Mia')
  assert.ok(game.greet(12))
  assert.equal(mia.offers[0].design.id, 'recipe-aura')
  assert.equal(game.start(12), false)
  const { cash, reputation } = s
  assert.ok(game.decline(12))
  assert.equal(game.decline(12), false)
  assert.equal(s.declined, 2)
  assert.equal(s.cash, cash)
  assert.equal(s.reputation, reputation)
  assert.equal(s.guests.some(g => g.id === 12), false)
  assert.equal(s.guests.length + s.receipts.length + s.missed + s.declined, s.arrived)
  assert.equal(open(store).state.declined, 2)
})

test('buying the missing supplies lets the owner paint the dream request', () => {
  const game = open(funded())
  skipToDayTwo(game)
  assert.ok(game.greet(11))
  assert.ok(game.decline(11))
  arrival(game, 12)
  assert.ok(game.greet(12))
  assert.equal(game.start(12), false)
  assert.ok(game.buySupply('mist'))
  assert.ok(game.buySupply('sponge'))
  assert.ok(game.start(12))
  assert.ok(game.finish(12, 100))
  const bill = game.checkout(12)
  assert.equal(bill.design.id, 'recipe-aura')
  assert.equal(bill.art, 15)
})

test('a technician leaves requests the salon cannot make to the owner and takes the next one', () => {
  const game = open(funded({ reputation: 8, owned: ['tech'] }))
  skipToDayTwo(game)
  const s = game.state
  assert.ok(game.greet(11))
  assert.ok(game.decline(11))
  arrival(game, 12)
  assert.ok(game.greet(12))
  const mia = s.guests.find(g => g.id === 12)
  assert.equal(mia.location, 'station')
  assert.equal(mia.staff, false)
  assert.equal(mia.order, null)
  arrival(game, 13)
  assert.ok(game.greet(13))
  assert.equal(s.guests.find(g => g.id === 13).location, 'wait')
  assert.ok(game.decline(12))
  const annie = s.guests.find(g => g.id === 13)
  assert.equal(annie.location, 'station')
  assert.equal(annie.staff, true)
})

test('a trending request pays the trend premium through checkout', () => {
  const game = open(funded())
  for (const id of [1, 2, 3, 4]) serve(game, id)
  tidy(game)
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  assert.ok(game.state.expected >= 5)
  for (const id of [11, 12, 13, 14]) {
    arrival(game, id)
    assert.ok(game.greet(id))
    assert.ok(game.decline(id))
  }
  const violet = arrival(game, 15)
  assert.ok(game.greet(15))
  const offer = violet.offers[0]
  assert.equal(offer.design.id, 'recipe-lip')
  assert.equal(offer.design.event, 'Opening Day')
  assert.equal(offer.seasonal, 10)
  assert.equal(offer.price, offer.base + 15 + 10)
  assert.ok(game.start(15))
  game.finish(15, 100)
  assert.equal(game.checkout(15).seasonal, 10)
})

test('brush handles respect level and cash, switch freely and survive a reload', () => {
  const store = funded()
  const game = open(store)
  const s = game.state
  assert.equal(s.handle, 'monogram')
  assert.equal(game.buyHandle('cat'), false)
  assert.equal(game.buyHandle('nope'), false)
  assert.equal(game.useHandle('bonsai'), false)
  assert.ok(game.buyHandle('bonsai'))
  assert.equal(game.buyHandle('bonsai'), false)
  assert.equal(s.cash, 480)
  assert.equal(s.handle, 'bonsai')
  assert.ok(game.useHandle('monogram'))
  const again = open(store).state
  assert.deepEqual(again.handles, ['bonsai'])
  assert.equal(again.handle, 'monogram')
})

test('a version 7 salon opens with no declines and the free monogram, then saves as version 10', () => {
  const game = open(funded())
  const { declined, handles, handle, ...state } = structuredClone(game.state)
  const store = localStore(JSON.stringify({ version: 7, state }))
  const migrated = open(store)
  assert.equal(migrated.state.declined, 0)
  assert.deepEqual(migrated.state.handles, [])
  assert.equal(migrated.state.handle, 'monogram')
  assert.equal(migrated.state.cash, state.cash)
  assert.ok(migrated.save())
  assert.equal(JSON.parse(store.getItem('elan.salon')).version, 16)
})

test('a save using a handle it never bought is rejected rather than trusted', () => {
  const game = open(funded())
  const state = { ...structuredClone(game.state), handle: 'leaf' }
  const loaded = open(localStore(JSON.stringify({ version: 8, state }))).state
  assert.equal(loaded.handle, 'monogram')
  assert.equal(loaded.cash, 30)
})

test('every profile asks for real styles and gets three distinct recommendations', () => {
  assert.equal(people.length, 23)
  assert.equal(people.filter(p => p.man).length, 8)
  assert.deepEqual(people.slice(0, 15).map(p => p.man), Array(15).fill(false))
  for (const p of people) {
    assert.equal(p.styles.length, 4)
    for (const id of p.styles) assert.ok(recipes.some(r => r.id === id), p.name + ' ' + id)
    for (const event of ['Christmas', 'Halloween', 'Rainy season']) {
      const picks = recommendations(p.favorites, event)
      assert.equal(new Set(picks.map(d => d.id)).size, 3)
      assert.equal(picks[0].id, p.favorite.id, p.name + ' gets their own signature set first')
    }
  }
  assert.equal(new Set(people.map(p => p.name)).size, 23)
  assert.equal(new Set(people.map(p => p.favorite.id)).size, 23)
})
