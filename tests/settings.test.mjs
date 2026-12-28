import test from 'node:test'
import assert from 'node:assert/strict'
import { musicChoices, settingsBody, shiftChoices } from '../src/ui/settings.ts'
import { availableSeasons } from '../src/audio/seasonal.ts'
import { musicSeasons } from '../src/ui/music-season.ts'
import { vi } from '../src/i18n/vi.ts'

const host = (extra = {}) => ({ movement: () => false, touch: false, musicBox: () => false, save() {}, ...extra })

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
    { value: '8', label: '8 minutes' }, { value: '12', label: '12 minutes' }, { value: '16', label: '16 minutes' },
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
  const withBox = settingsBody(host({ musicBox: () => true }))
  assert.match(without, /data-settings-sound/)
  assert.match(withBox, /data-settings-sound/)
  assert.match(withBox, /data-settings-season/)
  assert.doesNotMatch(without, /data-settings-season/)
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
    'Everyday plays élan piano all year.', 'Automatic follows the town calendar.',
    'Only the music changes.', 'Piano plays until this playlist is ready.',
    'Keep the YouTube player visible while its music plays.',
    'The Music box at Décor lets you save a music season or follow the calendar.', 'Seasonal music is coming later.',
    'Pick a music season in Settings or let it follow the town calendar.', 'Coming later',
    'Music box bought. Choose your music season in Settings.',
    'Sound settings could not be saved and will last only on this page.']) assert.ok(vi[text], text)
})
