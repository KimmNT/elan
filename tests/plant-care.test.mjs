import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { floorSpots, wiltShare } from '../src/content/home.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { canPaint } from '../src/content/recipes.ts'
import { bills } from '../src/game/studio.ts'

const december = () => Date.UTC(2026, 11, 16)
function open(storage = null) {
  const game = new Salon(storage, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  // Day one's first guest holds the clock until she is greeted; here she waits like anyone else, so the shift runs.
  for (const guest of game.state.guests) if (guest.patience < 0) guest.patience = 65
  return game
}
function localStore(initial = null) {
  let raw = initial
  return { getItem: () => raw, setItem: (_key, value) => { raw = value } }
}
// The plants a one-desk salon shows without décor.
const starter = ['plant', 'window', 'benchPot', 'tillPot', 'shelfPot', 'cabinetPot', 'counterPot', 'deskPot']

/** Run the open shift in small steps, noting when each plant wilts. */
function wilting(game, until = game.state.duration) {
  const times = {}
  while (game.state.phase === 'open' && game.state.elapsed < until) {
    game.tick(0.25)
    for (const id of game.state.dry) times[id] ??= game.state.elapsed
  }
  return times
}

test('every plant the salon shows wilts once, each at its own time through the shift', () => {
  const game = open()
  assert.deepEqual(game.state.dry, [])
  const times = wilting(game)
  assert.deepEqual(Object.keys(times).sort(), [...starter].sort())
  const sorted = Object.values(times).sort((a, b) => a - b)
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i] - sorted[i - 1] > 1, `two plants wilt together at ${sorted[i]}`)
  assert.ok(sorted[0] > 0.05 * game.state.duration, 'the first plant waits a little after opening')
  assert.ok(sorted.at(-1) < 0.9 * game.state.duration, 'the last plant wilts before closing')
})

test('mid-shift only some plants are thirsty', () => {
  const game = open()
  wilting(game, game.state.duration / 2)
  assert.ok(game.state.dry.length >= 1 && game.state.dry.length < starter.length, `dry at midday: ${game.state.dry}`)
})

test('watering takes a plant off the list and keeps it fresh for the rest of the day; a fresh plant needs nothing', () => {
  const game = open()
  assert.equal(game.care('window'), false)
  while (!game.state.dry.includes('window')) game.tick(0.25)
  assert.ok(game.care('window'))
  assert.equal(game.state.dry.includes('window'), false)
  assert.equal(game.care('window'), false)
  wilting(game)
  assert.equal(game.state.dry.includes('window'), false, 'the window plant wilted twice in a day')
})

test('cleanliness counts 25 for every dry plant and 15 for every dirty spot, never below 0', () => {
  const game = open()
  while (game.state.dry.length < 2) game.tick(0.25)
  game.tick(0.01)
  assert.equal(game.state.cleanliness, 100 - 25 * game.state.dry.length - 15 * game.state.dirt.length)
  wilting(game)
  assert.equal(game.state.dry.length, starter.length)
  assert.equal(game.state.cleanliness, 0)
})

test('a plant the salon does not show never wilts; the second, third and fourth desk plants come with their desks', () => {
  const plain = open()
  wilting(plain)
  for (const id of ['secondPot', 'thirdPot', 'fourthPot', 'arrangement']) assert.equal(plain.state.dry.includes(id), false, id)
  const wing = open()
  wing.state.owned.push('desk', 'wing')
  wilting(wing)
  for (const id of ['secondPot', 'thirdPot']) assert.ok(wing.state.dry.includes(id), id)
  assert.equal(wing.state.dry.includes('fourthPot'), false)
})

test('the wilt times are the same after a reload and change from day to day', () => {
  const steady = wilting(open())
  const store = localStore()
  const first = open(store)
  const before = wilting(first, first.state.duration / 3)
  const after = wilting(open(store))
  assert.deepEqual({ ...after, ...before }, steady)
  assert.notDeepEqual(starter.map(id => wiltShare(1, id)), starter.map(id => wiltShare(2, id)))
})

test('eight dirty spots over the floor, and two more in the wing', () => {
  assert.equal(floorSpots(1).length, 8)
  assert.equal(floorSpots(2).length, 8)
  assert.equal(floorSpots(3).length, 10)
  const game = open()
  game.state.dirt = [0, 1, 2, 3, 4, 5, 6]
  const [lily] = game.state.guests
  assert.ok(game.greet(lily.id))
  assert.ok(game.start(lily.id))
  assert.ok(game.finish(lily.id, 95))
  game.checkout(lily.id)
  assert.equal(game.state.dirt.length, 8)
  assert.ok(game.care('dirt7') || game.care('dirt' + game.state.dirt.at(-1)))
})

test('the cleaner waters the plant that has been dry longest first', () => {
  const game = open()
  game.state.team.cleaner = true
  game.state.dry = ['tillPot', 'window']
  while (game.state.dry.includes('tillPot')) game.tick(0.25)
  assert.ok(game.state.dry.includes('window'))
  assert.ok(game.state.watered.includes('tillPot'))
})

test('an older save reads its dry tall plant as the one dry plant', () => {
  const game = open()
  game.tick(10)
  const { dry, watered, ...state } = structuredClone(game.state)
  const loaded = open(localStore(JSON.stringify({ version: 14, state: { ...state, dry: true, watered: ['window'] } })))
  assert.deepEqual(loaded.state.dry, ['plant'])
  assert.equal(loaded.state.watered.includes('plant'), false)
  const fresh = open(localStore(JSON.stringify({ version: 14, state: { ...state, dry: false, watered: [] } })))
  assert.deepEqual(fresh.state.dry, [])
})

/** A one-desk salon with the flower collection, no guests and every plant but the display already watered. */
function quiet(store = null) {
  const game = open(store)
  const s = game.state
  s.owned.push('decor')
  s.team.cleaner = true
  s.guests = []
  s.till = []
  s.dirt = []
  s.dry = []
  s.watered = [...starter]
  return game
}

test('putting a dry display away while closing lets the salon close, and the cleaner starts her next chore afresh', () => {
  const game = quiet()
  const s = game.state
  assert.ok(game.equip('decor', true))
  s.dry = ['arrangement']
  assert.ok(game.closeEarly())
  assert.equal(s.phase, 'closing')
  assert.ok(game.equip('decor', false))
  assert.deepEqual(s.dry, [])
  assert.equal(s.phase, 'closed')

  const busy = quiet()
  const b = busy.state
  assert.ok(busy.equip('decor', true))
  b.dry = ['arrangement']
  b.dirt = [3]
  busy.tick(3.9)
  assert.ok(b.helperTime.cleaner > 3.8)
  assert.ok(busy.equip('decor', false))
  assert.equal(b.helperTime.cleaner, 0)
  busy.tick(0.1)
  assert.deepEqual(b.dirt, [3], 'the spot takes the cleaner her full time')
})

test('a plant shown after its time wilts and is watered the same with one long tick or many short ones', () => {
  const run = steps => {
    const game = quiet()
    const s = game.state
    s.day = 5
    s.elapsed = 15
    assert.ok(wiltShare(5, 'arrangement') * s.duration < 15)
    assert.ok(game.equip('decor', true))
    for (const step of steps) game.tick(step)
    return { elapsed: s.elapsed, dry: s.dry, watered: s.watered.includes('arrangement'), cleaner: s.helperTime.cleaner }
  }
  const long = run([5])
  const short = run(Array(50).fill(0.1))
  assert.equal(long.watered, true, 'the cleaner reached the overdue display within the long tick')
  assert.deepEqual(long.dry, short.dry)
  assert.equal(long.watered, short.watered)
  assert.ok(Math.abs(long.elapsed - short.elapsed) < 1e-6)
})

test('footprints move through the day\'s order even when every mark is swept straight away, across a reload', () => {
  const store = localStore()
  let game = open(store)
  game.state.guests = []
  game.state.cash = 5000
  game.closeEarly()
  game.tick(1)
  assert.equal(game.state.phase, 'closed')
  assert.ok(game.nextDay())
  const marks = []
  const serve = () => {
    const guest = game.state.guests.find(g => g.location === 'entrance')
    if (!guest) return game.tick(1)
    assert.ok(game.greet(guest.id))
    if (!canPaint(guest.offers[0].design, game.state)) assert.ok(game.chooseStyle(guest.id, 'minimal'))
    assert.ok(game.start(guest.id, 0))
    assert.ok(game.finish(guest.id, 90))
    assert.ok(game.checkout(guest.id))
    for (const spot of [...game.state.dirt]) {
      marks.push(spot)
      assert.ok(game.care('dirt' + spot))
    }
  }
  while (marks.length < 2 && game.state.phase === 'open') serve()
  game = open(store)
  while (game.state.phase === 'open') serve()
  assert.ok(marks.length >= 3, `only ${marks.length} marks`)
  assert.equal(new Set(marks).size, marks.length, `marks ${marks} repeat a spot`)
})

function fundedSalon() {
  const store = localStore(JSON.stringify({ version: 1, cash: 5000, reputation: 8, owned: [], designs: [] }))
  const game = open(store)
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  return { game, store }
}

function payGuest(game, id) {
  assert.ok(game.greet(id))
  const guest = game.state.guests.find(g => g.id === id)
  let choice = guest.offers.findIndex(offer => canPaint(offer.design, game.state))
  if (choice < 0) {
    assert.ok(game.chooseStyle(id, 'minimal'))
    choice = 0
  }
  assert.ok(game.start(id, choice))
  assert.ok(game.finish(id, 95))
  assert.ok(game.checkout(id))
}

function fiveWorkdays(cleaner, reopen) {
  let { game, store } = fundedSalon()
  if (cleaner) assert.ok(game.hire('cleaner'))
  const workdays = []
  for (let day = 0; day < 5; day++) {
    const plants = new Set()
    const marks = []
    while (game.state.phase === 'open') {
      const guest = game.state.guests.find(g => g.location === 'entrance')
      if (guest && marks.length < 5) {
        payGuest(game, guest.id)
        marks.push(game.state.dirt.length)
        for (const spot of [...game.state.dirt]) assert.ok(game.care('dirt' + spot))
        if (reopen && marks.length === 2) game = open(store)
      }
      game.tick(0.25)
      for (const pot of [...game.state.dry]) {
        plants.add(pot)
        assert.ok(game.care(pot))
      }
    }
    assert.equal(game.state.phase, 'closed')
    workdays.push({ plants: [...plants].sort(), marks })
    assert.ok(game.nextDay())
  }
  return workdays
}

test('a hired cleaner reduces new plant care and footprint chores by 20% over five days, including after reload', () => {
  const baseline = fiveWorkdays(false, false)
  for (const day of baseline) {
    assert.deepEqual(day.plants, [...starter].sort())
    assert.deepEqual(day.marks, [1, 0, 1, 0, 1])
  }
  const staffed = fiveWorkdays(true, false)
  assert.deepEqual({
    plants: staffed.reduce((total, day) => total + day.plants.length, 0),
    footprints: staffed.flatMap(day => day.marks).reduce((total, marks) => total + marks, 0),
  }, { plants: 32, footprints: 12 })
  assert.ok(new Set(staffed.map(day => day.plants.join(','))).size > 1, 'the spared plants rotate')
  assert.ok(new Set(staffed.map(day => day.marks.join(','))).size > 1, 'the spared footprint opportunities rotate')
  assert.deepEqual(fiveWorkdays(true, true), staffed)
})

test('hiring preserves outstanding chores across reload, with four seconds per chore and five coins in daily wages', () => {
  const { game, store } = fundedSalon()
  const [guest] = game.state.guests
  payGuest(game, guest.id)
  const [spot] = game.state.dirt
  assert.notEqual(spot, undefined)
  for (let frame = 0; !game.state.dry.length && frame < 4 * game.state.duration; frame++) game.tick(0.25)
  const [plant] = game.state.dry
  assert.ok(plant)
  const wages = bills(game.state).wages
  assert.ok(game.hire('cleaner'))
  assert.ok(game.closeEarly())
  const loaded = open(store)
  assert.deepEqual(loaded.state.dry, [plant])
  assert.deepEqual(loaded.state.dirt, [spot])
  assert.equal(bills(loaded.state).wages, wages + 5)
  loaded.tick(3.75)
  assert.ok(loaded.state.dry.includes(plant))
  const resumed = open(store)
  resumed.tick(0.25)
  assert.equal(resumed.state.dry.includes(plant), false)
  resumed.tick(3.75)
  assert.ok(resumed.state.dirt.includes(spot))
  resumed.tick(0.25)
  assert.equal(resumed.state.dirt.includes(spot), false)
  assert.equal(resumed.state.phase, 'closed')
})
