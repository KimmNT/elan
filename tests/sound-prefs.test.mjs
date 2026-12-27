import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultSound, readSound, writeSound, soundKey, soundControls } from '../src/audio/prefs.ts'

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

test('controls persist immediately, preserve volumes, notify and return independent snapshots', () => {
  const store = memory({ [soundKey]: JSON.stringify({ music: { on: true, volume: 0.25 } }) })
  const controls = soundControls(store, null)
  let calls = 0
  const unsubscribe = controls.subscribe(() => calls++)
  assert.equal(controls.set('music', false), true)
  assert.deepEqual(readSound(store).music, { on: false, volume: 0.25 })
  assert.equal(controls.set('music', true), true)
  const snapshot = controls.get()
  snapshot.music.volume = 0
  assert.equal(controls.get().music.volume, 0.25)
  unsubscribe()
  controls.set('places', false)
  assert.equal(calls, 2)
})

test('failed writes keep choices for the page and enabling zero volume restores its default', () => {
  const broken = { getItem: () => JSON.stringify({ effects: { on: false, volume: 0 } }), setItem: () => { throw Error('full') } }
  const controls = soundControls(broken, null)
  assert.equal(controls.set('effects', true), false)
  assert.deepEqual(controls.get().effects, defaultSound.effects)
  assert.equal(controls.set('music', false), false)
  assert.equal(controls.get().effects.on, true)
})

test('storage events update this page and notify subscribers, including clear', () => {
  const events = new EventTarget()
  const controls = soundControls(memory(), events)
  let calls = 0
  controls.subscribe(() => calls++)
  const emit = (key, newValue) => {
    const event = new Event('storage')
    Object.assign(event, { key, newValue })
    events.dispatchEvent(event)
  }
  emit('elsewhere', null)
  emit(soundKey, JSON.stringify({ places: { on: false, volume: 0.3 } }))
  assert.deepEqual(controls.get().places, { on: false, volume: 0.3 })
  emit(null, null)
  assert.deepEqual(controls.get(), defaultSound)
  assert.equal(calls, 2)
})
