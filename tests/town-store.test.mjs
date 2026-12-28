import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { storePrice } from '../src/content/recipes.ts'
import { outing, wakingLoan } from '../src/town/visit.ts'
import { clockMinutes, clockText, morningSeconds } from '../src/game/clock.ts'

/** The header's clock: the game's own time, which these tests expect in the 17:00 hour (closing or closed). */
function evening(game) {
  const time = clockText(clockMinutes(game.state))
  assert.match(time, /^1[7-9]:[0-5]\d$/)
  return { time }
}
import { sharedStore } from '../src/storage/progress.ts'

// 16 December 2026 falls in the Opening Day week, like the other salon tests.
const december = () => Date.UTC(2026, 11, 16)

function store(saved) {
  let raw = saved === undefined ? null : JSON.stringify(saved)
  return { getItem: () => raw, setItem: (_, value) => { raw = value } }
}
function open(st = store({ version: 1, cash: 5000, reputation: 20, owned: [], designs: [] })) {
  const game = new Salon(st, december)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female'), 'Alex'))
  return game
}
/** A salon whose team can run the shift, in Manager mode. */
function managed() {
  const game = open(store({ version: 1, cash: 6000, reputation: 20, owned: [], designs: [] }))
  for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  return game
}
/** Run the shift in town-sized steps until the staff close, or give up. */
function untilClosed(trip, game) {
  for (let i = 0; i < 20000 && game.state.phase !== 'closed'; i++) trip.tick(0.2)
  assert.equal(game.state.phase, 'closed')
}

test('the Nail supply store charges 15% less, rounded, for bottles, packs, cases, tools and handles', () => {
  assert.equal(storePrice(28), 24)
  assert.equal(storePrice(112), 95)
  assert.equal(storePrice(14), 12)
  assert.equal(storePrice(56), 48)
  const st = store({ version: 1, cash: 1000, reputation: 20, owned: [], designs: [] })
  const game = open(st)
  const cash = () => game.state.cash
  let before = cash()
  assert.ok(game.buySupply('velvet', false, true))
  assert.equal(before - cash(), 24)
  before = cash()
  assert.ok(game.buySupply('velvet', true, true))
  assert.equal(before - cash(), 95)
  assert.equal(game.state.units.velvet, 50 + 250)
  before = cash()
  assert.ok(game.buySupply('magnet', false, true))
  assert.equal(before - cash(), 10)
  before = cash()
  assert.ok(game.buyHandle('bonsai', true))
  assert.equal(before - cash(), 17)
  // The computer keeps its own prices.
  before = cash()
  assert.ok(game.buySupply('star'))
  assert.equal(before - cash(), 14)
  // Bought in town, delivered to the salon: a fresh load of the save holds it all.
  const again = open(st)
  assert.equal(again.state.units.velvet, 300)
  assert.ok(again.state.supplies.includes('magnet'))
  assert.ok(again.state.handles.includes('bonsai'))
  assert.equal(again.state.cash, 1000 - (24 + 95 + 10 + 17 + 14))
})

test('a page holding an older copy of the save cannot write it over a newer one', () => {
  // Two pages on one browser save, e.g. the town and the salon in another tab, each through its own shared store.
  const disk = store({ version: 1, cash: 1000, reputation: 20, owned: [], designs: [] })
  const seed = open(disk)
  assert.ok(seed.save())
  const town = sharedStore(disk), salon = sharedStore(disk)
  const inTown = new Salon(town, december), inSalon = new Salon(salon, december)
  // The salon tab buys Star charms first; the town's copy is now old.
  assert.ok(inSalon.buySupply('star'))
  assert.equal(town.stale, true)
  // The town's jade purchase is refused on disk instead of erasing the charms, and so is a plain save of its copy.
  inTown.buySupply('velvet', false, true)
  assert.equal(inTown.save(), false)
  const after = () => JSON.parse(disk.getItem()).state
  assert.equal(after().stores[0].units.star, 25)
  assert.equal(after().stores[0].units.velvet ?? 0, 0)
  assert.equal(after().cash, 1000 - 14)
  // Reloaded, the town sees the charms and its purchase goes through.
  const fresh = new Salon(town, december)
  assert.equal(town.stale, false)
  assert.ok(fresh.buySupply('velvet', false, true))
  assert.equal(after().stores[0].units.star, 25)
  assert.equal(after().stores[0].units.velvet, 50)
  assert.equal(after().cash, 1000 - 14 - 24)
  // The salon tab's copy is old now, so its write on a tab switch is refused too.
  assert.equal(salon.stale, true)
  assert.equal(inSalon.save(), false)
  assert.equal(after().stores[0].units.velvet, 50)
})

test('a page that lost the salon to another page writes nothing, even over an unchanged save', () => {
  const disk = store({ version: 1, cash: 1000, reputation: 20, owned: [], designs: [] })
  assert.ok(open(disk).save())
  const former = sharedStore(disk)
  const game = new Salon(former, december)
  const before = disk.getItem()
  former.close()
  assert.equal(former.stale, false)
  game.buySupply('velvet', false, true)
  assert.equal(game.save(), false)
  assert.equal(disk.getItem(), before)
})

test('a handle the owner cannot afford at the store price is refused', () => {
  const game = open(store({ version: 1, cash: 16, reputation: 20, owned: [], designs: [] }))
  assert.equal(game.buyHandle('bonsai', true), false)
  assert.equal(game.state.cash, 16)
  const exact = open(store({ version: 1, cash: 17, reputation: 20, owned: [], designs: [] }))
  assert.ok(exact.buyHandle('bonsai', true))
  assert.equal(exact.state.cash, 0)
})

test('before Manager mode the salon runs on while the owner is in town, and guests nobody serves leave', () => {
  const game = open()
  // Day one's clock waits for Lily's welcome, as inside; greet her and walk out with her seated at the desk.
  assert.ok(game.greet(game.state.guests[0].id))
  const trip = outing(game)
  const elapsed = game.state.elapsed
  trip.tick(0.2)
  assert.ok(game.state.elapsed > elapsed)
  assert.equal(trip.status()[0], 'élan is open without you · {time}')
  // Well before 17:00 (when closing counts everyone still at the door), a guest left waiting has given up.
  for (let i = 0; i < 20000 && game.state.elapsed < 100; i++) trip.tick(0.2)
  assert.equal(game.state.phase, 'open')
  assert.ok(game.state.missed > 0, 'a guest who waited with nobody to serve them left')
  for (let i = 0; i < 20000 && game.state.elapsed < game.state.duration; i++) trip.tick(0.2)
  // Lily still waits at the owner's desk, so élan stops seating but cannot close until the owner is back.
  assert.equal(game.state.phase, 'closing')
  assert.deepEqual(trip.status(), ['élan has stopped seating · A guest at your desk is waiting for you · {time}', evening(game)])
  assert.equal(trip.home(), './game.html?from=town')
})

test('walking out before welcoming Lily on day one: she waits like any guest, the clock runs, she leaves', () => {
  const game = open()
  const [lily] = game.state.guests
  assert.equal(lily.patience, -1)
  // Inside, the first day waits for her welcome.
  game.tick(5)
  assert.equal(game.state.elapsed, 0)
  assert.ok(game.stepOut())
  assert.ok(lily.patience > 0)
  const trip = outing(game)
  trip.tick(0.2)
  assert.ok(game.state.elapsed > 0)
  trip.tick(10)
  // Walking out again (back in, out again) does not renew her patience.
  const left = lily.patience
  assert.equal(game.stepOut(), false)
  assert.equal(lily.patience, left)
  for (let i = 0; i < 2000 && game.state.guests.includes(lily); i++) trip.tick(0.2)
  assert.ok(!game.state.guests.includes(lily), 'Lily gave up waiting')
  assert.equal(game.state.missed, 1)
  assert.equal(game.state.phase, 'open')
})

test('a guest left waiting to pay with no cashier holds closing, with their bill kept, until the owner is back', () => {
  const game = open()
  const [lily] = game.state.guests
  assert.ok(game.greet(lily.id))
  assert.ok(game.start(lily.id))
  const bill = game.finish(lily.id, 90)
  assert.equal(lily.location, 'till')
  const trip = outing(game)
  for (let i = 0; i < 20000 && game.state.elapsed < game.state.duration; i++) trip.tick(0.2)
  assert.equal(game.state.phase, 'closing')
  assert.deepEqual(trip.status(), ['élan has stopped seating · A guest is waiting at the register for you · {time}', evening(game)])
  assert.deepEqual(game.checkout(lily.id), bill)
  assert.equal(game.state.phase, 'closed')
})

test('in Manager mode the staff keep the salon open in town and close it at 17:00', () => {
  const game = managed()
  const trip = outing(game)
  const elapsed = game.state.elapsed
  trip.tick(0.2)
  assert.ok(game.state.elapsed > elapsed)
  assert.equal(trip.status()[0], 'Staff are running élan · {time}')
  assert.match(trip.status()[1].time, /^(09|1[0-6]):[0-5]\d$/)
  assert.equal(trip.home(), './game.html?from=town')
  untilClosed(trip, game)
  // The report came due while the owner was out: the save marks it unread, so élan's door opens it.
  assert.deepEqual(trip.status(), ['élan has closed · Your day report is waiting · {time}', evening(game)])
  assert.equal(game.state.report.unread, true)
  assert.equal(trip.home(), './game.html?from=town')
})

test('a report that came due in town is still waiting after the town reloads', () => {
  const st = store({ version: 1, cash: 6000, reputation: 20, owned: [], designs: [] })
  const game = open(st)
  for (const role of ['junior', 'greeter', 'cashier', 'cleaner']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  untilClosed(outing(game), game)
  game.save()
  // A fresh page reads the saved report's read status, with nothing carried in the URL.
  const reloaded = outing(open(st))
  assert.equal(reloaded.reportDue, true)
  assert.deepEqual(reloaded.status(), ['élan has closed · Your day report is waiting · {time}', evening(open(st))])
})

test('the morning header says when élan opens, on the salon clock', () => {
  const game = managed()
  untilClosed(outing(game), game)
  assert.equal(game.sleep(), 'slept')
  const trip = outing(game)
  assert.deepEqual(trip.status(), ['élan opens at 09:00 · {time}', { time: '07:00' }])
  trip.tick(10)
  assert.deepEqual(trip.status(), ['élan opens at 09:00 · {time}', { time: '07:35' }])
})

test('waking after a bedtime loan tells only the loan; there is no morning summary', () => {
  const game = managed()
  untilClosed(outing(game), game)
  game.readReport()
  game.state.cash = 0
  assert.equal(game.sleep(), 'slept')
  const loan = wakingLoan(game.state)
  assert.ok(loan > 0)
  assert.equal(loan, game.state.report.loan)
  game.readReport()
  assert.equal(wakingLoan(game.state), 0)
})

test('waking after a night with no loan says nothing, even if the closing report was never read', () => {
  const game = managed()
  untilClosed(outing(game), game)
  game.state.cash = 5000
  assert.equal(game.sleep(), 'slept')
  assert.equal(game.state.report.unread, true)
  assert.equal(wakingLoan(game.state), 0)
})

test('the shift pauses while a store is open, as at the salon computer', () => {
  const game = managed()
  const trip = outing(game)
  const elapsed = game.state.elapsed
  trip.tick(0.2, true)
  assert.equal(game.state.elapsed, elapsed)
  trip.tick(0.2)
  assert.ok(game.state.elapsed > elapsed)
})

test('a set waiting at the owner’s desk holds the shift, and the street says so', () => {
  const game = managed()
  const trip = outing(game)
  for (let i = 0; i < 20000 && !game.state.guests.length; i++) trip.tick(0.2)
  const guest = game.state.guests[0]
  assert.ok(guest)
  // As after a reload mid-manicure: the owner's own confirmed order, not handed to staff.
  Object.assign(guest, { location: 'station', station: 0, order: guest.offers[0], staff: false })
  const elapsed = game.state.elapsed
  trip.tick(0.2)
  assert.equal(game.state.elapsed, elapsed)
  assert.deepEqual(trip.status(), ['Your salon is paused · A set at your desk is waiting for you'])
})

test('a report already seen before walking out does not open again', () => {
  const game = managed()
  untilClosed(outing(game), game)
  game.readReport()
  const trip = outing(game)
  assert.equal(trip.reportDue, false)
  assert.deepEqual(trip.status(), ['élan is closed for the night · {time}', { time: '17:00' }])
  assert.equal(trip.home(), './game.html?from=town')
})

test('the town brightens from 07:00 to 09:00, the same dawn as the salon', () => {
  const game = managed()
  untilClosed(outing(game), game)
  assert.equal(game.sleep(), 'slept')
  const trip = outing(game)
  assert.equal(trip.dusk(), 1) // 07:00
  game.state.morning = morningSeconds / 2 // 08:00
  const dawn = trip.dusk()
  assert.ok(dawn > 0 && dawn < 1, String(dawn))
  game.state.morning = morningSeconds - 1e-3
  assert.ok(trip.dusk() < dawn)
})

test('the town is lit by the salon clock: day until mid-afternoon, dusk towards 17:00, night once closed', () => {
  const game = managed()
  const trip = outing(game)
  const at = share => { game.state.elapsed = game.state.duration * share; return trip.dusk() }
  assert.equal(at(0), 0)
  assert.equal(at(0.75), 0) // 15:00
  const late = at(0.9) // 16:12
  assert.ok(late > 0.3 && late < 0.7, String(late))
  assert.ok(at(0.97) > late)
  assert.equal(at(1), 1) // 17:00
  untilClosed(trip, game)
  assert.equal(trip.dusk(), 1)
})

test('closing early in the morning with a guest still seated keeps the town in daylight', () => {
  const game = open()
  const guest = game.state.guests[0]
  assert.ok(game.greet(guest.id))
  assert.ok(game.closeEarly())
  assert.equal(game.state.phase, 'closing')
  assert.equal(outing(game).dusk(), 0)
})
