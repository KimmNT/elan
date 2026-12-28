import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultLook } from '../src/content/wardrobe.ts'
import { clockMinutes, midnight, opens, shiftEnd, wake } from '../src/game/clock.ts'
import { simulationSeconds, countdown } from '../src/game/pace.ts'
import { Salon } from '../src/game/salon.ts'

function morning() {
  const game = new Salon({ getItem: () => null, setItem() {} }, () => Date.UTC(2026, 11, 16))
  assert.ok(game.setLook(defaultLook('female')))
  assert.ok(game.closeEarly())
  assert.equal(game.sleep(), 'slept')
  return game
}

function advance(game, realSeconds, minutes) {
  game.tick(realSeconds, minutes)
}

test('countdowns use real seconds and handle staff work crossing 17:00', () => {
  const state = { phase: 'open', elapsed: 90, duration: 120 }
  assert.deepEqual([8,12,16].map(m => countdown(state, 30, m)), [120,180,240])
  assert.equal(countdown(state, 32, 8), 127)
  assert.equal(countdown({ ...state, phase: 'closing' }, 2, 16), 14)
})

function at(game, expected) {
  const actual = clockMinutes(game.state)
  assert.ok(Math.abs(actual - expected) < 1e-6, `expected ${expected} clock minutes, got ${actual}`)
}

for (const minutes of [8, 12, 16]) {
  const hour = minutes * 60 / 8
  test(`${minutes}-minute shift reaches opening, closing and midnight at 60 fps`, () => {
    const game = morning()
    const frames = hours => {
      for (let i = 0; i < hours * hour * 60; i++) advance(game, 1 / 60, minutes)
    }
    frames(2)
    assert.equal(game.state.phase, 'open')
    at(game, opens)
    frames(8)
    assert.equal(game.state.phase, 'closed')
    at(game, shiftEnd)
    frames(7)
    assert.ok(game.bedtimeDue)
    at(game, midnight)
  })

  test(`${minutes}-minute pace splits a frame across both boundaries`, () => {
    const game = morning()
    advance(game, 1.5 * hour, minutes)
    at(game, wake + 90)
    advance(game, 9 * hour, minutes)
    at(game, shiftEnd + 30)
    assert.equal(game.state.elapsed, game.state.duration)
  })
}

test('a single shift frame reaches closing even after splitting at fractional arrival times', () => {
  const game = morning()
  game.state.expected = 14
  advance(game, 120, 8)
  advance(game, 480, 8)
  assert.equal(game.state.phase, 'closed')
  at(game, shiftEnd)
})

test('a pace change preserves shift progress and early closing starts evening time immediately', () => {
  const game = morning()
  advance(game, 180, 8)
  at(game, 600)
  advance(game, 120, 16)
  at(game, 660)
  assert.ok(game.greet(game.state.guests[0].id))
  assert.ok(game.closeEarly())
  assert.equal(game.state.phase, 'closing')
  const elapsed = game.state.elapsed
  advance(game, 90, 12)
  at(game, 720)
  assert.equal(game.state.elapsed, elapsed)
})

test('conversion uses the saved duration without editing it and ignores invalid frames', () => {
  const state = Object.freeze({ phase: 'open', elapsed: 90, duration: 180, morning: 0 })
  assert.equal(simulationSeconds(state, 120, 8), 45)
  for (const seconds of [0, -1, NaN, Infinity]) assert.equal(simulationSeconds(state, seconds, 8), 0)
})
