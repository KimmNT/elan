import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'

const december = () => Date.UTC(2026, 11, 16)
const open = (storage = null, clock = december) => new Salon(storage, clock)

test('Linh’s first order pauses time, holds the bill, and pays once at the register', () => {
  const game = open()
  const [linh] = game.state.guests
  assert.equal(linh.name, 'Linh')
  assert.equal(linh.location, 'entrance')
  assert.equal(game.start(linh.id), false)
  assert.ok(game.greet(linh.id))
  assert.equal(linh.station, 0)
  assert.equal(linh.offers[0].design.shade, 'Rose pink')
  assert.ok(game.start(linh.id))
  assert.equal(game.start(linh.id), false)
  game.tick(100)
  assert.equal(game.state.elapsed, 0)
  assert.equal(game.finish(linh.id, NaN), null)
  const bill = game.finish(linh.id, 90)
  assert.equal(bill.total, 29)
  assert.equal(bill.score, 95)
  assert.equal(linh.location, 'till')
  assert.equal(game.finish(linh.id, 90), null)
  assert.equal(game.state.cash, 30)
  assert.equal(game.state.reputation, 0)
  assert.deepEqual(game.checkout(linh.id), bill)
  assert.equal(game.checkout(linh.id), null)
  assert.equal(game.state.cash, 59)
  assert.equal(game.state.reputation, 1)
  assert.deepEqual(game.state.receipts, [bill])
})

test('a freed desk takes the next waiting guest while unpaid bills stay in till order past close', () => {
  const game = open()
  const s = game.state
  game.tick(200)
  assert.equal(s.arrived, 1)
  game.greet(1)
  game.tick(60)
  const [linh, mai, an] = s.guests
  assert.equal(mai.offers[0].design.shade, 'Peach')
  assert.equal(an.offers[0].design.shade, 'Lavender')
  game.greet(mai.id)
  game.greet(an.id)
  assert.deepEqual(s.guests.map(g => g.station), [0, null, null])
  assert.equal(game.start(mai.id), false)
  game.start(linh.id)
  game.finish(linh.id, 100)
  assert.equal(mai.station, 0)
  game.start(mai.id)
  game.finish(mai.id, 100)
  assert.equal(an.station, 0)
  game.tick(500)
  assert.equal(s.phase, 'closing')
  assert.equal(s.missed, 1)
  assert.deepEqual(s.till, [linh.id, mai.id])
  assert.equal(game.checkout(mai.id), null)
  game.checkout(linh.id)
  game.checkout(mai.id)
  game.start(an.id)
  game.finish(an.id, 90)
  game.checkout(an.id)
  assert.equal(s.phase, 'closed')
})

function visit(game, index = 0, quality = 90, designId) {
  const guest = game.state.guests.find(g => g.location === 'entrance')
  assert.ok(game.greet(guest.id))
  assert.ok(game.start(guest.id, index, designId))
  assert.ok(game.finish(guest.id, quality))
  return game.checkout(guest.id)
}

test('Linh’s December consultation has three distinct prices, fit scores and recoverable forecasts', () => {
  for (const [index, name, price, fit, score, stars, forecast] of [
    [0, 'Milk Tea', 20, 100, 95, 5, 6],
    [1, 'Neon Pop', 30, 0, 50, 2, 3],
    [2, 'Snow Paws', 45, 60, 77, 4, 5]
  ]) {
    const game = open()
    assert.equal(game.nextDay(), false)
    visit(game)
    game.closeEarly()
    assert.ok(game.nextDay())
    const [linh] = game.state.guests
    assert.equal(linh.name, 'Linh')
    assert.deepEqual(linh.offers.map(o => o.price), [20, 30, 45])
    const bill = visit(game, index)
    assert.equal(bill.design.name, name)
    assert.deepEqual([bill.price, bill.fit, bill.score, bill.stars], [price, fit, score, stars])
    assert.equal(bill.seasonal, index === 2 ? 10 : 0)
    assert.equal(bill.bonus, index === 2 ? 7 : price / 5)
    game.closeEarly()
    assert.equal(game.state.forecast, forecast)
    game.nextDay()
    assert.equal(game.state.expected, forecast)
    game.closeEarly()
    assert.equal(game.state.forecast, 4)
  }
})

function firstDay(game) {
  for (let i = 0; i < 4; i++) {
    if (i) game.tick(30)
    visit(game)
  }
}

test('upgrades respect reputation and cash, a seasonal indoor display can expire and be replaced', () => {
  let time = december()
  const game = open(null, () => time)
  const s = game.state
  assert.equal(game.buy('decor'), false)
  firstDay(game)
  assert.equal(s.level, 2)
  assert.ok(game.buy('decor'))
  assert.equal(game.buy('decor'), false)
  assert.equal(s.spent, 30)
  assert.equal(s.cash, 116)
  assert.equal(s.display, 'Christmas')
  assert.equal(s.forecast, 7)
  time = Date.UTC(2027, 0, 1)
  game.tick(1)
  assert.equal(s.forecast, 5)
  assert.ok(game.setDisplay(false))
  assert.equal(s.forecast, 6)
  assert.ok(game.setDisplay(true))
  assert.equal(s.forecast, 7)
  game.nextDay()
  assert.equal(s.expected, 7)
  assert.equal(s.spent, 0)
  visit(game)
  assert.equal(s.level, 3)
  game.tick(18)
  assert.equal(s.guests[0].offers[0].service, 'gel')
  assert.equal(visit(game).reputation, 2)
})

function localStore(initial = null) {
  let raw = initial
  return {
    getItem(key) { assert.equal(key, 'elan.salon'); return raw },
    setItem(key, value) { assert.equal(key, 'elan.salon'); raw = value }
  }
}

test('a reload resumes the confirmed order, unpaid bill, or settled receipt as one snapshot', () => {
  const store = localStore()
  const game = open(store)
  game.greet(1)
  game.start(1)
  const midway = open(store)
  assert.deepEqual(midway.state, game.state)
  const bill = midway.finish(1, 96)
  const pending = open(store)
  assert.deepEqual(pending.state.till, [1])
  assert.equal(pending.state.cash, 30)
  assert.deepEqual(pending.checkout(1), bill)
  const paid = open(store)
  assert.deepEqual(paid.state.receipts, [bill])
  assert.equal(paid.checkout(1), null)
  assert.equal(paid.state.cash, 59)
  assert.equal(paid.state.reputation, 1)
  paid.reset()
  assert.deepEqual(open(store).state, open().state)
})

test('lookbook stores a completed design once, and a direct order overrides favorites on reuse', () => {
  const store = localStore()
  const game = open(store)
  assert.equal(game.saveDesign(1), false)
  visit(game)
  assert.ok(game.saveDesign(1))
  assert.equal(game.saveDesign(1), false)
  game.tick(30)
  const other = visit(game, 0, 100, game.state.lookbook[0].id)
  assert.deepEqual([other.fit, other.tip, other.stars], [0, 0, 2])
  assert.ok(game.closeEarly())
  game.nextDay()
  game.closeEarly()
  game.nextDay()
  const again = open(store)
  const [rose] = again.state.lookbook
  assert.equal(rose.shade, 'Rose pink')
  assert.ok(again.greet(21))
  assert.equal(again.start(21, 0, 'not-saved'), false)
  assert.ok(again.start(21, 0, rose.id))
  assert.equal(again.finish(21, 100).fit, 100)
})

test('a technician and the owner reserve different desks and both collect through the same till', () => {
  const store = localStore()
  const game = open(store)
  firstDay(game)
  game.saveDesign(1)
  game.nextDay()
  for (let i = 0; i < 6; i++) {
    if (i) game.tick(20)
    visit(game)
  }
  assert.ok(game.buy('tech'))
  assert.ok(game.buy('desk'))
  assert.ok(game.buy('speed'))
  game.nextDay()
  assert.equal(game.state.expected, 8)
  game.tick(15)
  game.greet(21)
  game.greet(22)
  const [staff, owner] = game.state.guests
  assert.equal(staff.station, 1)
  assert.equal(staff.staff, true)
  assert.equal(staff.remaining, 8)
  assert.equal(owner.station, 0)
  assert.equal(game.finish(staff.id, 100), null)
  assert.ok(game.start(owner.id))
  const cash = game.state.cash
  game.tick(60)
  assert.equal(staff.remaining, 8)
  game.finish(owner.id, 90)
  game.closeEarly()
  game.tick(3)
  const reloaded = open(store)
  assert.equal(reloaded.state.guests[0].remaining, 5)
  reloaded.tick(6)
  assert.equal(reloaded.state.cash, cash)
  assert.deepEqual(reloaded.state.till, [owner.id, staff.id])
  assert.equal(reloaded.checkout(owner.id).staff, false)
  assert.equal(reloaded.checkout(staff.id).staff, true)
  assert.equal(reloaded.state.phase, 'closed')
})

test('legacy purchases and saved colors migrate, corrupt data and blocked storage stay playable', () => {
  const store = localStore(JSON.stringify({
    version: 1, cash: 64, reputation: 12, owned: ['desk', 'decor', 'tech'],
    designs: [{ color: 0, accent: 0 }, { color: 2, accent: 1 }]
  }))
  const game = open(store)
  assert.equal(game.state.cash, 64)
  assert.equal(game.state.level, 5)
  assert.equal(game.state.display, 'Christmas')
  assert.equal(game.state.lookbook[1].name, 'Lavender · Glitter')
  game.greet(1)
  assert.equal(open(store).state.guests[0].station, 1)
  for (const raw of ['{', '{"version":2,"state":{}}', '{"version":1,"cash":-1}']) {
    assert.deepEqual(open(localStore(raw)).state, open().state)
  }
  const blocked = open({getItem(){throw Error()}, setItem(){throw Error()}})
  assert.ok(visit(blocked))
  assert.equal(blocked.save(), false)
})

test('confirming locks the room and seasonal bonuses, later consultations use the new UTC calendar', () => {
  let time = december()
  const game = open(null, () => time)
  visit(game)
  game.closeEarly()
  game.nextDay()
  game.greet(11)
  game.start(11, 2)
  time = Date.UTC(2027, 0, 1)
  game.tick(1)
  const bill = game.finish(11, 100)
  assert.deepEqual([bill.seasonal, bill.bonus], [10, 7])
  game.checkout(11)
  game.tick(20)
  assert.equal(game.state.guests[0].offers[0].bonus, 0)

  time = december()
  const waiting = open(null, () => time)
  visit(waiting)
  waiting.closeEarly()
  waiting.nextDay()
  waiting.greet(11)
  time = Date.UTC(2027, 0, 1)
  waiting.tick(1)
  const seasonal = waiting.state.guests[0].offers[2]
  assert.equal(seasonal.design.name, 'Snow Paws')
  assert.equal(seasonal.price, 35)
  assert.equal(seasonal.seasonal, 0)
})

test('the next matching appointment can use an idle technician after a second guest was seated', () => {
  const store = localStore(JSON.stringify({
    version: 1, cash: 79, reputation: 12, owned: ['tech', 'desk'],
    designs: [{ color: 0, accent: 0 }, { color: 1, accent: 0 }]
  }))
  const game = open(store)
  assert.equal(game.buy('speed'), false)
  assert.equal(game.state.cash, 79)
  game.greet(1)
  game.tick(12)
  game.checkout(1)
  game.tick(48)
  game.greet(2)
  game.greet(3)
  const [mai, an] = game.state.guests
  assert.equal(mai.staff, true)
  assert.equal(an.staff, false)
  game.tick(12)
  assert.equal(an.staff, false)
  game.start(an.id)
  game.finish(an.id, 100)
  game.checkout(mai.id)
  game.checkout(an.id)
  game.closeEarly()
  game.nextDay()
  game.closeEarly()
  game.nextDay()
  game.tick(30)
  game.greet(21)
  game.greet(22)
  const [rose, peach] = game.state.guests
  assert.equal(rose.staff, true)
  assert.equal(peach.staff, false)
  game.tick(12)
  assert.equal(peach.staff, true)
  assert.equal(peach.remaining, 12)
})
