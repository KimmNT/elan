import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// Simulate the browser media boundary. No recordings are fetched or played.
const page = new EventTarget()
const data = new Map()
const fetched = []
const store = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
let media
class AudioElement extends EventTarget {
  paused = true
  duration = 90
  readyState = 1
  ended = false
  time = 0
  source = ''
  operations = []
  get currentTime() { return this.time }
  set currentTime(value) { this.operations.push('seek'); this.time = value }
  get src() { return this.source }
  set src(value) { this.operations.push('source'); this.source = value }
  constructor() { super(); media = this }
  play() { this.operations.push('play'); this.paused = false; this.dispatchEvent(new Event('playing')); return Promise.resolve() }
  pause() { this.operations.push('pause'); this.paused = true; this.dispatchEvent(new Event('pause')) }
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
  fetch: async src => { fetched.push(src); return { ok: false } },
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
    const retuned = state.title
    assert.notEqual(retuned, title)
    player.setPlace('salon')
    player.radio.toggle()
    assert.equal(state.title, retuned)
    assert.equal(state.playing, true)
    assert.equal(media.currentTime, 0)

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

test('the playing radio keeps the same media source, queue, and position when walking in or out', async () => {
  data.clear()
  fetched.length = 0
  const player = createPlayer('street', { owns: () => true, musicBox: () => true, season: () => 'Rainy season' })
  let state
  const unsubscribe = player.radio.subscribe(next => { state = next })
  try {
    page.dispatchEvent(new Event('pointerdown'))
    await Promise.resolve()
    media.currentTime = 29
    const before = { ...state }, src = media.src, queue = data.get('elan.music')
    media.operations.length = 0
    player.setPlace('decor')
    await new Promise(resolve => setTimeout(resolve, 650))
    player.setPlace('street')
    player.setPlace('salon')
    assert.deepEqual(media.operations, [])
    assert.equal(media.src, src)
    assert.equal(media.currentTime, 29)
    assert.equal(data.get('elan.music'), queue)
    assert.deepEqual(state, before)
    assert.equal(state.playing, true)
    assert.ok(fetched.some(src => src.endsWith('/decor.mp3')))
    assert.ok(fetched.some(src => src.endsWith('/salon.mp3')))
  } finally {
    unsubscribe()
    player.stop()
  }
})

test('travel carries playback or a manual pause to the next page only', async () => {
  data.clear()
  const session = new Map()
  page.sessionStorage = {
    getItem: key => session.get(key) ?? null,
    setItem: (key, value) => session.set(key, value),
    removeItem: key => session.delete(key),
  }
  const hooks = { owns: () => true, musicBox: () => true, season: () => 'Christmas' }
  let player = createPlayer('street', hooks)
  try {
    page.dispatchEvent(new Event('pointerdown'))
    await Promise.resolve()
    media.currentTime = 13
    const track = media.src
    player.prepareTravel()
    player.stop()
    player = createPlayer('salon', hooks)
    await Promise.resolve()
    assert.equal(media.paused, false)
    assert.equal(media.src, track)
    assert.equal(media.currentTime, 13)

    media.currentTime = 21
    player.radio.toggle()
    player.prepareTravel()
    player.stop()
    player = createPlayer('street', hooks)
    page.dispatchEvent(new Event('pointerdown'))
    assert.equal(media.paused, true)
    player.radio.toggle()
    assert.equal(media.src, track)
    assert.equal(media.currentTime, 21)
    assert.equal(media.paused, false)
    player.stop()

    player = createPlayer('salon', hooks)
    assert.equal(media.paused, true)
  } finally {
    player.stop()
    delete page.sessionStorage
  }
})
