import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shopkeepers, trendingStyles } from '../src/content/shopkeepers.ts'
import { vi } from '../src/i18n/vi.ts'

const stores = ['supply', 'fashion', 'decor']
const replies = ['Show me what you have', 'What’s new?', 'Ask about the town', 'Goodbye']

test('every town store has a shopkeeper with an English name, a greeting and lines for both questions', () => {
  assert.deepEqual(Object.keys(shopkeepers).sort(), [...stores].sort())
  for (const store of stores) {
    const keeper = shopkeepers[store]
    assert.match(keeper.name, /^[A-Z][a-z]+$/)
    assert.ok(keeper.greeting.length > 0)
    assert.ok(keeper.news.length >= 2, store + ' news')
    assert.ok(keeper.town.length >= 2, store + ' town talk')
  }
  assert.equal(new Set(stores.map(s => shopkeepers[s].name)).size, 3)
})

test('everything a shopkeeper says, and every reply, has Vietnamese text', () => {
  const lines = [
    ...replies,
    'Talk to {name}',
    'Back to {name}',
    'Anything else I can help with?',
    'Everyone is asking for {style} this week.',
    ...stores.flatMap(s => [shopkeepers[s].greeting, ...shopkeepers[s].news, ...shopkeepers[s].town]),
  ]
  for (const line of lines) assert.ok(vi[line], 'missing Vietnamese: ' + line)
  for (const line of lines.filter(l => l.includes('{'))) {
    for (const slot of line.match(/\{\w+\}/g)) assert.ok(vi[line].includes(slot), 'slot kept: ' + line)
  }
})

test('the Nail supply names this week’s trending styles by their display names', () => {
  const styles = trendingStyles('Opening Day')
  assert.equal(styles.length, 3)
  for (const name of styles) assert.match(name, /^[A-Z]/)
  assert.deepEqual(trendingStyles('No such collection'), [])
})
