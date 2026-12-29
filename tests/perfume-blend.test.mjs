import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestFor, scoreBlend, validBlend } from '../src/content/perfume.ts'
import { createBlendBench } from '../src/perfume/blend-bench.ts'

test('the wrapping table opens with the carried formula and only needs packaging', () => {
  const formula = { top: 'pear', heart: 'rose', base: 'vanilla', drops: [1, 3, 2] }
  const table = createBlendBench(formula)
  assert.equal(table.stage, 'packaging')
  assert.equal(table.back(), false)
  table.chooseBottle('square')
  table.chooseRibbon('gold')
  assert.ok(table.wrap())
  assert.deepEqual(table.finish(), { ...formula, bottle: 'square', ribbon: 'gold' })
})

function withNotes() {
  const bench = createBlendBench()
  bench.chooseNote('top', 'pear')
  bench.chooseNote('heart', 'jasmine')
  bench.chooseNote('base', 'cedar')
  bench.next()
  return bench
}

test('a custom note selection needs all three layers before reaching the pipettes', () => {
  const bench = createBlendBench()
  assert.equal(bench.stage, 'notes')
  assert.equal(bench.next(), false)
  bench.chooseNote('top', 'pear')
  bench.chooseNote('heart', 'jasmine')
  assert.equal(bench.next(), false)
  bench.chooseNote('base', 'cedar')
  assert.equal(bench.next(), true)
  assert.equal(bench.stage, 'drops')
  assert.equal(bench.next(), false, 'the pipettes start empty')
  assert.equal(bench.finish(), undefined)
})

test('each pipette accepts one to four drops before bottling', () => {
  const bench = withNotes()
  assert.equal(bench.removeDrop('top'), false)
  for (let i = 0; i < 4; i++) assert.equal(bench.addDrop('top'), true)
  assert.equal(bench.addDrop('top'), false)
  bench.addDrop('heart')
  assert.equal(bench.next(), false)
  bench.addDrop('base')
  bench.removeDrop('base')
  assert.equal(bench.next(), false)
  bench.addDrop('base')
  assert.equal(bench.next(), true)
  assert.equal(bench.stage, 'packaging')
  assert.equal(bench.addDrop('base'), false)
  assert.equal(bench.finish(), undefined)
})

test('a finished gift contains the actual recipe, bottle and ribbon and can only be handed over once', () => {
  const bench = withNotes()
  bench.addDrop('top')
  bench.addDrop('heart')
  bench.addDrop('heart')
  bench.addDrop('base')
  bench.addDrop('base')
  bench.addDrop('base')
  bench.next()
  bench.chooseBottle('square')
  assert.equal(bench.wrap(), false)
  bench.chooseRibbon('sage')
  assert.equal(bench.finish(), undefined)
  assert.equal(bench.wrap(), true)
  assert.equal(bench.wrap(), false)
  bench.chooseRibbon('gold')
  assert.equal(bench.finish(), undefined, 'a new ribbon requires wrapping again')
  assert.equal(bench.wrap(), true)
  const blend = bench.finish()
  assert.deepEqual(blend, {
    top: 'pear', heart: 'jasmine', base: 'cedar', drops: [1, 2, 3], bottle: 'square', ribbon: 'gold',
  })
  assert.equal(validBlend(blend), true)
  assert.ok(scoreBlend(1, blend) < scoreBlend(1, requestFor(1)), 'a valid gift can differ from the request')
  assert.equal(bench.finish(), undefined)
})

test('revising a note clears its drops and keeps the other layers', () => {
  const bench = withNotes()
  for (const layer of ['top', 'heart', 'base']) bench.addDrop(layer)
  bench.next()
  bench.chooseBottle('round')
  bench.chooseRibbon('sage')
  bench.wrap()
  bench.back()
  bench.back()
  bench.chooseNote('top', 'bergamot')
  bench.next()
  assert.deepEqual(bench.drops, [0, 1, 1])
  assert.equal(bench.next(), false)
  bench.addDrop('top')
  bench.next()
  assert.equal(bench.finish(), undefined)
  assert.equal(bench.wrap(), true)
  assert.equal(bench.finish()?.top, 'bergamot')
})
