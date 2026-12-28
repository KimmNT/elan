import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Salon } from '../src/game/salon.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { sharedStore } from '../src/storage/progress.ts'
import { lessonCost, passScore, permitCost } from '../src/content/study.ts'

const now = () => Date.UTC(2026, 11, 16)
const lessons = ['area', 'pressure', 'strokes']
function storage(raw = JSON.stringify({ version: 1, cash: 500, reputation: 20, owned: [], designs: [] })) {
  const disk = {
    broken: false, writes: 0, getItem: () => raw,
    setItem: (_, next) => { if (disk.broken) throw Error('quota'); raw = next; disk.writes++ }
  }
  return disk
}
function open(disk = storage()) {
  const game = new Salon(disk, now)
  if (!game.state.look) assert.ok(game.setLook(defaultLook('female')))
  return game
}
function passAll(game) {
  for (const lesson of lessons) assert.equal(game.studySpa(lesson, 70), 'passed')
}

test('each valid lesson attempt costs 15 Stamina, passes at 70 and stays passed', () => {
  assert.deepEqual([lessonCost, passScore, permitCost], [15, 70, 100])
  const disk = storage()
  const game = open(disk)
  assert.deepEqual(game.state.spaLessons, [])
  assert.equal(game.studySpa('area', 69.99), 'failed')
  assert.equal(game.state.stamina, 85)
  assert.deepEqual(game.state.spaLessons, [])
  assert.equal(game.studySpa('area', 70), 'passed')
  const writes = disk.writes
  assert.equal(game.studySpa('area', 100), 'done')
  assert.equal(disk.writes, writes)
  assert.equal(game.state.stamina, 70)
  assert.equal(game.state.cash, 500)
  const loaded = open(disk)
  assert.deepEqual(loaded.state.spaLessons, ['area'])
  assert.equal(loaded.state.stamina, 70)
})

test('invalid results cost nothing, and exactly 15 Stamina is enough', () => {
  const disk = storage()
  const game = open(disk)
  const writes = disk.writes
  for (const [lesson, score] of [['unknown', 100], ['area', NaN], ['area', Infinity], ['area', -1], ['area', 101], ['area', '70']]) {
    assert.equal(game.studySpa(lesson, score), 'failed')
  }
  assert.equal(game.state.stamina, 100)
  assert.equal(disk.writes, writes)
  game.state.stamina = 15
  assert.equal(game.studySpa('pressure', 100), 'passed')
  assert.equal(game.state.stamina, 0)
  assert.equal(game.studySpa('strokes', 70), 'tired')
  assert.equal(game.studySpa('pressure', 100), 'done')
})

test('the permit requires all passes even with Manager mode and can be issued only once', () => {
  const disk = storage()
  const game = open(disk)
  assert.equal(game.studySpa('area', 70), 'passed', 'study is available before Manager mode')
  for (const role of ['junior', 'greeter', 'cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  assert.equal(game.buySpaPermit(), 'untrained')
  assert.equal(game.studySpa('pressure', 70), 'passed')
  assert.equal(game.studySpa('strokes', 100), 'passed')
  game.state.cash = 99
  assert.equal(game.buySpaPermit(), 'poor')
  game.state.cash = 100
  const spent = game.state.spent
  const writes = disk.writes
  assert.equal(game.buySpaPermit(), 'issued')
  assert.equal(game.state.cash, 0)
  assert.equal(game.state.spent, spent + 100)
  assert.equal(disk.writes, writes + 1)
  assert.equal(game.buySpaPermit(), 'done')
  const loaded = open(disk)
  assert.equal(loaded.state.spaPermit, true)
  assert.equal(loaded.buySpaPermit(), 'done')
  assert.equal(disk.writes, writes + 1)
})

test('a failed save rolls back both passed and failed attempts and a permit purchase', () => {
  const disk = storage()
  const game = open(disk)
  let bytes = disk.getItem()
  disk.broken = true
  for (const score of [69, 70]) {
    assert.equal(game.studySpa('area', score), 'unsaved')
    assert.equal(game.state.stamina, 100)
    assert.deepEqual(game.state.spaLessons, [])
    assert.equal(disk.getItem(), bytes)
  }
  disk.broken = false
  passAll(game)
  bytes = disk.getItem()
  const spent = game.state.spent
  disk.broken = true
  assert.equal(game.buySpaPermit(), 'unsaved')
  assert.equal(game.state.spaPermit, false)
  assert.equal(game.state.cash, 500)
  assert.equal(game.state.spent, spent)
  assert.equal(disk.getItem(), bytes)
  disk.broken = false
  assert.ok(game.save())
  assert.equal(open(disk).state.spaPermit, false)
})

test('stale pages cannot replace newer passes or charge another permit', () => {
  const disk = storage()
  open(disk)
  const first = open(sharedStore(disk))
  const stale = open(sharedStore(disk))
  passAll(first)
  const bytes = disk.getItem()
  assert.equal(stale.studySpa('pressure', 70), 'unsaved')
  assert.equal(stale.state.stamina, 100)
  assert.deepEqual(stale.state.spaLessons, [])
  assert.equal(disk.getItem(), bytes)
  const other = open(sharedStore(disk))
  assert.equal(first.buySpaPermit(), 'issued')
  const issued = disk.getItem()
  assert.equal(other.buySpaPermit(), 'unsaved')
  assert.equal(other.state.cash, 500)
  assert.equal(other.state.spaPermit, false)
  assert.equal(disk.getItem(), issued)
  assert.equal(open(disk).state.cash, 400)
})

test('the permit counts once in the report and ordinary bedtime borrowing covers the shortfall', () => {
  const disk = storage(JSON.stringify({ version: 1, cash: 100, reputation: 0, owned: [], designs: [] }))
  const game = open(disk)
  passAll(game)
  assert.ok(game.closeEarly())
  assert.equal(game.buySpaPermit(), 'issued')
  assert.equal(game.state.studio.debt, 0)
  assert.equal(game.sleep(), 'slept')
  assert.equal(game.state.cash, 468)
  assert.equal(game.state.report.spent, 100)
  assert.equal(game.state.report.loan, 500)
  assert.equal(game.state.report.billsPaid, 32)
  const loaded = open(disk)
  assert.deepEqual(loaded.state.spaLessons, lessons)
  assert.equal(loaded.state.spaPermit, true)
  assert.equal(loaded.state.stamina, 100)
  assert.equal(loaded.state.studio.debt, 500)
})

test('old flat and nested saves keep progress and start without spa qualifications', () => {
  for (const name of ['flat-v16.json', 'flat-v17.json', 'stores-v18.json']) {
    const disk = storage(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'))
    const game = open(disk)
    assert.deepEqual(game.state.till, [2])
    assert.equal(game.state.musicBox, true)
    assert.deepEqual(game.state.spaLessons, [])
    assert.equal(game.state.spaPermit, false)
    assert.equal(game.studySpa('area', 70), 'passed')
    assert.equal(JSON.parse(disk.getItem()).version, 20)
    assert.deepEqual(open(disk).state.spaLessons, ['area'])
    assert.deepEqual(open(disk).state.till, [2])
  }
})

test('damaged spa fields are repaired without losing unrelated progress or granting a permit', () => {
  const disk = storage()
  const game = open(disk)
  assert.ok(game.save())
  const save = JSON.parse(disk.getItem())
  save.state.spaLessons = ['area', 'area', 'unknown', null, 'pressure']
  save.state.spaPermit = true
  const loaded = open(storage(JSON.stringify(save)))
  assert.deepEqual(loaded.state.spaLessons, ['area', 'pressure'])
  assert.equal(loaded.state.spaPermit, false)
  assert.equal(loaded.state.cash, 500)
  assert.equal(loaded.buySpaPermit(), 'untrained')
  save.state.spaLessons = null
  const empty = open(storage(JSON.stringify(save)))
  assert.deepEqual(empty.state.spaLessons, [])
  assert.equal(empty.state.spaPermit, false)
})

test('Start over clears the spa passes and permit with the owner', () => {
  const disk = storage()
  const game = open(disk)
  passAll(game)
  assert.equal(game.buySpaPermit(), 'issued')
  game.reset()
  const reloaded = new Salon(disk, now)
  assert.deepEqual(reloaded.state.spaLessons, [])
  assert.equal(reloaded.state.spaPermit, false)
})
