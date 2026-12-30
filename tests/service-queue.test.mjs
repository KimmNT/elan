import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { requestFor } from '../src/content/perfume.ts'
import { sharedStore } from '../src/storage/progress.ts'

function rental(id) {
  let raw = JSON.stringify({ version: 1, cash: 3000, reputation: 8, owned: [], designs: [] })
  const disk = {
    fail: false,
    getItem: () => raw,
    setItem: (_, next) => { if (disk.fail) throw Error('quota'); raw = next },
  }
  const reload = () => new Salon(sharedStore(disk), () => Date.UTC(2026, 11, 30))
  const game = reload()
  assert.ok(game.setLook(defaultLook('female')))
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  if (id === 'perfume') {
    for (const lesson of ['notes', 'drops', 'packaging']) assert.equal(game.studyPerfume(lesson, 70), 'passed')
    assert.equal(game.buyPerfumePermit(), 'issued')
    assert.ok(game.openPerfume('shop'))
  } else {
    for (const lesson of ['area', 'pressure', 'strokes']) assert.equal(game.studySpa(lesson, 70), 'passed')
    assert.equal(game.buySpaPermit(), 'issued')
    assert.ok(game.openSpa())
  }
  return { game, reload, disk }
}

test('perfume guests wait in arrival order across reload, and a failed checkout leaves the queue intact', () => {
  const { game, reload, disk } = rental('perfume')
  const first = requestFor(game.state.perfume.orders[0].id)
  assert.ok(game.beginPerfume())
  game.tick(30)
  const room = reload()
  const queue = room.state.perfume.queue
  assert.deepEqual(queue?.map(guest => guest.id), [2, 3])
  assert.equal(room.state.perfume.missed, 0)
  assert.ok(queue[0].name && queue[1].name)
  assert.ok(queue[0].deadline < queue[1].deadline)
  assert.ok(room.measurePerfume(first))
  assert.equal(room.state.perfume.orders.find(o => o.stage === 'waiting').id, 2)
  const stillWaiting = room.state.perfume.queue
  assert.ok(room.finishPerfume(first))
  const cash = room.state.cash
  const saved = disk.getItem()
  disk.fail = true
  assert.equal(room.collectPerfume(), false)
  assert.equal(room.state.cash, cash)
  assert.deepEqual(room.state.perfume.queue, stillWaiting)
  assert.equal(disk.getItem(), saved)
  disk.fail = false
  assert.ok(room.collectPerfume())
  const next = reload()
  assert.equal(next.state.perfume.orders[0].id, 2)
  assert.equal(next.state.perfume.orders[0].name, queue[0].name)
  assert.equal(next.state.perfume.orders[0].stage, 'waiting')
  assert.deepEqual(next.state.perfume.queue.map(guest => guest.id), [3])
  assert.equal(next.collectPerfume(), false)
  assert.ok(next.beginPerfume())
  assert.ok(next.finishPerfume(requestFor(2)))
  assert.ok(next.collectPerfume())
  assert.equal(next.state.perfume.orders[0].id, 3)
  assert.equal(next.state.cash, cash + next.state.perfume.receipts.reduce((sum, bill) => sum + bill.total, 0))
})

test('a full spa bench counts turnaways and promotion does not renew a guest’s patience', () => {
  const { game, reload } = rental('spa')
  assert.equal(reload().state.spa.queue, undefined)
  assert.ok(game.beginSpa())
  game.tick(45)
  assert.deepEqual(game.state.spa.queue.map(guest => guest.id), [2, 3])
  assert.equal(game.state.spa.missed, 1)
  game.tick(34.75)
  const room = reload()
  assert.deepEqual(room.state.spa.queue.map(guest => guest.id), [2, 3])
  assert.equal(room.state.spa.missed, 3)
  room.tick(0.25)
  assert.deepEqual(room.state.spa.queue.map(guest => guest.id), [3])
  assert.equal(room.state.spa.missed, 4)
  room.tick(14.75)
  const [head] = room.state.spa.queue
  assert.deepEqual(room.state.spa.queue.map(guest => guest.id), [3, 7])
  assert.ok(room.finishSpa(90))
  assert.ok(room.collectSpa())
  assert.equal(room.state.spa.guest.id, head.id)
  assert.equal(room.state.spa.guest.deadline, head.deadline)
  const beforeExpiry = reload()
  beforeExpiry.tick(0.25)
  assert.equal(beforeExpiry.state.spa.missed, 5)
  assert.equal(beforeExpiry.state.spa.guest.id, 7)
  assert.equal(beforeExpiry.state.spa.queue, undefined)
})

test('a managed spa promotes waiting guests at automatic checkout and completes their visits in order', () => {
  const { game, reload } = rental('spa')
  for (let visit = 0; visit < 4; visit++) {
    if (visit) game.tick(15)
    assert.ok(game.beginSpa())
    assert.ok(game.finishSpa(90))
    assert.ok(game.collectSpa())
  }
  for (const role of ['technician', 'greeter', 'cashier']) assert.ok(game.hireSpa(role))
  game.tick(15)
  assert.ok(game.beginSpa())
  game.tick(30)
  assert.deepEqual(game.state.spa.queue.map(guest => guest.id), [6, 7])
  assert.ok(game.finishSpa(90))
  assert.ok(game.manageSpa())
  const away = reload()
  away.tick(14.25)
  const after = reload()
  assert.deepEqual(after.state.spa.receipts.map(bill => bill.guestId), [1, 2, 3, 4, 5, 6])
  assert.equal(after.state.spa.receipts[5].staff, true)
  assert.equal(after.state.spa.guest.id, 7)
  assert.equal(after.state.spa.guest.stage, 'waiting')
  assert.equal(after.state.spa.queue, undefined)
  assert.equal(after.state.spa.missed, 0)
})

test('closing sends the bench home and settles the outstanding bill once without promoting anyone overnight', () => {
  const { game, reload, disk } = rental('spa')
  assert.ok(game.beginSpa())
  game.tick(119.75)
  assert.deepEqual(game.state.spa.queue.map(guest => guest.id), [7, 8])
  assert.ok(game.finishSpa(95))
  const room = reload()
  room.tick(0.25)
  assert.equal(room.state.spa.queue, undefined)
  assert.equal(room.state.spa.missed, 7)
  assert.equal(room.state.spa.guest.stage, 'checkout')
  assert.equal(room.canSleep(), 'open')
  room.tick(1000)
  const cutoff = reload()
  const bytes = disk.getItem()
  disk.fail = true
  assert.equal(cutoff.sleep(), 'unsaved')
  assert.equal(disk.getItem(), bytes)
  disk.fail = false
  assert.equal(cutoff.sleep(), 'slept')
  const morning = reload()
  assert.equal(morning.state.report.spa.missed, 7)
  assert.deepEqual(morning.state.report.spa.receipts.map(bill => bill.guestId), [1])
  assert.equal(morning.state.spa.queue, undefined)
  assert.equal(morning.state.spa.guest, null)
  assert.equal(morning.sleep(), 'refused')
})
