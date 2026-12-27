import test from 'node:test'
import assert from 'node:assert/strict'
import { salonEffects } from '../src/audio/salon-effects.ts'

test('salon effects start at the current counts and play once per arrival group and payment', () => {
  const state = { day: 2, arrived: 4, receipts: [{}] }
  const heard = []
  const listen = salonEffects(state, name => heard.push(name))
  listen(state, true)
  assert.deepEqual(heard, [])
  state.arrived += 2
  state.receipts.push({}, {})
  listen(state, true)
  listen(state, true)
  assert.deepEqual(heard, ['door', 'coins', 'coins'])
})

test('muted frames, bedtime retry, a different day and re-entry leave no effects queued', () => {
  const state = { day: 2, arrived: 3, receipts: [] }
  const heard = []
  const play = name => heard.push(name)
  const listen = salonEffects(state, play)
  state.arrived++
  state.receipts.push({})
  listen(state, false)
  listen(state, false)
  listen(state, true)
  const next = { day: 3, arrived: 6, receipts: [{}, {}] }
  listen(next, true)
  salonEffects(next, play)(next, true)
  assert.deepEqual(heard, [])
})
