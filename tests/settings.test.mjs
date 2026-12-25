import test from 'node:test'
import assert from 'node:assert/strict'
import { settingsBody } from '../src/ui/settings.ts'

const host = (mouse = false, extra = {}) => ({ movement: () => mouse, touch: false, save() {}, ...extra })
const headings = html => [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map(m => m[1])

test('Settings offers the game-wide choices: movement, sound and language, in that order', () => {
  assert.deepEqual(headings(settingsBody(host())), ['Movement', 'Sound', 'Language'])
})

test('no store setting appears in the game settings (they stay in their own store)', () => {
  const html = settingsBody(host())
  for (const word of ['uniform', 'Uniform', 'apron', 'restock', 'Restock', 'Salon settings', 'Staff']) assert.ok(!html.includes(word), word)
})

test('the chosen way of walking shows as pressed', () => {
  const pressed = html => [...html.matchAll(/aria-pressed="(true|false)"/g)].map(m => m[1])
  assert.deepEqual(pressed(settingsBody(host(false))), ['true', 'false'])
  assert.deepEqual(pressed(settingsBody(host(true))), ['false', 'true'])
})

test('in town the movement choice says it is for the salon, since both ways walk the street', () => {
  assert.match(settingsBody(host(false, { town: true })), /In town, WASD and right-click both work/)
  assert.doesNotMatch(settingsBody(host(false)), /In town/)
})

test('the language list offers every language with the current one selected', () => {
  const html = settingsBody(host())
  assert.match(html, /<option value="en"[^>]* selected/)
  assert.match(html, /<option value="vi"/)
})
