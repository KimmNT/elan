import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { decorations, packagingFor, papers, recipeFor, requestFor } from '../src/content/perfume.ts'
import { sharedStore } from '../src/storage/progress.ts'
import { morningSeconds } from '../src/game/clock.ts'
import { perfumeIngredients, perfumePayout } from '../src/game/perfume.ts'
import { bills } from '../src/game/studio.ts'

function shop() {
  let raw = JSON.stringify({ version: 1, cash: 5000, reputation: 8, owned: [], designs: [] })
  const disk = {
    fail: false,
    getItem: () => raw,
    setItem: (_, saved) => { if (disk.fail) throw Error('quota'); raw = saved },
  }
  const reload = () => new Salon(sharedStore(disk), () => Date.UTC(2026, 11, 30))
  const game = reload()
  assert.ok(game.setLook(defaultLook('female')))
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  for (const lesson of ['notes', 'drops', 'packaging']) assert.equal(game.studyPerfume(lesson, 70), 'passed')
  assert.equal(game.buyPerfumePermit(), 'issued')
  assert.ok(game.openPerfume('shop'))
  return { game, reload, disk }
}

function mix(game, id) {
  const requested = packagingFor(id)
  const recipe = game.state.perfume.orders.find(order => order.id === id).recipe
  assert.ok(game.beginPerfume(id))
  for (const { ingredient, drops } of recipe) {
    for (let n = 0; n < drops; n++) assert.ok(game.pickPerfumeDrop(id, ingredient))
    assert.ok(game.dispensePerfume(id))
  }
  assert.ok(game.queuePerfumeWrap(id))
  return requested
}

test('a picked drop is saved once, a failed pickup rolls back, and discarding loses the drops already used', () => {
  const { game, reload, disk } = shop()
  const { id } = game.state.perfume.orders[0]
  assert.ok(game.beginPerfume(id))
  const before = game.state.perfume.units.pear
  disk.fail = true
  assert.equal(game.pickPerfumeDrop(id, 'pear'), false)
  assert.deepEqual(game.state.perfume.orders[0].drops, [])
  assert.equal(game.state.perfume.units.pear, before)
  disk.fail = false
  assert.ok(game.pickPerfumeDrop(id, 'pear'))
  const resumed = reload()
  assert.deepEqual(resumed.state.perfume.orders[0].held, { ingredient: 'pear', drops: 1 })
  assert.equal(resumed.state.perfume.units.pear, before - 1)
  disk.fail = true
  assert.equal(resumed.dispensePerfume(id), false)
  assert.deepEqual(resumed.state.perfume.orders[0].held, { ingredient: 'pear', drops: 1 })
  assert.deepEqual(resumed.state.perfume.orders[0].pours, [])
  disk.fail = false
  assert.ok(resumed.dispensePerfume(id))
  assert.deepEqual(reload().state.perfume.orders[0].pours, [{ ingredient: 'pear', drops: 1 }])
  assert.ok(resumed.pickPerfumeDrop(id, 'cedar'))
  assert.ok(resumed.discardPerfumePickup(id))
  assert.deepEqual(reload().state.perfume.orders[0].pours, [{ ingredient: 'pear', drops: 1 }])
  assert.equal(reload().state.perfume.units.cedar, 49)
  assert.ok(resumed.discardPerfumeMix(id))
  assert.deepEqual(reload().state.perfume.orders[0].drops, [])
  assert.equal(reload().state.perfume.units.pear, before - 1)
})

function serve(game) {
  for (let step = 0; step < 120 && !game.state.perfume.orders.some(o => o.stage === 'waiting'); step++) game.tick(1)
  const { id } = game.state.perfume.orders.find(order => order.stage === 'waiting')
  const requested = mix(game, id)
  assert.ok(game.wrapPerfume(id, requested.paper, requested.decoration))
  assert.ok(game.collectPerfume(id))
}

function tomorrow(game) {
  game.tick(1000)
  assert.equal(game.sleep(), 'slept')
  game.tick(morningSeconds)
}

test('paper and decoration are persisted on a new receipt, with the exact payout intact', () => {
  const { game, reload, disk } = shop()
  const { id } = game.state.perfume.orders[0]
  mix(game, id)
  assert.equal(papers.length, 4)
  assert.equal(decorations.length, 4)
  const { paper, decoration } = packagingFor(id)
  assert.equal(game.wrapPerfume(id, 'invalid', decoration), false)
  disk.fail = true
  assert.equal(game.wrapPerfume(id, paper, decoration), false)
  assert.equal(game.state.perfume.wrapQueue[0], id)
  disk.fail = false
  assert.ok(game.wrapPerfume(id, paper, decoration))
  const pending = reload()
  const bill = pending.state.perfume.orders[0].bill
  assert.deepEqual([bill.mix.paper, bill.mix.decoration, bill.score, bill.tip, bill.total], [paper, decoration, 100, 9, 54])
  assert.equal('bottle' in bill.mix, false)
  assert.ok(pending.collectPerfume(id))
  assert.equal(reload().collectPerfume(id), false)
})

test('a v21 ordered bill with bottle and ribbon keeps its original packaging and payout after reload', () => {
  const { game, disk, reload } = shop()
  const { id } = game.state.perfume.orders[0]
  mix(game, id)
  const { paper, decoration } = packagingFor(id)
  assert.ok(game.wrapPerfume(id, paper, decoration))
  const save = JSON.parse(disk.getItem())
  assert.equal(save.version, 21)
  const record = save.state.stores.find(store => store.id === 'perfume').orders[0].bill
  const { recipe, pours } = record.mix
  const { bottle, ribbon } = requestFor(id)
  record.mix = { recipe, pours, bottle, ribbon }
  disk.setItem('elan.salon', JSON.stringify(save))

  const older = reload()
  const cash = older.state.cash
  assert.deepEqual(older.state.perfume.orders[0].bill, record)
  assert.ok(older.collectPerfume(id))
  const receipts = reload()
  assert.deepEqual(receipts.state.perfume.receipts, [record])
  assert.deepEqual(receipts.state.perfume.history[record.name], [record])
  assert.equal(receipts.state.cash, cash + 54)
  assert.equal(receipts.collectPerfume(id), false)
})

test('desk upgrades scale tomorrow’s arrivals and four concurrent orders share one FIFO wrapper and register', () => {
  const { game, reload } = shop()
  assert.equal(game.buyPerfumeDesk(), false)
  for (let visit = 0; visit < 6; visit++) serve(game)
  const cash = game.state.cash
  assert.ok(game.buyPerfumeDesk())
  assert.ok(game.buyPerfumeDesk())
  assert.equal(game.buyPerfumeDesk(), false)
  assert.equal(game.state.cash, cash - 120 - 180)
  assert.equal(game.state.perfume.arrivalGroup, 1)
  tomorrow(game)
  assert.equal(game.state.perfume.expected, 12)
  for (let visit = 0; visit < 4; visit++) serve(game)
  assert.ok(game.buyPerfumeDesk())
  assert.equal(game.buyPerfumeDesk(), false)
  tomorrow(game)
  game.tick(3)
  const room = reload()
  const ids = room.state.perfume.orders.map(o => o.id)
  assert.equal(room.state.perfume.expected, 14)
  assert.equal(ids.length, 4)
  assert.deepEqual(room.state.perfume.orders.map(o => o.desk), [0, 1, 2, 3])
  for (const id of ids) assert.ok(room.beginPerfume(id))
  for (const id of [ids[2], ids[0]]) {
    assert.ok(room.pickPerfumeDrop(id, 'pear'))
    assert.ok(room.dispensePerfume(id))
    assert.ok(room.queuePerfumeWrap(id))
  }
  assert.deepEqual(room.state.perfume.wrapQueue, [ids[2], ids[0]])
  assert.equal(room.state.perfume.orders.find(o => o.id === ids[2]).desk, null)
  assert.equal(room.state.perfume.orders.find(o => o.id === ids[1]).stage, 'mixing')
  assert.equal(room.wrapPerfume(ids[0], 'ivory', 'bow'), false)
  assert.ok(room.wrapPerfume(ids[2], 'ivory', 'bow'))
  assert.ok(room.wrapPerfume(ids[0], 'ivory', 'bow'))
  assert.equal(room.collectPerfume(ids[0]), false)
  assert.ok(room.collectPerfume(ids[2]))
  assert.ok(room.collectPerfume(ids[0]))
  assert.deepEqual(reload().state.perfume.receipts.map(b => b.guestId), [ids[2], ids[0]])
})

test('singles add 50 drops and cases add 250 for four bottles; an exact blend earns its tip', () => {
  const { game, reload } = shop()
  const before = game.state.cash
  const units = game.state.perfume.units.pear
  assert.ok(game.buyPerfumeSupply('pear'))
  assert.ok(game.buyPerfumeSupply('pear', true))
  assert.equal(reload().state.perfume.units.pear, units + 300)
  assert.equal(game.state.cash, before - 60)
  serve(game)
  const [bill] = reload().state.perfume.receipts
  assert.deepEqual([bill.score, bill.tier, bill.feedback, bill.total, bill.tip], [100, 'exact', 'perfect', 54, 9])
  assert.deepEqual([100, 85, 60, 30, 0].map(score => perfumePayout(score).total), [54, 38, 27, 14, 5])
})

test('v20 carries a measured order, historical bill and remaining kit value into a v21 write', () => {
  const { disk, reload } = shop()
  const saved = JSON.parse(disk.getItem())
  const { lot, team, finish, cabinet } = saved.state.stores[1]
  const first = requestFor(1), second = requestFor(2)
  const oldBill = { guestId: 1, name: 'Caleb', score: 100, stars: 5, reputation: 2, staff: false, total: 45, blend: first }
  saved.version = 20
  saved.state.stores[1] = {
    id: 'perfume', lot, team, finish, cabinet, uniform: null, stock: 7, reputation: 2, level: 1,
    guest: { id: 2, name: 'Chloe', stage: 'treatment', deadline: null, formula: second, bill: null },
    receipts: [oldBill], history: { Caleb: [oldBill] }, arrived: 3, nextArrival: 720,
    queue: [{ id: 3, name: 'Ethan', deadline: 900 }],
    missed: 0, spent: 250, restockSpent: 0, restockOrders: 0,
  }
  disk.setItem('elan.salon', JSON.stringify(saved))
  const migrated = reload()
  assert.ok(perfumeIngredients.every(id => migrated.state.perfume.units[id] === 28))
  assert.deepEqual(migrated.state.perfume.wrapQueue, [2])
  assert.equal(migrated.state.perfume.orders.find(order => order.id === 3).desk, 0)
  assert.equal(migrated.state.perfume.queue, undefined)
  assert.deepEqual(migrated.state.perfume.history.Caleb, [oldBill])
  const pack = packagingFor(2)
  assert.ok(migrated.wrapPerfume(2, pack.paper, pack.decoration))
  assert.ok(reload().collectPerfume(2))
  assert.equal(reload().state.perfume.receipts[1].total, 45)
  assert.equal(reload().collectPerfume(2), false)
  assert.equal(JSON.parse(disk.getItem()).version, 21)

  const pending = { ...oldBill, guestId: 2, name: 'Chloe', score: 77, stars: 4, blend: second }
  saved.state.stores[1].guest = { id: 2, name: 'Chloe', stage: 'checkout', deadline: null, bill: pending }
  disk.setItem('elan.salon', JSON.stringify(saved))
  const atTill = reload()
  const cash = atTill.state.cash
  assert.deepEqual(atTill.state.perfume.orders.find(order => order.id === 2).bill, pending)
  assert.ok(atTill.collectPerfume(2))
  assert.equal(reload().state.cash, cash + 45)
  assert.equal(reload().collectPerfume(2), false)
})

test('leasing perfume in the evening reloads and leaves its first arrivals until opening', () => {
  const { game, disk, reload } = shop()
  const state = JSON.parse(disk.getItem())
  state.state.stores = state.state.stores.slice(0, 1)
  disk.setItem('elan.salon', JSON.stringify(state))
  const evening = reload()
  evening.tick(140)
  assert.ok(evening.openPerfume('shop'))
  const again = reload()
  assert.deepEqual(again.state.perfume.orders, [])
  assert.equal(again.state.perfume.nextArrival, null)
  assert.equal(again.sleep(), 'slept')
  const morning = reload()
  morning.tick(morningSeconds)
  assert.equal(morning.state.perfume.orders.length, 1)
})

test('staff serve and collect before Manager mode, and a hired cleaner adds the usual wage', () => {
  const { game, reload } = shop()
  for (let visit = 0; visit < 4; visit++) serve(game)
  for (const role of ['technician', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hirePerfume(role))
  const after = reload()
  assert.equal(after.state.perfume.team.manager, false)
  after.tick(70)
  const result = reload()
  const staff = result.state.perfume.receipts.filter(b => b.staff)
  assert.ok(staff.length >= 3)
  assert.ok(staff.every(b => b.technician === 0 && b.tier === 'exact'))
  for (const bill of staff) {
    assert.deepEqual({ paper: bill.mix.paper, decoration: bill.mix.decoration }, packagingFor(bill.guestId))
  }
  assert.equal(bills(result.state).perfume.wages, 25 + 2 * staff.length)
  assert.equal(result.state.perfume.restockOrders, 0)
})

test('two technicians mix concurrently and keep their orders through one shared wrapping station', () => {
  const { game, reload } = shop()
  for (let visit = 0; visit < 6; visit++) serve(game)
  assert.ok(game.buyPerfumeDesk())
  assert.ok(game.buyPerfumeDesk())
  for (const role of ['technician', 'technician', 'greeter', 'cashier']) assert.ok(game.hirePerfume(role))
  assert.ok(game.managePerfume())
  tomorrow(game)
  game.tick(4)
  const room = reload()
  const active = room.state.perfume.orders.filter(o => o.stage === 'mixing')
  assert.deepEqual(active.map(o => o.technician), [0, 1])
  assert.notEqual(active[0].desk, active[1].desk)
  room.tick(5.5)
  const wrapped = reload()
  assert.deepEqual(wrapped.state.perfume.wrapQueue, active.map(o => o.id))
  const first = wrapped.state.perfume.orders.find(o => o.id === active[0].id)
  const next = wrapped.state.perfume.orders.find(o => o.id === active[1].id)
  assert.deepEqual([first.desk, next.desk], [null, null])
  assert.notEqual(first.deadline, null)
  assert.equal(next.deadline, null)
  assert.equal(wrapped.wrapPerfume(first.id, 'ivory', 'bow'), false)
  wrapped.tick(20)
  const final = reload()
  assert.deepEqual(final.state.perfume.receipts.slice(0, 2).map(b => [b.guestId, b.technician]),
    [[active[0].id, 0], [active[1].id, 1]])
  assert.ok(bills(final.state).perfume.technicians.every(worker => worker.jobs > 0))
})

test('stock shortage does not stall the clock, and the cabinet lets Manager buy two extra deliveries', () => {
  const { game, disk, reload } = shop()
  for (let visit = 0; visit < 4; visit++) serve(game)
  for (const role of ['technician', 'greeter', 'cashier']) assert.ok(game.hirePerfume(role))
  assert.ok(game.managePerfume())
  const snapshot = JSON.parse(disk.getItem())
  const saved = snapshot.state.stores[1]
  const required = recipeFor(5, saved.level)
  for (const { ingredient } of required.slice(0, 2)) saved.units[ingredient] = 0
  saved.restockOrders = 6
  disk.setItem('elan.salon', JSON.stringify(snapshot))
  const short = reload()
  short.tick(40)
  assert.equal(short.state.elapsed, 85)
  assert.equal(short.state.perfume.restockOrders, 6)
  assert.equal(short.state.perfume.receipts.some(b => b.guestId === 5), false)
  assert.ok(short.state.perfume.missed >= 1)

  disk.setItem('elan.salon', JSON.stringify(snapshot))
  const stocked = reload()
  assert.ok(stocked.furnishShop('perfume', 'cabinet'))
  stocked.tick(40)
  const restored = reload()
  assert.equal(restored.state.perfume.restockOrders, 8)
  assert.equal(restored.state.perfume.receipts.find(b => b.guestId === 5).tier, 'exact')
})

test('a malformed blend is graded and paid at its tier, with the actual pours and a specific reason', () => {
  const { game, reload } = shop()
  const { id, recipe } = game.state.perfume.orders[0]
  const requested = packagingFor(id)
  assert.ok(game.beginPerfume(id))
  for (const { ingredient, drops } of [...recipe].reverse()) {
    for (let i = 0; i < drops; i++) assert.ok(game.pickPerfumeDrop(id, ingredient))
    assert.ok(game.dispensePerfume(id))
  }
  assert.ok(game.queuePerfumeWrap(id))
  assert.ok(game.wrapPerfume(id, requested.paper, requested.decoration))
  const cash = game.state.cash
  const room = reload()
  const bill = room.state.perfume.orders[0].bill
  assert.deepEqual(bill.mix.pours, [...recipe].reverse())
  assert.equal('blend' in bill, false)
  assert.deepEqual([bill.feedback, bill.tier, bill.tip, bill.total], ['order', 'good', 0, 38])
  assert.ok(room.collectPerfume(id))
  assert.equal(reload().state.cash, cash + 38)
})
