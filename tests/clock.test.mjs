import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { atMidnight, clockMinutes, clockText } from '../src/game/clock.ts'
import { reportOf } from '../src/game/report.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  return { getItem: () => raw, setItem: (_, next) => { raw = next }, get raw() { return raw } }
}
function open(store = storage()) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}
const dayFields = ['morning', 'stoppedAt', 'afterHours', 'bedtime', 'report']
/** The salon's save rewritten as a version 12 save, without this plan's fields. */
function asV12(store) {
  const save = { version: 12, state: structuredClone(new Salon(store, december).state) }
  for (const key of dayFields) delete save.state[key]
  return storage(save)
}
/** A save with its state changed by `edit`, at the current version. */
function edited(store, edit) {
  const save = JSON.parse(store.raw)
  edit(save.state.stores[0], save.state.clock, save.state)
  return storage(save)
}
const closing = () => {
  const store = storage()
  const game = open(store)
  assert.ok(game.greet(game.state.guests[0].id))
  assert.ok(game.closeEarly())
  assert.equal(game.state.phase, 'closing')
  return { game, store }
}
const closed = () => {
  const store = storage()
  const game = open(store)
  assert.ok(game.closeEarly()) // Lily still at the door: she is missed and the salon closes
  assert.equal(game.state.phase, 'closed')
  return { game, store }
}

test('clock minutes in each part of the day', () => {
  const base = { phase: 'morning', morning: 0, elapsed: 0, duration: 120, stoppedAt: 1020, afterHours: 0 }
  assert.equal(clockMinutes(base), 420)
  assert.equal(clockMinutes({ ...base, morning: 120 / 3.5 }), 540)
  assert.equal(clockMinutes({ ...base, phase: 'open' }), 540)
  assert.equal(clockMinutes({ ...base, phase: 'open', elapsed: 60 }), 780)
  assert.equal(clockMinutes({ ...base, phase: 'closing' }), 1020)
  assert.equal(clockMinutes({ ...base, phase: 'closed', afterHours: 60 }), 1230)
  assert.equal(clockMinutes({ ...base, phase: 'closed', afterHours: 1000 }), 1440)
  assert.equal(clockText(1230.9), '20:30')
  assert.equal(clockText(420), '07:00')
})

test('close early at 11:00 keeps the after-hours clock from 11:00', () => {
  const s = { phase: 'closing', morning: 0, elapsed: 60, duration: 120, stoppedAt: 660, afterHours: 10 }
  assert.equal(clockMinutes(s), 695)
})

test('version 12 saves load with the new day fields', () => {
  const opened = storage()
  const game = open(opened)
  const fixtures = [['open', opened, game], ['closing', ...Object.values(closing()).reverse()]]
  const fresh = edited(opened, (_, __, owner) => { owner.look = null; owner.ownerName = '' }) // the creator not finished yet
  fixtures.push(['no look', fresh, game])
  for (const [name, store, before] of fixtures) {
    const old = asV12(store)
    const s = new Salon(old, december).state
    assert.equal(s.morning, 0, name)
    assert.equal(s.afterHours, 0, name)
    assert.equal(s.bedtime, 1320, name)
    assert.equal(s.report, null, name)
    if (name === 'closing') assert.equal(s.stoppedAt, 1020, name)
    assert.equal(s.day, before.state.day, name)
    assert.equal(s.cash, before.state.cash, name)
    assert.equal(s.guests.length, before.state.guests.length, name)
  }
})

test('a closed version 12 save gets its report on load', () => {
  const { game, store } = closed()
  const s = new Salon(asV12(store), december).state
  assert.equal(s.phase, 'closed')
  assert.equal(s.stoppedAt, 1020)
  assert.ok(s.report)
  assert.equal(s.report.day, game.state.day)
  assert.deepEqual(s.report.receipts, game.state.receipts)
  assert.equal(s.report.missed, 1)
  assert.equal(s.report.unread, true)
})

test('a morning save with no arrivals loads and stays empty; arrived 0 is refused outside the morning', () => {
  const { store } = closed()
  const morning = (st, clock) => {
    Object.assign(st, { phase: 'morning', arrived: 0, missed: 0, guests: [], till: [], receipts: [] })
    clock.elapsed = 0
  }
  const loaded = new Salon(edited(store, morning), december)
  assert.equal(loaded.state.phase, 'morning')
  assert.equal(loaded.state.guests.length, 0, 'the constructor must not seat a guest in the morning')
  assert.equal(loaded.state.arrived, 0)
  const refused = new Salon(edited(store, (st, clock) => { morning(st, clock); st.phase = 'open' }), december)
  assert.equal(refused.state.look, null, 'an open day with no arrivals is refused and the game starts fresh')
  const late = new Salon(edited(store, (st, clock) => { morning(st, clock); clock.elapsed = 5 }), december)
  assert.equal(late.state.look, null, 'a morning has no shift time yet')
})

test('a damaged report is dropped without losing the salon', () => {
  const { game, store } = closed()
  for (const damage of [r => { r.receipts = [null] }, r => { r.substitutes = [null] }]) {
    const s = new Salon(edited(store, st => { st.report = reportOf(game.state); damage(st.report) }), december).state
    assert.equal(s.day, game.state.day)
    assert.equal(s.cash, game.state.cash)
    assert.ok(s.look, 'the salon was kept')
    assert.ok(s.report, 'a closed salon rebuilds its report')
    assert.deepEqual(s.report.receipts, s.receipts)
    assert.deepEqual(s.report.substitutes, s.substitutes)
    assert.doesNotThrow(() => reportOf(s))
  }
  const { store: busy } = closing()
  const s = new Salon(edited(busy, st => { st.report = { day: 1, receipts: [null], unread: true } }), december).state
  assert.equal(s.report, null, 'a salon still finishing up has no report yet')
  assert.equal(s.phase, 'closing')
})

const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-6, `${label ?? ''} ${actual} ≈ ${expected}`)
/** A day-two salon with plenty of cash, open with its first guest. */
function dayTwo(manager = false) {
  const store = storage({ version: 1, cash: 5000, reputation: 20, owned: [], designs: [] })
  const game = open(store)
  if (manager) {
    for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
    assert.ok(game.setManager(true))
  }
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  assert.equal(game.state.day, 2)
  return { game, store }
}
/** The same save at 07:00 on its day, before élan opens. */
const asMorning = store => edited(store, (st, clock) => {
  Object.assign(st, { phase: 'morning', arrived: 0, guests: [], till: [], receipts: [], missed: 0, declined: 0, substitutes: [] })
  Object.assign(clock, { morning: 0, elapsed: 0 })
})

test('the morning opens at 09:00 with one first guest', () => {
  const { store } = dayTwo()
  const morning = asMorning(store)
  const game = new Salon(morning, december)
  game.tick(10)
  assert.equal(game.state.phase, 'morning')
  assert.equal(game.state.guests.length, 0)
  near(clockMinutes(game.state), 455)
  game.tick(25) // crosses 09:00 by a few seconds
  assert.equal(game.state.phase, 'open')
  assert.equal(game.state.arrived, 1)
  assert.equal(game.state.guests.length, 1)
  const late = edited(asMorning(store), (_, clock) => { clock.morning = 34 }) // 08:59, from the day-two save before it opened
  const reloaded = new Salon(late, december)
  assert.equal(reloaded.state.guests.length, 0)
  reloaded.tick(1)
  assert.equal(reloaded.state.phase, 'open')
  assert.equal(reloaded.state.guests.length, 1)
})

test('one long frame from the morning runs the whole day to midnight', () => {
  const { store } = dayTwo(true)
  const whole = new Salon(asMorning(store), december)
  whole.tick(100000)
  assert.equal(whole.state.phase, 'closed')
  assert.equal(whole.state.stoppedAt, 1020)
  assert.equal(clockMinutes(whole.state), 1440)
  near(whole.state.afterHours, 420 / 3.5, 'after hours')
  assert.ok(whole.state.receipts.length > 0, 'the staff worked the day')
  // Step through the same day: after 17:00 each second counts once on the evening clock, staff working or not.
  const stepped = new Salon(asMorning(store), december)
  const s = stepped.state
  while (s.phase === 'morning' || s.phase === 'open') stepped.tick(0.5)
  const before = s.afterHours
  stepped.tick(10)
  near(s.afterHours - before, 10, 'ten evening seconds')
  near(clockMinutes(s), 1020 + s.afterHours * 3.5)
})

test('the after-hours clock runs while closing and closed, even with nothing to do, and stops at midnight', () => {
  const { game, store } = dayTwo()
  game.tick(15) // 10:00
  assert.ok(game.closeEarly())
  const s = game.state
  assert.equal(s.stoppedAt, 600)
  assert.equal(s.phase, 'closed')
  game.tick(1)
  near(s.afterHours, 1)
  near(clockMinutes(s), 603.5)
  assert.equal(atMidnight(s), false)
  game.tick(5000)
  assert.equal(clockMinutes(s), 1440)
  assert.equal(atMidnight(s), true)
  const saved = JSON.parse(store.raw).state
  assert.equal(clockMinutes({ ...saved.clock, phase: saved.stores[0].phase }), 1440, 'the cutoff is saved in the same tick')
  game.tick(60)
  assert.equal(clockMinutes(s), 1440)
})
