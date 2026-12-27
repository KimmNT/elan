import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seasonalControls } from '../src/audio/seasonal.ts'

const lists = {
  Christmas: [
    'https://www.youtube.com/watch?list=ideas&v=fake_Xmas01',
    'https://youtu.be/fake_Xmas01?t=7',
    'https://youtube.com/shorts/fake-Xmas02',
    'https://www.youtube.com/embed/fake_Xmas03?start=3',
  ],
  Halloween: ['https://youtu.be/fake_Hall01'],
  'Rainy season': [
    'https://youtube.com.example.org/watch?v=fake_Rain01',
    'https://youtu.be@example.org/fake_Rain01',
    'https://example.org/shorts/fake_Rain01',
    'http://youtu.be/fake_Rain01',
    'https://youtu.be/fake_Rain01/extra',
    'https://youtube.com/watch?v=short',
    'https://youtube.com/watch?v=fake_Rain0!',
    'fake_Rain01',
  ],
}

test('piano is free by default and anyone can select a configured season in playlist order', () => {
  const music = seasonalControls(lists)
  assert.equal(music.musicSource(false), 'piano')
  assert.equal(music.musicSource(true), 'piano')
  assert.deepEqual(music.seasonalVideos(false, 'Christmas'), [])
  assert.deepEqual(music.availableSeasons, ['Christmas', 'Halloween'])
  music.chooseMusicSource('Christmas')
  assert.equal(music.musicSource(false), 'Christmas')
  assert.deepEqual(music.seasonalVideos(false, 'Halloween'), ['fake_Xmas01', 'fake-Xmas02', 'fake_Xmas03'])
})

test('automatic matching checks ownership on each use and leaves absent seasons to piano', () => {
  const music = seasonalControls(lists)
  music.chooseMusicSource('auto')
  assert.equal(music.musicSource(true), 'auto')
  assert.deepEqual(music.seasonalVideos(true, 'Halloween'), ['fake_Hall01'])
  assert.deepEqual(music.seasonalVideos(true, 'Rainy season'), [])
  assert.equal(music.musicSource(false), 'piano')
  assert.deepEqual(music.seasonalVideos(false, 'Halloween'), [])
  music.chooseMusicSource('Rainy season')
  assert.equal(music.musicSource(true), 'Rainy season')
  assert.deepEqual(music.seasonalVideos(true, 'Christmas'), [])
  assert.equal(music.musicSource(false), 'piano')
})

test('changes persist outside sound and playlist data and notify the player synchronously once', () => {
  const page = new EventTarget()
  const data = new Map([['elan.music', 'queues'], ['elan.sound', 'volume']])
  page.localStorage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const music = seasonalControls(lists, page)
  const heard = []
  page.addEventListener('elan:music-source', () => heard.push(music.musicSource(false)))
  assert.equal(music.chooseMusicSource('Halloween'), true)
  music.chooseMusicSource('Halloween')
  assert.deepEqual(heard, ['Halloween'])
  assert.equal(seasonalControls(lists, page).musicSource(false), 'Halloween')
  assert.equal(seasonalControls({}, page).musicSource(true), 'piano')
  assert.equal(data.get('elan.music'), 'queues')
  assert.equal(data.get('elan.sound'), 'volume')
})

test('denied storage and quota errors still switch music for this page', () => {
  const denied = () => { throw Error('denied') }
  for (const get of [denied, () => ({ getItem: () => null, setItem: denied })]) {
    const page = Object.defineProperty(new EventTarget(), 'localStorage', { get })
    const music = seasonalControls(lists, page)
    let heard
    page.addEventListener('elan:music-source', () => { heard = music.musicSource(false) })
    assert.equal(music.musicSource(true), 'piano')
    assert.equal(music.chooseMusicSource('Christmas'), false)
    assert.equal(heard, 'Christmas')
  }
})

test('another tab can change or clear the source without a write back', () => {
  const page = new EventTarget()
  page.localStorage = { getItem: () => null, setItem: assert.fail }
  const music = seasonalControls(lists, page)
  const heard = []
  page.addEventListener('elan:music-source', () => heard.push(music.musicSource(true)))
  const send = (key, newValue) => page.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }))
  send('elan.music', 'Christmas')
  send('elan.musicSource', 'auto')
  send(null, null)
  assert.deepEqual(heard, ['auto', 'piano'])
})

test('an owner can pin any season through calendar changes, empty lists and reloads', () => {
  const page = new EventTarget()
  const entries = new Map()
  page.localStorage = { getItem: k => entries.get(k), setItem: (k, v) => entries.set(k, v) }
  const player = seasonalControls(lists, page)
  player.chooseMusicSource('Halloween')
  for (const current of ['Christmas', 'Rainy season']) {
    assert.deepEqual(player.seasonalVideos(true, current), ['fake_Hall01'])
  }
  const quiet = seasonalControls({ ...lists, Halloween: [] }, page)
  assert.equal(quiet.musicSource(true), 'Halloween')
  assert.deepEqual(quiet.seasonalVideos(true, 'Christmas'), [])
  const restored = seasonalControls(lists, page)
  assert.deepEqual(restored.seasonalVideos(true, 'Christmas'), ['fake_Hall01'])
  restored.chooseMusicSource('piano')
  assert.deepEqual(restored.seasonalVideos(true, 'Halloween'), [])
  restored.chooseMusicSource('auto')
  assert.deepEqual(restored.seasonalVideos(true, 'Halloween'), ['fake_Hall01'])
  assert.deepEqual([...entries.keys()], ['elan.musicSource'])
})
