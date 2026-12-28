import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// Simulate the browser media boundary. No recordings are fetched or played.
const page = new EventTarget()
const data = new Map()
const store = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
let media
class AudioElement extends EventTarget {
  paused = true
  duration = 90
  currentTime = 0
  readyState = 1
  ended = false
  src = ''
  constructor() { super(); media = this }
  play() { this.paused = false; this.dispatchEvent(new Event('playing')); return Promise.resolve() }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')) }
}
class Gain {
  gain = { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }
  connect(node) { return node }
}
class Context {
  state = 'running'
  currentTime = 0
  destination = {}
  createGain() { return new Gain() }
  createMediaElementSource() { return new Gain() }
  close() { this.state = 'closed'; return Promise.resolve() }
}

Object.assign(globalThis, {
  window: page,
  document: { hidden: false, documentElement: {}, baseURI: 'https://example.invalid/' },
  localStorage: store,
  Audio: AudioElement,
  AudioContext: Context,
  addEventListener: page.addEventListener.bind(page),
  removeEventListener: page.removeEventListener.bind(page),
  fetch: async () => ({ ok: false }),
})
Object.assign(page, { localStorage: store, setInterval, setTimeout })
// The production player imports its Vite stylesheet, which Node does not load.
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    return nextLoad(url, context)
  },
})
const { createPlayer } = await import('../src/audio/player.ts')
const { tracks } = await import('../src/content/sound.ts')
const { soundOptions } = await import('../src/audio/prefs.ts')
tracks.push({ id: 'test-b', src: '/test-b.mp3', title: 'Track B' }, { id: 'test-c', src: '/test-c.mp3', title: 'Track C' })

test('radio unlocks the local queue, remembers a paused position and restores free piano after reset', async () => {
  let box = false
  const player = createPlayer('salon', { owns: () => true, musicBox: () => box, season: () => 'Rainy season' })
  let state
  const unsubscribe = player.radio.subscribe(next => { state = next })
  try {
    assert.deepEqual(state, { title: 'By the Window', index: 0, count: 1, playing: false, enabled: true, video: false })
    page.dispatchEvent(new Event('pointerdown'))
    await Promise.resolve()
    assert.equal(state.playing, true)
    media.currentTime = 10
    player.radio.skip(1)
    player.radio.toggle()
    assert.equal(state.title, 'By the Window')
    assert.equal(media.currentTime, 10)
    assert.equal(state.playing, true)

    box = true
    player.refresh()
    assert.equal(state.count, 3)
    assert.equal(media.currentTime, 10)
    player.radio.skip(1)
    await Promise.resolve()
    assert.notEqual(state.title, 'By the Window')
    assert.equal(media.currentTime, 0)
    const title = state.title
    media.currentTime = 20
    player.radio.toggle()
    assert.equal(state.playing, false)
    assert.equal(media.currentTime, 20)
    player.radio.toggle()
    await Promise.resolve()
    assert.equal(state.title, title)
    assert.equal(state.playing, true)
    assert.equal(media.currentTime, 20)

    soundOptions.set('music', false)
    player.radio.skip(-1)
    player.radio.toggle()
    assert.equal(state.enabled, false)
    assert.equal(state.title, title)
    assert.equal(state.playing, false)
    soundOptions.set('music', true)
    assert.equal(state.playing, true)
    assert.equal(media.currentTime, 20)

    player.radio.skip(-1)
    assert.equal(state.title, 'By the Window')
    player.radio.skip(1)
    assert.equal(state.title, title)
    media.currentTime = 31
    player.radio.toggle()
    player.setPlace('cafe')
    assert.equal(state.playing, false)
    player.radio.skip(1)
    assert.equal(state.playing, false)
    player.setPlace('salon')
    player.radio.toggle()
    assert.equal(state.title, title)
    assert.equal(state.playing, true)
    assert.equal(media.currentTime, 31)

    box = false
    player.refresh()
    assert.equal(state.count, 1)
    assert.equal(state.title, 'By the Window')
    assert.equal(state.playing, true)
    assert.match(media.src, /by-the-window\.mp3$/)
  } finally {
    unsubscribe()
    player.stop()
  }
})
