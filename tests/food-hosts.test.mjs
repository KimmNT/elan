import { test } from 'node:test'
import assert from 'node:assert/strict'
import { foodHosts, lilyInSalon, lilyScene } from '../src/content/food-hosts.ts'
import { shopkeepers } from '../src/content/shopkeepers.ts'
import { foods } from '../src/content/food.ts'
import { vi } from '../src/i18n/vi.ts'

const places = ['restaurant', 'cafe']

test('the restaurant and the café each have a host with an English name, a greeting and lines for both questions', () => {
  assert.deepEqual(Object.keys(foodHosts).sort(), [...places].sort())
  const names = new Set(Object.values(shopkeepers).map(keeper => keeper.name))
  for (const place of places) {
    const host = foodHosts[place]
    assert.match(host.name, /^[A-Z][a-z]+$/)
    assert.ok(!names.has(host.name), place + ' host shares a shopkeeper’s name')
    assert.ok(host.greeting.length > 0)
    assert.ok(host.news.length >= 2, place + ' news')
    assert.ok(host.town.length >= 2, place + ' town talk')
  }
  assert.notEqual(foodHosts.restaurant.name, foodHosts.cafe.name)
})

test('Lily keeps her café scene: her line and two replies, each with her answer', () => {
  assert.equal(lilyScene.name, 'Lily')
  assert.equal(lilyScene.replies.length, 2)
  for (const [reply, answer] of lilyScene.replies) {
    assert.ok(reply.length > 0)
    assert.match(answer, /^“.+”$/)
  }
})

test('Lily is away from her café table only while she is one of the salon’s current guests', () => {
  assert.equal(lilyInSalon([]), false)
  assert.equal(lilyInSalon([{ name: 'Mia' }, { name: 'Lily' }]), true)
  assert.equal(lilyInSalon([{ name: 'Mia' }]), false)
})

test('everything the hosts and Lily say, every menu item and the room replies have Vietnamese text', () => {
  const lines = [
    'See the menu',
    'Try another reply',
    'Enter the restaurant',
    'Enter the café',
    'Your bag is full',
    'Not enough coins',
    '{item} is in your bag',
    'Walk out of your salon in élan to buy here.',
    lilyScene.line,
    ...lilyScene.replies.flat(),
    ...foods.map(food => food.name),
    ...places.flatMap(p => [foodHosts[p].greeting, ...foodHosts[p].news, ...foodHosts[p].town]),
  ]
  for (const line of lines) assert.ok(vi[line], 'missing Vietnamese: ' + line)
  for (const line of lines.filter(l => l.includes('{'))) {
    for (const slot of line.match(/\{\w+\}/g)) assert.ok(vi[line].includes(slot), 'slot kept: ' + line)
  }
})
