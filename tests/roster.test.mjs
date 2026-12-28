import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { dayOrder } from '../src/game/roster.ts'
import { canPaint } from '../src/content/recipes.ts'
import { people } from '../src/content/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'

const december = () => Date.UTC(2026, 11, 16)
const lily = 0

function localStore(initial = null) {
  let raw = initial
  return {
    getItem() { return raw },
    setItem(_, value) { raw = value },
    get raw() { return raw },
    set raw(value) { raw = value }
  }
}

// A rich salon (legacy version-1 store) so days can be skipped without running short of rent.
function richGame() {
  const store = localStore(JSON.stringify({ version: 1, cash: 9000, reputation: 0, owned: [], designs: [] }))
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return { store, game }
}

function tidy(game) {
  for (const id of [...game.state.dry]) assert.ok(game.care(id))
  for (const spot of [...game.state.dirt]) assert.ok(game.care('dirt' + spot))
}

// Close the current day at once and open the next.
function skipDay(game) {
  tidy(game)
  if (game.state.phase === 'open') game.closeEarly()
  assert.equal(game.state.phase, 'closed')
  assert.ok(game.nextDay())
}

function reload(store) {
  return new Salon(store, december)
}

function edit(store, change) {
  const save = JSON.parse(store.raw)
  change(save.state.stores[0])
  store.raw = JSON.stringify(save)
}

const at = (game, name) => game.state.guests.find(g => g.name === name)

function serve(game, guest) {
  assert.ok(game.greet(guest.id))
  if (!canPaint(guest.offers[0].design, game.state)) assert.ok(game.chooseStyle(guest.id, 'minimal'))
  assert.ok(game.start(guest.id, 0))
  assert.ok(game.finish(guest.id, 90))
  assert.ok(game.checkout(guest.id))
}

// Run the rest of the day with nobody serving, and list every arrival as id -> name.
function runDay(game) {
  const seen = new Map()
  const note = () => {
    for (const g of game.state.guests) seen.set(g.id, g.name)
    for (const r of game.state.receipts) seen.set(r.guestId, r.name)
  }
  note()
  for (let i = 0; i < 4000 && game.state.phase !== 'closed'; i++) {
    game.tick(0.25)
    note()
  }
  return seen
}

const noRepeats = seen => assert.equal(new Set(seen.values()).size, seen.size, [...seen.values()].join(', '))

test('day orders: day one in list order, day two starts Lily and Mia, later days mix everyone', () => {
  assert.deepEqual(dayOrder(1).slice(0, 4), [0, 1, 2, 3])
  assert.deepEqual(dayOrder(2).slice(0, 2), [0, 1])
  const all = people.map((_, i) => i)
  for (let day = 1; day <= 40; day++) assert.deepEqual([...dayOrder(day)].sort((a, b) => a - b), all)
  assert.deepEqual(dayOrder(7), dayOrder(7))
  let men = 0, slots = 0
  for (let day = 3; day <= 30; day++) for (const i of dayOrder(day).slice(0, 8)) { slots++; if (people[i].man) men++ }
  assert.ok(men / slots >= 0.25 && men / slots <= 0.45, 'men share ' + men / slots)
})

test('a new day saves its roster and no name repeats within the day', () => {
  const { store, game } = richGame()
  skipDay(game)
  for (let day = 2; day <= 12; day++) {
    assert.equal(game.state.day, day)
    assert.deepEqual(game.state.roster, dayOrder(day))
    assert.deepEqual(JSON.parse(store.raw).state.stores[0].roster, dayOrder(day))
    noRepeats(runDay(game))
    assert.ok(game.nextDay())
  }
})

test('a legacy day-2 save keeps its first guests and never brings a declined Lily back', () => {
  const { store, game } = richGame()
  skipDay(game)
  const first = at(game, 'Lily')
  assert.ok(game.greet(first.id))
  assert.ok(game.decline(first.id))
  edit(store, s => { delete s.roster; delete s.rosterFrom })
  const loaded = reload(store)
  assert.deepEqual(loaded.state.roster.slice(0, 2), [0, 1])
  assert.equal(loaded.state.declined, 1)
  assert.equal(JSON.parse(store.raw).state.stores[0].rosterFrom, loaded.state.arrived)
  const saved = JSON.parse(store.raw).state.stores[0].roster
  assert.deepEqual(reload(store).state.roster, saved)
  const seen = runDay(loaded)
  assert.ok(![...seen.values()].includes('Lily'))
})

// The first day from 3 on whose shuffled order puts Lily after the first guest but within the day's bookings.
function lilyLater(game) {
  for (let guard = 0; guard < 60; guard++) {
    const at = dayOrder(game.state.day).indexOf(lily)
    if (game.state.day >= 3 && at > 0 && at < game.state.expected) return
    skipDay(game)
  }
  assert.fail('no day with Lily later in the order')
}

test('a legacy day-3+ save keeps a declined Lily in the consumed prefix', () => {
  for (const ending of ['declined', 'timed out']) {
    const { store, game } = richGame()
    skipDay(game)
    lilyLater(game)
    // Old order: Lily was the day's first guest. Rename today's first arrival to her, then let her go.
    const first = game.state.guests[0]
    edit(store, s => { s.guests[0].name = 'Lily'; delete s.roster; delete s.rosterFrom })
    let loaded = reload(store)
    assert.equal(JSON.parse(store.raw).state.stores[0].rosterFrom, loaded.state.arrived)
    if (ending === 'declined') {
      assert.ok(loaded.greet(first.id))
      assert.ok(loaded.decline(first.id))
    } else {
      for (let i = 0; i < 400 && loaded.state.guests.some(g => g.id === first.id); i++) loaded.tick(0.25)
      assert.equal(loaded.state.missed, 1)
    }
    assert.equal(loaded.state.roster[0], lily)
    loaded = reload(store)
    assert.equal(loaded.state.roster[0], lily)
    assert.deepEqual(reload(store).state.roster, loaded.state.roster)
    const seen = runDay(loaded)
    assert.ok(![...seen.entries()].some(([id, name]) => name === 'Lily' && id !== first.id), ending)
  }
})

// The first day from 3 on whose shuffled order does not start with Lily.
function shuffledStart(game) {
  for (let guard = 0; guard < 60; guard++) {
    if (game.state.day >= 3 && dayOrder(game.state.day)[0] !== lily) return
    skipDay(game)
  }
  assert.fail('no shuffled day')
}

test('a roster with an arrived guest moved into the next slot is repaired', () => {
  for (const paid of [false, true]) {
    const { store, game } = richGame()
    skipDay(game)
    shuffledStart(game)
    const first = game.state.guests[0]
    if (paid) serve(game, first)
    edit(store, s => { [s.roster[0], s.roster[1]] = [s.roster[1], s.roster[0]] })
    const loaded = reload(store)
    assert.deepEqual(loaded.state.roster, dayOrder(loaded.state.day))
    assert.deepEqual(reload(store).state.roster, loaded.state.roster)
    noRepeats(runDay(loaded))
  }
})

test('a damaged shuffled roster is repaired without booking a guest twice', () => {
  for (const paid of [false, true]) for (const damage of ['truncated', 'deleted']) {
    const { store, game } = richGame()
    skipDay(game)
    shuffledStart(game)
    if (paid) serve(game, game.state.guests[0])
    edit(store, s => { if (damage === 'deleted') delete s.roster; else s.roster = s.roster.slice(0, 1) })
    const loaded = reload(store)
    assert.equal(loaded.state.roster[0], dayOrder(loaded.state.day)[0], `${damage} ${paid ? 'paid' : 'present'}`)
    assert.deepEqual(reload(store).state.roster, loaded.state.roster)
    noRepeats(runDay(loaded))
  }
})

test('a roster saved as something other than a list is rebuilt without crashing', () => {
  for (const bad of [{}, 42, 'Lily', null]) {
    const { store, game } = richGame()
    skipDay(game)
    shuffledStart(game)
    edit(store, s => { s.roster = bad })
    const loaded = reload(store)
    assert.deepEqual(loaded.state.roster, dayOrder(loaded.state.day), JSON.stringify(bad))
    assert.deepEqual(reload(store).state.roster, loaded.state.roster)
  }
})

function turnAway(game, guest, ending) {
  if (ending === 'declined') {
    assert.ok(game.greet(guest.id))
    assert.ok(game.decline(guest.id))
  } else {
    for (let i = 0; i < 400 && game.state.guests.some(g => g.id === guest.id); i++) game.tick(0.25)
    assert.equal(game.state.missed, 1)
  }
}

test('a guest turned away on a shuffled day stays away when the roster is lost afterwards', () => {
  for (const ending of ['declined', 'timed out']) for (const damage of ['truncated', 'deleted']) {
    const { store, game } = richGame()
    skipDay(game)
    shuffledStart(game)
    const first = game.state.guests[0]
    turnAway(game, first, ending)
    edit(store, s => { if (damage === 'deleted') delete s.roster; else s.roster = s.roster.slice(0, 1) })
    let loaded = reload(store)
    assert.deepEqual(loaded.state.roster, dayOrder(loaded.state.day), `${ending} ${damage}`)
    loaded = reload(store)
    const seen = runDay(loaded)
    assert.ok(![...seen.entries()].some(([id, name]) => name === first.name && id !== first.id), `${first.name} came back`)
  }
})

test('a migrated legacy day keeps its old first guests when its roster is lost later', () => {
  for (const damage of ['truncated', 'deleted']) {
    const { store, game } = richGame()
    skipDay(game)
    lilyLater(game)
    const first = game.state.guests[0]
    edit(store, s => { s.guests[0].name = 'Lily'; delete s.roster; delete s.rosterFrom })
    const migrated = reload(store)
    assert.equal(JSON.parse(store.raw).state.stores[0].rosterFrom, migrated.state.arrived)
    turnAway(migrated, first, 'declined')
    edit(store, s => { if (damage === 'deleted') delete s.roster; else s.roster = s.roster.slice(0, 1) })
    const loaded = reload(store)
    assert.equal(loaded.state.roster[0], lily, damage)
    assert.deepEqual(reload(store).state.roster, loaded.state.roster)
    const seen = runDay(loaded)
    assert.ok(![...seen.entries()].some(([id, name]) => name === 'Lily' && id !== first.id), `Lily came back (${damage})`)
  }
})

test('a legacy day-3+ save whose first guest was already declined keeps Lily in the consumed prefix', () => {
  const { store, game } = richGame()
  skipDay(game)
  lilyLater(game)
  // In the old fixed order the day's first guest was Lily; she was declined before rosters existed, so nothing is left of her.
  turnAway(game, game.state.guests[0], 'declined')
  edit(store, s => { delete s.roster; delete s.rosterFrom })
  const loaded = reload(store)
  assert.equal(loaded.state.roster[0], lily)
  assert.equal(JSON.parse(store.raw).state.stores[0].rosterFrom, 1)
  assert.deepEqual(reload(store).state.roster, loaded.state.roster)
  assert.ok(![...runDay(loaded).values()].includes('Lily'))
})

test('a swapped roster cannot bring back a guest declined earlier the same day', () => {
  for (const ending of ['declined', 'timed out']) {
    const { store, game } = richGame()
    skipDay(game)
    shuffledStart(game)
    const first = game.state.guests[0]
    turnAway(game, first, ending)
    edit(store, s => { [s.roster[0], s.roster[1]] = [s.roster[1], s.roster[0]] })
    const loaded = reload(store)
    assert.deepEqual(loaded.state.roster, dayOrder(loaded.state.day), ending)
    assert.deepEqual(reload(store).state.roster, loaded.state.roster)
    const seen = runDay(loaded)
    assert.ok(![...seen.entries()].some(([id, name]) => name === first.name && id !== first.id), `${first.name} came back`)
  }
})

test('a save booking more than 15 guests in a day is refused', () => {
  const { store, game } = richGame()
  skipDay(game)
  edit(store, s => { s.expected = 17 })
  assert.equal(reload(store).state.day, 1)
})
