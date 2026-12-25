import test from 'node:test'
import assert from 'node:assert/strict'
import { settingsBody } from '../src/ui/settings.ts'
import { vi } from '../src/i18n/vi.ts'

const host = (extra = {}) => ({ movement: () => false, touch: false, musicBox: () => false, save() {}, ...extra })

test('Settings provides mounts for movement, sound and language in order', () => {
  const html = settingsBody(host())
  const positions = ['data-settings-movement', 'data-settings-help', 'data-settings-sound', 'data-settings-language']
    .map(marker => html.indexOf(marker))
  assert.ok(positions.every(n => n >= 0))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
  assert.match(html, /data-settings-unsaved role="status" hidden/)
})

test('music box hint reflects ownership, without hiding sound settings', () => {
  const without = settingsBody(host())
  const withBox = settingsBody(host({ musicBox: () => true }))
  assert.match(without, /Buy a music box at the Décor store/)
  assert.doesNotMatch(withBox, /Buy a music box at the Décor store/)
  assert.match(withBox, /data-settings-sound/)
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
    'Buy a music box at the Décor store to hear background music.',
    'A music box from the Décor store unlocks background music. Place sounds and effects are available from the start.',
    'Sound settings could not be saved and will last only on this page.']) assert.ok(vi[text], text)
})
