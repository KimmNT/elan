import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { bills } from '../src/game/studio.ts'
import { daySummary } from '../src/game/report.ts'
import { clockMinutes } from '../src/game/clock.ts'

const december = () => Date.UTC(2026, 11, 16)
function storage(value = null) {
  let raw = value && JSON.stringify(value)
  let writes = 0, broken = false
  return {
    getItem: () => raw,
    setItem: (_, next) => { if (broken) throw new Error('quota'); writes++; raw = next },
    get raw() { return raw }, get writes() { return writes },
    set broken(on) { broken = on },
  }
}
function open(store = storage()) {
  const game = new Salon(store, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}
/** Day one closed at 09:00: Lily was still at the door and is missed. */
function closed(cash) {
  const store = storage()
  const game = open(store)
  assert.ok(game.closeEarly())
  assert.equal(game.state.phase, 'closed')
  if (cash !== undefined) {
    const save = JSON.parse(store.raw)
    save.state.cash = cash
    const again = storage(save)
    return { game: new Salon(again, december), store: again }
  }
  return { game, store }
}

test('the bed refuses in the morning, while open and while finishing up', () => {
  const store = storage()
  const game = open(store)
  assert.equal(game.canSleep(), 'open')
  assert.equal(game.sleep(), 'refused')
  assert.ok(game.greet(game.state.guests[0].id))
  assert.ok(game.closeEarly())
  assert.equal(game.state.phase, 'closing')
  assert.equal(game.canSleep(), 'open')
  const bytes = store.raw
  assert.equal(game.sleep(), 'refused')
  assert.equal(store.raw, bytes)
  const { game: done } = closed()
  assert.equal(done.canSleep(), 'ok')
  assert.equal(done.sleep(), 'slept')
  assert.equal(done.state.phase, 'morning')
  assert.equal(done.canSleep(), 'morning')
  assert.equal(done.sleep(), 'refused')
})

test('sleep starts the next day in the morning with the bills paid once', () => {
  const { game } = closed(100)
  const due = bills(game.state).total
  assert.equal(due, 32)
  game.tick(60) // into the evening
  const minute = Math.floor(clockMinutes(game.state))
  assert.equal(game.sleep(), 'slept')
  const s = game.state
  assert.equal(s.day, 2)
  assert.equal(s.phase, 'morning')
  assert.equal(s.cash, 68)
  assert.equal(s.bedtime, minute)
  assert.equal(s.report.day, 1)
  assert.equal(s.report.billsPaid, 32)
  assert.equal(s.report.loan, 0)
  assert.equal(s.guests.length, 0)
  const { game: exact } = closed(32)
  assert.equal(exact.sleep(), 'slept')
  assert.equal(exact.state.cash, 0)
  assert.equal(exact.state.studio.debt, 0)
})

test('today’s report separates earnings from the wallet and updates after late purchases', () => {
  const game = open()
  const id = game.state.guests[0].id
  assert.ok(game.greet(id))
  assert.ok(game.start(id))
  game.finish(id, 95)
  assert.equal(daySummary(game.state).earned, 0, 'an unpaid bill is not income')
  const paid = game.checkout(id)
  game.closeEarly()
  const first = daySummary(game.state)
  assert.equal(first.opening, 30)
  assert.equal(first.earned, paid.total)
  assert.equal(first.afterBills, 30 + paid.total - first.due.total)
  assert.ok(game.buySupply('ink'))
  const final = daySummary(game.state)
  assert.equal(final.opening, 30)
  assert.equal(final.automaticLoan, 0)
  assert.equal(final.afterBills, first.afterBills - game.state.spent)
  assert.equal(game.sleep(), 'slept')
  assert.equal(game.state.cash, final.afterBills)
})

test('the closing preview includes automatic loans without charging or borrowing twice', () => {
  const { game, store } = closed(20)
  const writes = store.writes
  const quote = daySummary(game.state)
  assert.equal(quote.automaticLoan, 500)
  assert.equal(quote.afterBills, 488)
  assert.equal(store.writes, writes)
  assert.ok(game.borrow())
  assert.equal(daySummary(game.state).automaticLoan, 0)
  assert.equal(daySummary(game.state).opening, 20)
  assert.ok(game.repay(100))
  assert.equal(daySummary(game.state).opening, 20)
  assert.equal(daySummary(game.state).afterBills, 388)
  assert.equal(game.sleep(), 'slept')
  assert.equal(game.state.cash, 388)
})

test('one storage write per sleep, and a failed write changes nothing', () => {
  const { game, store } = closed(100)
  const before = store.writes
  assert.equal(game.sleep(), 'slept')
  assert.equal(store.writes - before, 1)

  const { game: failing, store: full } = closed(100)
  const held = failing.state
  const copy = structuredClone(held)
  const bytes = full.raw
  full.broken = true
  assert.equal(failing.sleep(), 'unsaved')
  assert.equal(failing.unsaved, true)
  assert.deepEqual(failing.state, copy)
  assert.equal(held.day, 1, 'a caller holding the old state still sees today')
  assert.equal(held.cash, 100)
  assert.equal(held.phase, 'closed')
  assert.equal(full.raw, bytes)
  full.broken = false
  assert.equal(failing.sleep(), 'slept')
  assert.equal(failing.unsaved, false)
  assert.equal(failing.state.cash, 68, 'the bills were paid once')
})

test('a real sleep round-trips through a reload', () => {
  const store = storage({ version: 1, cash: 5000, reputation: 20, owned: [], designs: [] })
  const game = open(store)
  assert.ok(game.closeEarly())
  assert.ok(game.nextDay())
  game.tick(130) // nobody serves: the guests leave, élan closes at 17:00 with the shift clock full
  assert.equal(game.state.phase, 'closed')
  assert.equal(game.state.elapsed, 120)
  assert.equal(game.sleep(), 'slept')
  const s = new Salon(store, december).state
  assert.ok(s.look, 'the save was accepted, not replaced by a fresh game')
  assert.equal(s.day, 3)
  assert.equal(s.phase, 'morning')
  assert.equal(s.arrived, 0)
  assert.equal(s.elapsed, 0)
  assert.equal(s.guests.length, 0)
})

test('a bedtime shortfall takes the loans needed and shows them', () => {
  const { game } = closed(0)
  assert.equal(game.sleep(), 'slept')
  const s = game.state
  assert.equal(s.report.loan, 500)
  assert.equal(s.report.loanUnread, true)
  assert.equal(s.studio.debt, 500)
  assert.equal(s.cash, 500 - 32)
})

test('midnight closes the whole salon in order', () => {
  const store = storage()
  const game = open(store)
  const s = game.state
  assert.ok(game.greet(1))
  assert.ok(game.start(1))
  const bill = game.finish(1, 88)
  assert.ok(bill)
  assert.deepEqual(s.till, [1]) // no cashier: Lily waits to pay
  game.tick(30)
  const second = s.guests.find(g => g.id !== 1)
  assert.ok(second, 'the second guest arrived')
  assert.ok(game.greet(second.id))
  assert.ok(game.closeEarly())
  assert.equal(s.phase, 'closing')
  game.tick(100000)
  assert.equal(game.bedtimeDue, true)
  assert.equal(game.canSleep(), 'open', 'the bed would refuse')
  const cash = s.cash
  assert.equal(game.sleep(), 'slept', 'midnight sleeps anyway')
  const after = game.state
  assert.equal(after.phase, 'morning')
  assert.equal(after.report.receipts.length, 1)
  assert.deepEqual(after.report.receipts[0], bill)
  assert.equal(after.report.missed, 1, 'the guest at the desk is missed')
  assert.equal(after.cash, cash + bill.total - after.report.billsPaid)
  assert.ok(after.dirt.length >= 1, "the checkout's dirt is tomorrow's")
  assert.equal(after.guests.length, 0)
})

test('report read status', () => {
  // Read, then nothing new happens before bed: it stays read.
  const { game: quiet } = closed(100)
  assert.equal(quiet.state.report.unread, true)
  quiet.readReport()
  assert.equal(quiet.state.report.unread, false)
  assert.equal(quiet.sleep(), 'slept')
  assert.equal(quiet.state.report.unread, false)

  // Read, then a purchase in the evening: unread again, with the new purchases.
  const { game: shopper } = closed(100)
  shopper.readReport()
  assert.ok(shopper.buySupply('velvet'))
  const spent = shopper.state.spent
  assert.equal(shopper.sleep(), 'slept')
  assert.equal(shopper.state.report.unread, true)
  assert.equal(shopper.state.report.spent, spent)

  // Read, buy, then read the updated report again (the closing panel reads it live): it stays read at bedtime.
  const { game: reader } = closed(100)
  reader.readReport()
  assert.ok(reader.buySupply('velvet'))
  const bought = reader.state.spent
  reader.readReport()
  assert.equal(reader.sleep(), 'slept')
  assert.equal(reader.state.report.unread, false)
  assert.equal(reader.state.report.spent, bought, 'the report read includes the purchase')

  // Read, then a bedtime loan: the loan is news even though the report was read.
  const { game: short } = closed(0)
  short.readReport()
  assert.equal(short.sleep(), 'slept')
  assert.equal(short.state.report.loanUnread, true)

  // Two quiet days in a row: the second day's report starts unread.
  const { game } = closed(100)
  game.readReport()
  assert.equal(game.sleep(), 'slept')
  game.tick(40) // 09:00: the first guest arrives
  assert.equal(game.state.phase, 'open')
  assert.ok(game.closeEarly())
  assert.equal(game.state.phase, 'closed')
  assert.equal(game.state.report.day, 2)
  assert.equal(game.state.report.missed, 1)
  assert.equal(game.state.report.unread, true)
})

test('reload at midnight runs the bed once', () => {
  const { game, store } = closed(100)
  game.tick(100000)
  assert.equal(game.bedtimeDue, true)
  const again = new Salon(store, december)
  assert.equal(again.bedtimeDue, true)
  assert.equal(again.sleep(), 'slept')
  assert.equal(again.bedtimeDue, false)
  assert.equal(again.sleep(), 'refused')
  assert.equal(again.state.cash, 68)
})

test('a step that lands a hair short of midnight still saves the cutoff', () => {
  const { store } = closed()
  const save = JSON.parse(store.raw)
  Object.assign(save.state.clock, { stoppedAt: 1020, afterHours: 119.9 })
  const disk = storage(save)
  const game = new Salon(disk, december)
  assert.equal(game.bedtimeDue, false)
  game.tick(0.09999999)
  assert.equal(game.bedtimeDue, true)
  // The saved copy reads midnight too, so a reload or another page sees the cutoff.
  assert.equal(new Salon(disk, december).bedtimeDue, true)
  assert.equal(game.unsaved, false)
})
