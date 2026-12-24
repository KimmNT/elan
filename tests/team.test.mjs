import test from 'node:test'
import assert from 'node:assert/strict'
import { Salon, stationCount } from '../src/game/salon.ts'
import { nextArrival } from '../src/game/team.ts'
import { bills } from '../src/game/studio.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { canPaint } from '../src/content/recipes.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage(saved = {}) {
  let raw = JSON.stringify({ version: 1, cash: 5000, reputation: 20, owned: [], designs: [], ...saved })
  return { getItem: () => raw, setItem: (_, value) => { raw = value } }
}
function open(store = storage()) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female'), 'Alex'))
  return game
}
function expand(game) {
  for (const item of ['desk', 'wing', 'fourth']) assert.ok(game.buy(item))
}
function automate(game) {
  for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
}

test('desk prerequisites, roster limits, unique helpers and manager requirements are enforced before charging', () => {
  const locked = open(storage({ reputation: 7 }))
  for (const role of ['junior', 'senior', 'greeter', 'cashier', 'cleaner']) assert.equal(locked.hire(role), false)
  assert.equal(locked.buy('desk'), false)
  assert.equal(locked.state.spent, 0)
  assert.equal(open(storage({ cash: 74 })).hire('greeter'), false)
  const lower = open(storage({ reputation: 12 }))
  assert.ok(lower.buy('desk'))
  assert.ok(lower.buy('wing'))
  assert.equal(lower.buy('fourth'), false)
  const game = open()
  const s = game.state
  assert.equal(game.hire('unknown'), false)
  assert.equal(game.buy('wing'), false)
  assert.equal(game.buy('fourth'), false)
  assert.equal(game.setManager(true), false)
  assert.ok(game.hire('junior'))
  assert.equal(game.hire('senior'), false)
  assert.ok(game.hire('greeter'))
  assert.equal(game.setManager(true), false)
  assert.ok(game.hire('cashier'))
  assert.ok(game.setManager(true))
  // Manager mode stays on for good once chosen.
  assert.equal(game.setManager(false), false)
  assert.equal(game.setManager(true), false)
  assert.equal(s.team.manager, true)
  assert.ok(game.hire('cleaner'))
  for (const role of ['greeter', 'cashier', 'cleaner']) assert.equal(game.hire(role), false)
  assert.equal(s.spent, 150 + 75 + 90 + 60)
  assert.equal(stationCount(s), 1)
  for (const [index, item] of ['desk', 'wing', 'fourth'].entries()) {
    assert.ok(game.buy(item))
    assert.equal(game.buy(item), false)
    assert.equal(stationCount(s), index + 2)
    assert.ok(game.hire('senior'))
    assert.equal(game.hire('junior'), false)
  }
  assert.deepEqual(s.team.technicians, ['junior', 'senior', 'senior', 'senior'])
  assert.equal(s.spent, 375 + 120 + 180 + 140 + 900)
  assert.equal(s.cash, 5000 - s.spent)
  assert.equal(game.promote(1), false)
  assert.equal(game.promote(-1), false)
  assert.equal(game.promote(0.5), false)
  assert.ok(game.promote(0))
  assert.equal(game.promote(0), false)
  assert.equal(s.spent, 1865)
})

test('version 8 restores a senior, an active job, older payments, an unpaid bill and the next guest ID', () => {
  const game = open(storage({ owned: ['tech', 'senior'] }))
  game.greet(1)
  game.tick(30)
  game.checkout(1)
  game.greet(2)
  game.tick(30)
  game.greet(3)
  game.tick(3)
  const { team, helperTime, arrivalGroup, ...old } = structuredClone(game.state)
  for (const g of old.guests) {
    delete g.technician
    if (g.bill) delete g.bill.technician
  }
  for (const bill of [...old.receipts, ...Object.values(old.history).flat()]) delete bill.technician
  const store = storage({ version: 8, state: old })
  const resumed = open(store)
  const s = resumed.state
  assert.deepEqual(s.team, { technicians: ['senior'], greeter: false, cashier: false, cleaner: false, manager: false })
  assert.deepEqual(s.till, [2])
  assert.equal(s.guests[1].technician, 0)
  assert.equal(s.guests[1].remaining, 10) // a senior's 13 s gel set, 3 s in
  assert.deepEqual(s.history, old.history)
  assert.deepEqual(s.receipts, old.receipts)
  assert.deepEqual(resumed.checkout(2), old.guests[0].bill)
  assert.equal(JSON.parse(store.getItem()).version, 15)
  const again = open(store)
  assert.equal(again.checkout(2), null)
  again.tick(10)
  assert.equal(again.checkout(3).quality, 98)
  assert.equal(bills(again.state).wages, 16 + 3 * 3)
  again.tick(22)
  assert.equal(again.state.guests[0].id, 4)
})

test('four parallel jobs retain distinct assignments across reload and settle by rank in till order', () => {
  const store = storage()
  const game = open(store)
  expand(game)
  // Seat all four before hiring so even the fastest services overlap.
  assert.ok(game.greet(1))
  game.tick(90)
  for (const id of [2, 3, 4]) assert.ok(game.greet(id))
  for (const role of ['junior', 'senior', 'junior', 'senior']) assert.ok(game.hire(role))
  assert.ok(game.delegateAdvice(4, 0))
  assert.equal(game.promote(0), false)
  assert.equal(game.promote(2), false)
  const active = game.state.guests
  assert.deepEqual(active.map(g => g.technician), [0, 1, 2, 3])
  assert.deepEqual(active.map(g => g.remaining), [17, 13, 17, 13])
  assert.equal(new Set(active.map(g => g.station)).size, 4)
  game.tick(5)
  const resumed = open(store)
  assert.deepEqual(resumed.state.guests.map(g => g.remaining), [12, 8, 12, 8])
  resumed.tick(12)
  assert.deepEqual(resumed.state.till, [2, 4, 1, 3])
  const loaded = open(store)
  assert.equal(loaded.checkout(1), null)
  for (const id of [2, 4, 1, 3]) assert.equal(loaded.checkout(id).quality, id % 2 ? 90 : 98)
  assert.deepEqual(loaded.state.receipts.map(b => b.technician), [1, 3, 0, 2])
  const due = bills(loaded.state)
  assert.equal(due.wages, 10 + 2 + 16 + 3 + 10 + 2 + 16 + 3)
  assert.deepEqual([due.water, due.electricity, due.rent], [6, 9, 65])
  assert.ok(loaded.promote(0))
  assert.equal(bills(loaded.state).wages, due.wages + 6 + 1)
})

test('manager mode completes tutorial and expanded shifts through closing, with no repeated IDs or payouts', () => {
  const store = storage()
  let game = open(store)
  expand(game)
  automate(game)
  for (const rank of ['senior', 'junior', 'senior']) assert.ok(game.hire(rank))
  assert.ok(game.buy('decor'))
  const ids = new Set()
  for (const expected of [4, 15, 15]) {
    const s = game.state
    assert.equal(s.expected, expected)
    const openingCash = s.cash
    game.tick(180)
    assert.equal(s.phase, 'closed')
    assert.equal(s.elapsed, 120)
    assert.equal(s.cleanliness, 100)
    assert.equal(s.missed + s.declined, 0)
    assert.equal(s.guests.length + s.till.length, 0)
    assert.equal(s.receipts.length, expected)
    assert.equal(new Set(s.receipts.map(r => r.name)).size, expected)
    for (const receipt of s.receipts) {
      assert.match(receipt.name, /^[A-Z][a-z]+$/)
      assert.equal(ids.has(receipt.guestId), false)
      ids.add(receipt.guestId)
      assert.ok(receipt.staff)
      assert.ok(canPaint(receipt.design, s))
      assert.ok(['Direct', 'Favorite'].includes(receipt.kind))
      assert.equal(game.checkout(receipt.guestId), null)
    }
    if (s.day === 2) assert.equal(s.receipts.find(b => b.name === 'Mia').design.id, 'recipe-minimal')
    assert.equal(s.cash, openingCash + s.receipts.reduce((total, r) => total + r.total, 0))
    assert.equal(s.forecast, 15)
    const due = bills(s)
    assert.equal(due.helpers, 3)
    assert.equal(due.wages, due.technicians.reduce((sum, t) => sum + t.total, 15))
    game = open(store)
    assert.deepEqual(game.state, s)
    assert.ok(game.nextDay())
    assert.equal(game.nextDay(), false)
    assert.equal(game.state.cash, s.cash - due.total)
  }
})

test('helper delays survive reload, pause during painting and restart after the owner takes a payment', () => {
  const store = storage()
  let game = new Salon(store, december)
  assert.equal(game.greet(1), false)
  assert.equal(game.hire('greeter'), false)
  game.tick(10)
  assert.equal(game.state.elapsed, 0)
  game.setLook(defaultLook('female'))
  for (const role of ['greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  game.tick(1)
  assert.equal(game.state.guests[0].location, 'entrance')
  game = open(store)
  game.tick(1)
  assert.equal(game.state.guests[0].location, 'station')
  game.tick(30)
  assert.ok(game.start(1))
  assert.ok(game.finish(1, 95))
  game.tick(3)
  assert.ok(game.start(2))
  game.tick(60)
  assert.equal(game.state.helperTime.cashier, 3)
  assert.ok(game.finish(2, 95))
  assert.deepEqual(game.state.till, [1, 2])
  assert.ok(game.checkout(1))
  // The cleaner has watered what wilted so far and starts on the new spot; the desk plant wilts part way through
  // the sweep, and plants come before the floor, so she turns to it and the spot waits.
  assert.deepEqual(game.state.dry, [])
  game.tick(4)
  assert.deepEqual(game.state.dry, ['deskPot'])
  assert.equal(game.state.dirt.length, 1)
  assert.deepEqual(game.state.till, [2])
  game = open(store)
  game.tick(1)
  assert.equal(game.checkout(2), null)
  assert.deepEqual(game.state.receipts.map(b => b.guestId), [1, 2])
  // After the reload the cleaner keeps going, one chore every few seconds, until plants and floor are clear.
  for (let i = 0; i < 60 && (game.state.dry.length || game.state.dirt.length); i++) game.tick(1)
  assert.deepEqual(game.state.dry, [])
  assert.deepEqual(game.state.dirt, [])
})

test('forecast starts at six and gains two per extra desk, independent of staffing and current bookings', () => {
  const game = open()
  const s = game.state
  assert.equal(s.forecast, 6)
  for (const [i, item] of ['desk', 'wing', 'fourth'].entries()) {
    assert.ok(game.buy(item))
    assert.equal(s.forecast, 8 + i * 2)
    assert.equal(s.expected, 4)
  }
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  assert.equal(s.expected, 12)
  while (!s.dry.length) game.tick(0.5)
  assert.equal(s.forecast, 11)
  assert.ok(game.care(s.dry[0]))
  assert.equal(s.forecast, 12)
})

test('manager mode protects a manual set on reload and runs without a cleaner after the owner finishes', () => {
  const store = storage()
  let game = open(store)
  assert.ok(game.greet(1))
  assert.ok(game.start(1))
  assert.ok(game.setShade(1, '#325488'))
  for (const role of ['greeter', 'junior', 'cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  game = open(store)
  game.tick(120)
  assert.equal(game.state.elapsed, 0)
  assert.equal(game.state.guests[0].staff, false)
  assert.equal(game.finish(1, 100).design.color, '#325488')
  game.tick(150)
  assert.equal(game.state.phase, 'closed')
  assert.deepEqual(game.state.receipts.map(b => b.staff), [false, true, true, true])
  // Nobody waters without a cleaner: every plant the salon shows has wilted by closing.
  assert.equal(game.state.dry.length, 8)
  assert.equal(game.state.dirt.length, 2)
  assert.ok(game.nextDay())
  game.tick(180)
  assert.equal(game.state.phase, 'closed')
  assert.equal(game.state.receipts.length, game.state.expected)
  assert.equal(game.state.receipts[0].kind, 'Favorite')
  assert.equal(game.state.receipts[1].design.id, 'recipe-minimal')
})

test('version 9 rejects conflicting employee assignments, impossible desks and unsupported automation', () => {
  const game = open()
  assert.ok(game.buy('desk'))
  assert.ok(game.hire('junior'))
  assert.ok(game.hire('senior'))
  assert.ok(game.greet(1))
  game.tick(30)
  assert.ok(game.greet(2))
  game.tick(60)
  assert.ok(game.greet(3))
  assert.ok(game.greet(4))
  assert.ok(game.delegateAdvice(4, 0))
  const state = game.state
  for (const corrupt of [
    s => { s.guests[3].technician = s.guests[2].technician },
    s => { s.guests[3].station = 3 },
    s => { s.team.technicians.push('junior') },
    s => { s.team.manager = true },
    s => { s.helperTime.greeter = -1 }
  ]) {
    const copy = structuredClone(state)
    corrupt(copy)
    const loaded = new Salon(storage({ version: 9, state: copy }), december)
    assert.equal(loaded.state.look, null)
    assert.equal(loaded.state.cash, 30)
  }
})

test('a natural manager shift keeps even the four fastest technicians busy together and saves each arrival boundary', () => {
  const store = storage()
  let game = open(store)
  expand(game)
  assert.ok(game.buy('speed'))
  assert.ok(game.buy('decor'))
  for (const role of ['senior', 'senior', 'senior', 'senior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  assert.equal(nextArrival(game.state), 30)
  game.tick(150)
  assert.ok(game.nextDay())
  assert.equal(game.state.expected, 15)
  assert.equal(nextArrival(game.state), 1)
  game.tick(2.5)
  assert.ok(game.save())
  game = open(store)
  assert.equal(nextArrival(game.state), 3)
  game.tick(1.5)
  assert.deepEqual(game.state.guests.map(g => g.technician), [0, 1, 2, 3])
  assert.ok(game.state.guests.every(g => g.location === 'station' && g.remaining > 0))
  assert.equal(nextArrival(game.state), 30)
  game.tick(28)
  assert.equal(game.state.arrived, 7)
  assert.equal(nextArrival(game.state), 33)
  game.tick(60)
  assert.equal(game.state.arrived, 15)
  assert.equal(nextArrival(game.state), 120)
  game.tick(50)
  assert.equal(game.state.phase, 'closed')
  assert.equal(game.state.receipts.length, 15)
  assert.equal(new Set(game.state.receipts.map(b => b.technician)).size, 4)
})

test('a migrated two-desk shift stays evenly spaced through expansion and adopts groups only on reopening', () => {
  const prior = open(storage({ owned: ['desk'] }))
  prior.closeEarly()
  prior.nextDay()
  const { team, helperTime, arrivalGroup, ...old } = structuredClone(prior.state)
  old.elapsed = 9
  const store = storage({ version: 8, state: old })
  const game = open(store)
  assert.equal(game.state.expected, 8)
  assert.equal(nextArrival(game.state), 15)
  assert.ok(game.buy('wing'))
  assert.equal(nextArrival(game.state), 15)
  const resumed = open(store)
  resumed.tick(6)
  assert.equal(resumed.state.arrived, 2)
  assert.equal(nextArrival(resumed.state), 30)
  // Water what has wilted so far, so the closing cleanliness keeps tomorrow's bookings full.
  for (const id of [...resumed.state.dry]) assert.ok(resumed.care(id))
  resumed.closeEarly()
  assert.ok(resumed.nextDay())
  assert.equal(resumed.state.arrivalGroup, 3)
  assert.equal(nextArrival(resumed.state), 1)
  resumed.tick(2)
  assert.equal(resumed.state.arrived, 3)
  assert.equal(nextArrival(resumed.state), 30)
})
