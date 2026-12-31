import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { sharedStore } from '../src/storage/progress.ts'
import { decorations, packagingFor, requestFor } from '../src/content/perfume.ts'
import { perfumeDeliveryLimit } from '../src/game/perfume.ts'
import { daySummary } from '../src/game/report.ts'
import { morningSeconds } from '../src/game/clock.ts'
import { rentalLots } from '../src/town/layout.ts'

const day = () => Date.UTC(2026, 11, 28)
function storage(seed = { version: 1, cash: 3500, reputation: 20, owned: [], designs: [] }) {
  let raw = JSON.stringify(seed)
  const disk = {
    fail: false,
    getItem: () => raw,
    setItem: (_, next) => { if (disk.fail) throw new Error('quota'); raw = next },
  }
  return disk
}
const load = disk => new Salon(sharedStore(disk), day)
function prepare(disk = storage()) {
  const game = load(disk)
  assert.ok(game.setLook(defaultLook('female')))
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  return game
}
function qualifyPerfume(game) {
  for (const lesson of ['notes', 'drops', 'packaging']) assert.equal(game.studyPerfume(lesson, 70), 'passed')
  assert.equal(game.buyPerfumePermit(), 'issued')
}
function qualifySpa(game) {
  for (const lesson of ['area', 'pressure', 'strokes']) assert.equal(game.studySpa(lesson, 70), 'passed')
  assert.equal(game.buySpaPermit(), 'issued')
}

test('perfume lessons and permit are separate, and leasing validates the lot and saves once', () => {
  const disk = storage()
  const game = prepare(disk)
  qualifySpa(game)
  assert.equal(game.openPerfume('rentNorth'), false)
  assert.equal(game.studyPerfume('area', 100), 'failed')
  assert.equal(game.state.stamina, 55)
  qualifyPerfume(game)
  assert.equal(game.state.stamina, 10)
  const cash = game.state.cash
  const before = disk.getItem()
  const stale = load(disk)
  assert.equal(game.openPerfume('salon'), false)
  disk.fail = true
  assert.equal(game.openPerfume('rentNorth'), false)
  assert.equal(game.state.cash, cash)
  assert.equal(game.state.perfume, null)
  assert.equal(disk.getItem(), before)
  disk.fail = false
  assert.ok(game.openPerfume('rentNorth'))
  assert.equal(game.openPerfume('rentEast'), false)
  assert.equal(stale.openPerfume('rentEast'), false)
  assert.equal(stale.state.cash, cash)
  const loaded = load(disk)
  assert.equal(loaded.state.cash, cash - 250)
  assert.equal(loaded.state.perfume.id, 'perfume')
  assert.equal(loaded.state.perfume.lot, 'rentNorth')
  assert.equal(loaded.state.perfume.units.pear, 50)
  assert.deepEqual(loaded.state.perfumeLessons, ['notes', 'drops', 'packaging'])
  assert.equal(loaded.state.perfumePermit, true)
  assert.equal(JSON.parse(disk.getItem()).version, 21)
})

const actions = {
  spa: { open: 'openSpa', begin: 'beginSpa', finish: 'finishSpa', collect: 'collectSpa', hire: 'hireSpa', manage: 'manageSpa' },
  perfume: { open: 'openPerfume', begin: 'beginPerfume', finish: 'finishPerfume', collect: 'collectPerfume',
    hire: 'hirePerfume', manage: 'managePerfume' },
}
test('carry the measured formula to wrapping through reload, with one debit per drop and one payment', () => {
  const disk = storage()
  const game = prepare(disk)
  qualifyPerfume(game)
  assert.ok(game.openPerfume('shop'))
  const order = requestFor(game.state.perfume.orders[0].id)
  const formula = { top: 'pear', heart: order.heart, base: order.base, drops: [4, 2, 1] }
  assert.equal(game.measurePerfume(formula), false)
  assert.ok(game.beginPerfume())
  assert.equal(game.measurePerfume({ ...formula, drops: [0, 2, 1] }), false)
  const unmeasured = disk.getItem()
  disk.fail = true
  assert.equal(game.measurePerfume(formula), false)
  assert.equal(game.state.perfume.orders[0].formula, undefined)
  assert.equal(disk.getItem(), unmeasured)
  disk.fail = false
  assert.ok(game.measurePerfume(formula))
  const atTable = load(disk)
  const pours = [{ ingredient: formula.top, drops: 4 }, { ingredient: formula.heart, drops: 2 }, { ingredient: formula.base, drops: 1 }]
  assert.deepEqual(atTable.state.perfume.orders[0].formula.pours, pours)
  assert.equal(atTable.state.perfume.units.pear, 46)
  assert.equal(atTable.measurePerfume(formula), false)
  assert.equal(atTable.finishPerfume(order), false)
  const packed = { ...order, ...formula }
  const measured = disk.getItem()
  disk.fail = true
  assert.equal(atTable.finishPerfume(packed), false)
  assert.deepEqual(atTable.state.perfume.orders[0].formula.pours, pours)
  assert.equal(disk.getItem(), measured)
  disk.fail = false
  assert.ok(atTable.finishPerfume(packed))
  const atTill = load(disk)
  assert.equal(atTill.state.perfume.orders[0].stage, 'checkout')
  assert.ok(atTill.collectPerfume())
  assert.equal(atTill.collectPerfume(), false)
  assert.deepEqual(atTill.state.perfume.receipts[0].mix.pours, pours)
  assert.equal(atTill.state.perfume.units.pear, 46)
})

test('the midnight cutoff refuses another measurement and settles the unfinished appointment once', () => {
  const disk = storage()
  const game = prepare(disk)
  qualifyPerfume(game)
  assert.ok(game.openPerfume('shop'))
  assert.ok(game.beginPerfume())
  const order = requestFor(game.state.perfume.orders[0].id)
  game.tick(1000)
  assert.equal(game.bedtimeDue, true)
  const cutoff = disk.getItem()
  assert.equal(game.measurePerfume(order), false)
  assert.equal(disk.getItem(), cutoff)
  assert.equal(game.sleep(), 'slept')
  const morning = load(disk)
  assert.deepEqual(morning.state.perfume.orders, [])
  assert.equal(morning.state.perfume.units.pear, 50)
  assert.equal(morning.state.report.perfume.receipts.length, 0)
  assert.equal(morning.state.report.perfume.missed, 8)
})

test('each vacant door can host either service and keeps its address after reload', () => {
  for (const id of ['spa', 'perfume']) {
    for (const lot of rentalLots) {
      const disk = storage()
      const game = prepare(disk)
      if (id === 'spa') qualifySpa(game)
      else qualifyPerfume(game)
      const cash = game.state.cash
      assert.ok(game[actions[id].open](lot))
      const restored = load(disk)
      assert.equal(restored.state[id].lot, lot)
      assert.equal(restored.state.cash, cash - 250)
      assert.equal(restored.state[id].team.manager, false)
      assert.equal(restored[actions[id].open](lot), false)
      assert.equal(load(disk).state.cash, cash - 250)
    }
  }
})

function serve(game, id) {
  const action = actions[id]
  assert.ok(game[action.begin]())
  if (id === 'spa') assert.ok(game.finishSpa(95))
  else {
    const { id, recipe } = game.state.perfume.orders.find(order => order.stage === 'mixing')
    const requested = packagingFor(id)
    for (const { ingredient, drops } of recipe) {
      for (let i = 0; i < drops; i++) assert.ok(game.pickPerfumeDrop(id, ingredient))
      assert.ok(game.dispensePerfume(id))
    }
    assert.ok(game.queuePerfumeWrap(id))
    assert.ok(game.wrapPerfume(id, requested.paper, requested.decoration))
  }
  assert.ok(game[action.collect]())
}
for (const id of ['perfume', 'spa']) {
  test(id + ' computer saves room finishes and an optional supply cabinet for that shop', () => {
    const disk = storage()
    const game = prepare(disk)
    if (id === 'spa') qualifySpa(game)
    else qualifyPerfume(game)
    assert.equal(game.furnishShop(id, 'cabinet'), false)
    assert.ok(game[actions[id].open]('shop'))
    const cash = game.state.cash
    assert.ok(game.furnishShop(id, 'lagoon'))
    const furnished = disk.getItem()
    disk.fail = true
    assert.equal(game.furnishShop(id, 'honey'), false)
    assert.equal(game.state[id].finish, 'lagoon')
    assert.equal(game.furnishShop(id, 'cabinet'), false)
    assert.equal(game.state.cash, cash)
    assert.equal(disk.getItem(), furnished)
    disk.fail = false
    assert.ok(game.furnishShop(id, 'cabinet'))
    const reopened = load(disk)
    assert.equal(reopened.state[id].finish, 'lagoon')
    assert.equal(reopened.furnishShop(id, 'cabinet'), false)
    assert.equal(reopened.state.cash, cash - 75)
    assert.equal(reopened.state[id].spent, 325)
    if (id === 'spa') {
      assert.ok(reopened.stockSpa())
      assert.equal(reopened.state[id].stock, 14)
    } else {
      assert.equal(perfumeDeliveryLimit(reopened.state.perfume), 8)
      assert.ok(reopened.buyPerfumeSupply('pear'))
      assert.equal(reopened.state.perfume.units.pear, 100)
    }
    assert.ok(reopened.furnishShop(id, 'original'))
    assert.equal(load(disk).state[id].finish, 'original')
  })
}
for (const [first, second] of [['spa', 'perfume'], ['perfume', 'spa']]) {
  test(`${first} can open before ${second}, and all three stores have one bedtime settlement`, () => {
    const disk = storage()
    const game = prepare(disk)
    qualifySpa(game)
    qualifyPerfume(game)
    assert.ok(game[actions[first].open]('rentBack'))
    assert.equal(game[actions[second].open]('rentEast'), false)
    for (let n = 0; n < 4; n++) {
      if (n) game.tick(15)
      serve(game, first)
    }
    for (const role of ['technician', 'greeter', 'cashier']) assert.ok(game[actions[first].hire](role))
    assert.ok(game[actions[first].manage]())
    assert.ok(game.furnishShop(first, 'cabinet'))
    assert.equal(game[actions[second].open]('rentBack'), false)
    assert.ok(game[actions[second].open]('rentEast'))
    serve(game, second)
    if (first === 'perfume') {
      game.tick(17)
      const inProgress = load(disk)
      const guest = inProgress.state.perfume.orders[0]
      const request = requestFor(guest.id)
      assert.equal(guest.stage, 'mixing')
      assert.notEqual(guest.deadline, null)
      assert.equal(inProgress.measurePerfume(request), false)
      assert.equal(inProgress.finishPerfume(request), false)
    }
    const away = load(disk)
    assert.equal(away.state[first].lot, 'rentBack')
    assert.equal(away.state[second].lot, 'rentEast')
    away.tick(1000)
    assert.equal(away.state.receipts.length, 4)
    assert.equal(away.state[first].receipts.length, 8)
    assert.equal(away.state[second].receipts.length, 1)
    assert.equal(away.state.spa.restockOrders, first === 'spa' ? 1 : 0)
    assert.equal(away.state.spa.restockSpent, first === 'spa' ? 22 : 0)
    assert.equal(away.state.spa.stock, first === 'spa' ? 6 : 5)
    for (const bill of away.state.perfume.receipts) assert.deepEqual(bill.mix.pours, bill.mix.recipe)
    const summary = daySummary(away.state)
    assert.equal(summary.due[first].total, 58)
    assert.equal(summary.due[second].total, 30)
    assert.equal(summary.perfume.earned, first === 'perfume' ? 432 : 54)
    const cash = away.state.cash
    assert.ok(away.sleep() === 'slept')
    assert.equal(away.sleep(), 'refused')
    const morning = load(disk)
    assert.equal(morning.state.cash, cash - summary.due.total)
    assert.equal(morning.state.report.perfume.billsPaid, summary.due.perfume.total)
    assert.deepEqual(morning.state.report.perfume.receipts, summary.perfume.receipts)
    assert.equal(morning.state.perfume.receipts.length, 0)

    morning.tick(morningSeconds)
    for (let visit = 0; visit < 3; visit++) {
      if (visit) morning.tick(15)
      serve(morning, second)
    }
    for (const role of ['technician', 'greeter', 'cashier']) assert.ok(morning[actions[second].hire](role))
    assert.ok(morning[actions[second].manage]())
    const snapshot = JSON.parse(disk.getItem())
    const longFrame = load(storage(snapshot))
    const shortFrames = load(storage(snapshot))
    longFrame.tick(60)
    for (let i = 0; i < 240; i++) shortFrames.tick(0.25)
    for (const id of ['spa', 'perfume']) {
      assert.ok(longFrame.state[id].receipts.some(bill => bill.staff))
      assert.deepEqual(shortFrames.state[id].receipts, longFrame.state[id].receipts)
      assert.equal(shortFrames.state[id].stock, longFrame.state[id].stock)
    }
    assert.deepEqual(shortFrames.state.perfume.units, longFrame.state.perfume.units)
    assert.deepEqual(shortFrames.state.receipts, longFrame.state.receipts)
    assert.equal(shortFrames.state.cash, longFrame.state.cash)
    assert.ok(Math.abs(shortFrames.state.hunger - longFrame.state.hunger) < 1e-9)
  })
}

test('a perfume blend, packaging feedback and checkout survive reload and refused writes', () => {
  const disk = storage()
  const game = prepare(disk)
  qualifyPerfume(game)
  assert.ok(game.openPerfume('shop'))
  const cash = game.state.cash
  assert.ok(game.buyPerfumeSupply('pear'))
  assert.equal(game.state.cash, cash - 12)
  const { id, recipe } = game.state.perfume.orders[0]
  assert.ok(game.beginPerfume(id))
  for (const { ingredient, drops } of recipe) {
    for (let i = 0; i < drops; i++) assert.ok(game.pickPerfumeDrop(id, ingredient))
    assert.ok(game.dispensePerfume(id))
  }
  assert.ok(game.queuePerfumeWrap(id))
  const mixing = load(disk)
  assert.equal(mixing.state.perfume.orders[0].stage, 'wrapping')
  const request = packagingFor(id)
  const decoration = decorations.find(item => item !== request.decoration)
  assert.equal(mixing.wrapPerfume(id, 'broken', decoration), false)
  disk.fail = true
  assert.equal(mixing.wrapPerfume(id, request.paper, decoration), false)
  assert.equal(mixing.state.perfume.orders[0].stage, 'wrapping')
  disk.fail = false
  assert.ok(mixing.wrapPerfume(id, request.paper, decoration))
  const paying = load(disk)
  const stale = load(disk)
  const bill = paying.state.perfume.orders[0].bill
  assert.deepEqual(bill.mix, { recipe, pours: recipe, paper: request.paper, decoration })
  assert.equal(bill.score, 92)
  assert.equal(bill.feedback, 'packaging')
  assert.ok(paying.collectPerfume())
  assert.equal(stale.collectPerfume(), false)
  assert.equal(paying.collectPerfume(), false)
  const loaded = load(disk)
  assert.deepEqual(loaded.state.perfume.history[bill.name], [bill])
  assert.equal(loaded.state.cash, cash - 12 + 38)
})

test('a v19 spa pending bill migrates and pays once after a v21 write', () => {
  const disk = storage()
  const game = prepare(disk)
  qualifySpa(game)
  assert.ok(game.openSpa())
  assert.ok(game.beginSpa())
  assert.ok(game.finishSpa(95))
  const old = JSON.parse(disk.getItem())
  old.version = 19
  delete old.state.perfumeLessons
  delete old.state.perfumePermit
  disk.setItem('elan.salon', JSON.stringify(old))
  const migrated = load(disk)
  assert.deepEqual(migrated.state.spa.guest.bill, game.state.spa.guest.bill)
  assert.equal(migrated.state.perfume, null)
  assert.deepEqual(migrated.state.perfumeLessons, [])
  assert.ok(migrated.collectSpa())
  assert.equal(JSON.parse(disk.getItem()).version, 21)
  assert.equal(load(disk).collectSpa(), false)
})
