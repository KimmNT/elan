import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultSound, readSound, writeSound, soundKey } from '../src/audio/prefs.ts'

function memory(initial = {}) {
  const data = { ...initial }
  return { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v) }, data }
}

test('defaults: music 60%, place sounds 100% (mixed quietly already), effects 80%, all on', () => {
  assert.equal(soundKey, 'elan.sound')
  assert.deepEqual(defaultSound, {
    music: { on: true, volume: 0.6 }, places: { on: true, volume: 1 }, effects: { on: true, volume: 0.8 },
  })
  assert.deepEqual(readSound(memory()), defaultSound)
})

test('stored choices come back, and writing keeps them', () => {
  const store = memory()
  const mine = { music: { on: false, volume: 0.2 }, places: { on: true, volume: 1 }, effects: { on: true, volume: 0 } }
  assert.equal(writeSound(store, mine), true)
  assert.deepEqual(readSound(store), mine)
})

test('damaged or partial values fall back one field at a time', () => {
  const store = memory({ 'elan.sound': JSON.stringify({ music: { on: 'yes', volume: 3 }, places: null, effects: { volume: 0.5 } }) })
  assert.deepEqual(readSound(store), {
    music: { on: true, volume: 1 }, places: { on: true, volume: 1 }, effects: { on: true, volume: 0.5 },
  })
  assert.deepEqual(readSound(memory({ 'elan.sound': 'not json' })), defaultSound)
  assert.deepEqual(readSound(memory({ 'elan.sound': JSON.stringify({ music: { volume: -1 } }) })).music, { on: true, volume: 0 })
})

test('storage that throws or is missing still gives the defaults, and a failed write says so', () => {
  const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') } }
  assert.deepEqual(readSound(broken), defaultSound)
  assert.deepEqual(readSound(null), defaultSound)
  assert.equal(writeSound(broken, defaultSound), false)
})

test('reading returns a fresh copy, never the shared defaults', () => {
  const a = readSound(memory())
  a.music.volume = 0
  assert.equal(defaultSound.music.volume, 0.6)
})
