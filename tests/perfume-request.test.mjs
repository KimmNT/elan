import test from 'node:test'
import assert from 'node:assert/strict'
import {
  decorations, lessonRequestFor, packagingFor, papers, recipeFor, requestFor, scoreBlend,
  validBlend, validMixBlend,
} from '../src/content/perfume.ts'

test('a guest remembers the same formula and cares about scent, dose and gift wrap', () => {
  const order = requestFor(1)
  assert.deepEqual(requestFor(1), order)
  assert.notDeepEqual(requestFor(2), order)
  assert.equal(scoreBlend(1, order), 100)
  assert.equal(scoreBlend(1, { ...order, top: 'pear' }), 82)
  assert.equal(scoreBlend(1, { ...order, drops: [1, 2, 1] }), 90)
  assert.equal(scoreBlend(1, { ...order, ribbon: 'sage' }), 92)
})

test('a perfume order requires three valid quantities, notes, a bottle and ribbon', () => {
  for (let i = 1; i <= 48; i++) assert.ok(validBlend(requestFor(i)))
  const blend = requestFor(1)
  for (const drops of [[0, 1, 1], [1, 5, 1], [2.5, 1, 1], [2, 4], [1, 1, 1, 1], Array(3), null]) {
    assert.equal(validBlend({ ...blend, drops }), false)
  }
  for (const key of ['top', 'heart', 'base', 'bottle', 'ribbon']) assert.equal(validBlend({ ...blend, [key]: 'unknown' }), false)
  assert.equal(validBlend(null), false)
})

test('the packaging lesson teaches all four papers and decorations with the same eight-point weights', () => {
  const requests = Array.from({ length: 16 }, (_, i) => packagingFor(i + 1))
  assert.deepEqual(new Set(requests.map(p => p.paper)), new Set(papers))
  assert.deepEqual(new Set(requests.map(p => p.decoration)), new Set(decorations))
  assert.equal(new Set(requests.map(p => [p.paper, p.decoration].join('/'))).size, 16)
  const exact = lessonRequestFor(1)
  assert.deepEqual(exact, lessonRequestFor(1))
  assert.deepEqual([exact.paper, exact.decoration], [requests[0].paper, requests[0].decoration])
  assert.equal('bottle' in exact, false)
  assert.equal(scoreBlend(1, exact), 100)
  const paper = papers.find(item => item !== exact.paper)
  const decoration = decorations.find(item => item !== exact.decoration)
  assert.equal(scoreBlend(1, { ...exact, paper }), 92)
  assert.equal(scoreBlend(1, { ...exact, decoration }), 92)
  assert.equal(scoreBlend(1, { ...exact, paper, decoration }), 84)
})

test('receipt validation accepts either complete packaging format and rejects mixed formats', () => {
  const recipe = recipeFor(1, 1)
  const formula = { recipe, pours: recipe }
  const pack = packagingFor(1)
  const { bottle, ribbon } = requestFor(1)
  assert.ok(validMixBlend({ ...formula, ...pack }))
  assert.ok(validMixBlend({ ...formula, bottle, ribbon }))
  assert.equal(validMixBlend({ ...formula, paper: pack.paper }), false)
  assert.equal(validMixBlend({ ...formula, ...pack, decoration: 'unknown' }), false)
  assert.equal(validMixBlend({ ...formula, ...pack, bottle, ribbon }), false)
})
