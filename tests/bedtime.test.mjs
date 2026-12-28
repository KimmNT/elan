import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { sharedStore } from '../src/storage/progress.ts'
import { clockMinutes } from '../src/game/clock.ts'
import { playHere } from '../src/ui/elsewhere.ts'
import { commitSleep, cutoff, sleeper } from '../src/ui/bedtime.ts'

// playHere claims the salon in localStorage and listens for other pages' claims: give node both.
const listeners = []
beforeEach(() => {
  const items = new Map()
  globalThis.localStorage = {
    getItem: k => items.has(k) ? items.get(k) : null,
    setItem: (k, v) => { items.set(k, String(v)) },
    removeItem: k => { items.delete(k) },
  }
  globalThis.addEventListener = (type, fn) => listeners.push([type, fn])
  globalThis.removeEventListener = (type, fn) => {
    const at = listeners.findIndex(([t, f]) => t === type && f === fn)
    if (at >= 0) listeners.splice(at, 1)
  }
})

const december = () => Date.UTC(2026, 11, 16)
function storage() {
  let raw = null, broken = false
  return {
    getItem: () => raw,
    setItem: (_, next) => { if (broken) throw new Error('quota'); raw = next },
    get raw() { return raw }, set raw(v) { raw = v },
    set broken(on) { broken = on },
  }
}
/** Day one closed at 09:00 with 100 coins, on a page sharing the save like the salon and the town do. */
function closed() {
  const disk = storage()
  const first = new Salon(disk, december)
  assert.ok(first.setLook(defaultLook('female')))
  assert.ok(first.closeEarly())
  const save = JSON.parse(disk.raw)
  save.state.cash = 100
  disk.raw = JSON.stringify(save)
  const tracked = sharedStore(disk)
  const game = new Salon(tracked, december)
  return { game, disk, tracked }
}
const checks = (game, tracked, here) => ({ stillHere: here.stillHere, day: game.state.day, stale: () => tracked.stale })

test("another page's claim stops the commit before the storage event", () => {
  const { game, disk, tracked } = closed()
  const here = playHere(() => {})
  assert.equal(here.stillHere(), true)
  const check = checks(game, tracked, here)
  localStorage.setItem('elan.active', 'another page') // no storage event yet, and the save is untouched
  const bytes = disk.raw
  assert.equal(commitSleep(game, check), 'lost')
  assert.equal(disk.raw, bytes)
  assert.equal(game.state.cash, 100)
  assert.equal(game.state.day, 1)
})

test('a local write failure is not a takeover and Retry settles once', () => {
  const { game, disk, tracked } = closed()
  const here = playHere(() => {})
  const check = checks(game, tracked, here)
  disk.broken = true
  assert.equal(commitSleep(game, check), 'unsaved')
  assert.equal(game.state.day, 1)
  disk.broken = false
  assert.equal(commitSleep(game, check), 'slept')
  assert.equal(game.state.day, 2)
  assert.equal(game.state.cash, 68, 'the bills were paid once')
})

test('a cutoff write that fails holds the walk and can be retried', () => {
  const { game, disk, tracked } = closed()
  const here = playHere(() => {})
  const check = checks(game, tracked, here)
  disk.broken = true
  game.tick(100000)
  assert.equal(game.bedtimeDue, true)
  assert.equal(game.unsaved, true)
  assert.equal(cutoff(game, check), 'unsaved')
  disk.broken = false
  assert.equal(cutoff(game, check), 'ready')
  const saved = JSON.parse(disk.raw).state
  assert.equal(clockMinutes({ ...saved.clock, phase: saved.stores[0].phase }), 1440, 'the cutoff is on disk')
})

test('a changed save with a valid claim cancels without a takeover', () => {
  const { game, disk, tracked } = closed()
  const here = playHere(() => {})
  const check = checks(game, tracked, here)
  game.tick(100000)
  assert.equal(cutoff(game, check), 'ready')
  const save = JSON.parse(disk.raw)
  save.state.cash = 7 // another page wrote the save
  disk.raw = JSON.stringify(save)
  assert.equal(cutoff(game, check), 'stale')
  assert.equal(commitSleep(game, check), 'stale')
  assert.equal(JSON.parse(disk.raw).state.cash, 7, 'nothing was paid over the newer save')
  assert.equal(here.stillHere(), true)
})

test('midnight sleep works with a guest still at the desk', () => {
  const disk = storage()
  const first = new Salon(disk, december)
  assert.ok(first.setLook(defaultLook('female')))
  assert.ok(first.greet(1))
  assert.ok(first.closeEarly())
  const tracked = sharedStore(disk)
  const game = new Salon(tracked, december)
  const here = playHere(() => {})
  const check = checks(game, tracked, here)
  game.tick(100000)
  assert.equal(game.state.phase, 'closing')
  assert.equal(game.canSleep(), 'open')
  assert.equal(cutoff(game, check), 'ready')
  assert.equal(commitSleep(game, check), 'slept')
  assert.equal(game.state.phase, 'morning')
})

test('a sleep called every frame writes once and waits for Retry after a failure', () => {
  const { game, disk, tracked } = closed()
  const here = playHere(() => {})
  const check = checks(game, tracked, here)
  let writes = 0
  const write = disk.setItem
  disk.setItem = (k, v) => { write(k, v); writes++ }
  const retries = [], events = []
  const sleep = sleeper(() => game, check, {
    wake: () => events.push('wake'),
    retry: again => retries.push(again),
    reload: () => events.push('reload'),
  })
  disk.broken = true
  sleep(); sleep(); sleep() // the frame loop calls it again while the Retry dialog is up
  assert.equal(retries.length, 1, 'one Retry dialog')
  assert.equal(writes, 0)
  assert.equal(game.state.day, 1)
  disk.broken = false
  sleep() // still waiting for the player's Retry: no write
  assert.equal(writes, 0)
  retries[0]()
  assert.deepEqual(events, ['wake'])
  assert.equal(writes, 1)
  sleep(); sleep() // frames before the waking page loads: no reload over it, no second sleep
  assert.deepEqual(events, ['wake'])
  assert.equal(writes, 1)
  assert.equal(game.state.day, 2)
})
