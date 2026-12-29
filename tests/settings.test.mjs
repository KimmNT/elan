import test from 'node:test'
import assert from 'node:assert/strict'
import { musicChoices, settingsBody, shiftChoices } from '../src/ui/settings.ts'
import { availableSeasons } from '../src/audio/seasonal.ts'
import { musicSeasons } from '../src/ui/music-season.ts'
import { radioAvailability } from '../src/ui/radio.ts'
import { vi } from '../src/i18n/vi.ts'

const radio = { subscribe: () => () => {}, skip() {}, toggle() {} }
const host = (extra = {}) => ({ movement: () => false, touch: false, musicBox: () => false, season: () => 'Christmas', save() {}, ...extra })

test('Settings provides mounts for movement, sound and language in order', () => {
  const html = settingsBody(host())
  const positions = ['data-settings-movement', 'data-settings-shift', 'data-settings-help', 'data-settings-sound', 'data-settings-language']
    .map(marker => html.indexOf(marker))
  assert.ok(positions.every(n => n >= 0))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
  assert.match(html, /data-settings-unsaved role="status" hidden/)
})

test('workday length offers only the three requested durations and explains when changes apply', () => {
  assert.deepEqual(shiftChoices(), [
    { value: '4', label: '4 minutes' }, { value: '6', label: '6 minutes' }, { value: '8', label: '8 minutes' },
  ])
  const html = settingsBody(host())
  assert.match(html, /09:00–17:00/)
  assert.match(html, /when you resume, without resetting the clock/)
  assert.match(html, /data-settings-shift-unsaved role="status" hidden/)
  for (const text of ['Workday length', '{n} minutes',
    'Choose how long 09:00–17:00 lasts. The new speed starts when you resume, without resetting the clock.',
    'Workday length could only be changed for this page.']) assert.ok(vi[text], text)
})

test('seasonal source controls reflect availability and ownership without hiding sound settings', () => {
  const without = settingsBody(host())
  const withBox = settingsBody(host({ musicBox: () => true, radio }))
  assert.match(without, /data-settings-sound/)
  assert.match(withBox, /data-settings-sound/)
  assert.match(withBox, /data-settings-season/)
  assert.doesNotMatch(without, /data-settings-season/)
  assert.match(withBox, /data-settings-radio/)
  assert.doesNotMatch(settingsBody(host({ radio })), /data-settings-radio/)
  assert.doesNotMatch(settingsBody(host({ musicBox: () => true })), /data-settings-radio/)
  assert.match(without, /Music box at Décor unlocks élan Radio/)
  assert.doesNotMatch(withBox, /Music box at Décor unlocks élan Radio/)
  if (availableSeasons.length) {
    assert.match(without, /data-settings-music/)
    assert.match(without, /Keep the YouTube player visible/)
    assert.match(without, /Music box at Décor/)
  } else {
    assert.match(without, /Seasonal music is coming later/)
    assert.doesNotMatch(without, /data-settings-music/)
  }
})

test('the Music box shows all five choices even when only one playlist is ready', () => {
  assert.deepEqual(musicChoices(['Christmas']), [
    { value: 'piano', label: 'élan piano' },
    { value: 'Christmas', label: 'Christmas · YouTube' },
  ])
  assert.deepEqual(musicSeasons(text => text).map(({value, label}) => [value, label]), [
    ['auto', 'Automatic'], ['piano', 'Everyday'], ['Christmas', 'Christmas'],
    ['Halloween', 'Halloween'], ['Rainy season', 'Rainy season'],
  ])
})

test('radio transport requires music on and local tracks; skipping requires a second track', () => {
  const state = { title: 'Example', count: 3, index: 0, playing: true, enabled: true, video: false }
  assert.deepEqual(radioAvailability(state), { transport: true, skip: true })
  assert.deepEqual(radioAvailability({ ...state, count: 1 }), { transport: true, skip: false })
  for (const blocked of [{ enabled: false }, { video: true }, { count: 0 }]) {
    assert.deepEqual(radioAvailability({ ...state, ...blocked }), { transport: false, skip: false })
  }
})

test('movement and language guidance remains appropriate to the host', () => {
  const html = settingsBody(host({ touch: true, town: true }))
  assert.match(html, /On a touch screen/)
  assert.match(html, /In town, WASD and right-click both work/)
  assert.match(html, /Hold a key to walk/)
  assert.match(html, /Right-click the floor/)
  assert.match(html, /Your progress is saved first/)
  assert.doesNotMatch(settingsBody(host()), /In town|On a touch screen/)
})

test('new sound text has Vietnamese translations', () => {
  for (const text of ['About sound', 'Place sounds', 'Sound effects',
    'Piano, place sounds and effects are available from the first click, tap or key.',
    'Music source', 'élan piano', '{season} · YouTube', 'Automatic', 'Music season', 'In town',
    'Everyday plays élan Radio all year.', 'Automatic follows the town calendar.',
    'Only the music changes.', 'élan Radio plays until this playlist is ready.',
    'Keep the YouTube player visible while its music plays.',
    'The Music box at Décor unlocks élan Radio and music season controls.', 'Seasonal music is coming later.',
    'Unlock élan Radio in Settings to play, pause and skip songs and choose a music season.',
    'Music box bought. Open Settings to enjoy élan Radio.',
    'élan Radio', 'Previous track', 'Next track', 'Play music', 'Pause music', 'Track {n} of {total}',
    'No tracks available', 'Turn on Music to use the radio.', 'Select Everyday for radio controls.',
    'Back to local music', 'YouTube unavailable. Playing local music.',
    'Sound settings could not be saved and will last only on this page.']) assert.ok(vi[text], text)
})
