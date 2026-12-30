import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mixFeedback, recipeFor, scoreMix, validMixFormula, validMixBlend } from '../src/content/perfume.ts'
import { createMixer } from '../src/perfume/blend-mixer.ts'
import { mixBlendSummary } from '../src/perfume/blend-i18n.ts'

test('requests grow with shop level and include the approved rose, jasmine and vanilla example', () => {
  assert.deepEqual(recipeFor(1, 1), [
    { ingredient: 'rose', drops: 1 }, { ingredient: 'jasmine', drops: 2 }, { ingredient: 'vanilla', drops: 5 },
  ])
  assert.equal(recipeFor(2, 1).length, 2)
  assert.equal(recipeFor(1, 5).length, 5)
  assert.equal(recipeFor(1, 7).length, 6)
  assert.notDeepEqual(recipeFor(1, 1), recipeFor(2, 1))
})

test('mixes can be imperfect and a wrong ingredient hurts more than a change in order', () => {
  const recipe = recipeFor(1, 1)
  const reversed = [recipe[1], recipe[0], recipe[2]]
  const wrong = [{ ingredient: 'pear', drops: 1 }, recipe[1], recipe[2]]
  assert.equal(scoreMix(recipe, recipe), 100)
  assert.ok(scoreMix(recipe, reversed) < 100)
  assert.ok(scoreMix(recipe, wrong) < scoreMix(recipe, reversed))
  assert.ok(scoreMix(recipe, [{ ...recipe[0], drops: 2 }, recipe[1], recipe[2]]) < 100)
  assert.equal(mixFeedback(recipe, recipe), 'perfect')
  assert.equal(mixFeedback(recipe, wrong), 'ingredient')
  assert.equal(mixFeedback(recipe, reversed), 'order')
  assert.equal(mixFeedback(recipe, [{ ...recipe[0], drops: 2 }, recipe[1], recipe[2]]), 'measure')
  assert.equal(scoreMix(recipe, []), 0)
  assert.ok(validMixBlend({ recipe, pours: wrong, bottle: 'round', ribbon: 'gold' }))
})

test('adjacent pours of one ingredient combine for an exact match', () => {
  const recipe = recipeFor(1, 1)
  const actual = [recipe[0], { ingredient: 'jasmine', drops: 1 }, { ingredient: 'jasmine', drops: 1 }, recipe[2]]
  assert.equal(scoreMix(recipe, actual), 100)
  assert.equal(mixFeedback(recipe, actual), 'perfect')
})

test('rounding cannot turn an imperfect amount into an exact score or tip', () => {
  const recipe = [{ ingredient: 'rose', drops: 50 }, { ingredient: 'jasmine', drops: 1 }]
  const pours = [{ ingredient: 'rose', drops: 49 }, { ingredient: 'jasmine', drops: 1 }]
  assert.ok(scoreMix(recipe, pours) < 100)
  assert.equal(mixFeedback(recipe, pours), 'measure')
})

test('a receipt names the actual ordered pours and packaging, including singular drops', () => {
  const recipe = recipeFor(1, 1)
  const text = mixBlendSummary({ recipe, pours: [{ ingredient: 'pear', drops: 1 }, { ingredient: 'rose', drops: 3 }], bottle: 'square', ribbon: 'sage' })
  assert.equal(text, 'Pear · 1 drop, Rose · 3 drops, Bottle · Square, Ribbon · Sage')
})

test('a saved partial mix accepts empty and wrong pours, but rejects invalid quantities and ingredients', () => {
  const recipe = recipeFor(1, 1)
  assert.ok(validMixFormula({ recipe, pours: [] }))
  assert.ok(validMixFormula({ recipe, pours: [{ ingredient: 'pear', drops: 50 }] }))
  assert.equal(validMixFormula({ recipe, pours: [{ ingredient: 'pear', drops: 50 }, { ingredient: 'rose', drops: 1 }] }), false)
  assert.equal(validMixFormula({ recipe, pours: [{ ingredient: 'pear', drops: 0 }] }), false)
  assert.equal(validMixFormula({ recipe, pours: [{ ingredient: 'unknown', drops: 1 }] }), false)
})

test('picking consumes stock immediately, then dispensing saves the ordered pour', () => {
  const saved = []
  let stock = 3
  const mixer = createMixer({ recipe: recipeFor(1, 1), pours: [], pick: () => stock-- > 0,
    dispense: () => { saved.push([{ ingredient: 'rose', drops: 2 }]); return true }, discard: () => true, restart: () => true })
  assert.equal(mixer.pick('rose'), true)
  assert.equal(mixer.pick('rose'), true)
  assert.equal(mixer.pick('jasmine'), false)
  assert.equal(stock, 1)
  assert.equal(mixer.dispense(), true)
  assert.deepEqual(saved[0], [{ ingredient: 'rose', drops: 2 }])
  assert.equal(mixer.count, 0)
  assert.equal(mixer.pick('jasmine'), true)
  mixer.discard()
  assert.equal(stock, 0)
  assert.deepEqual(mixer.pours, saved[0])
})

test('a failed pour or restart does not erase the mixture or the picked drops', () => {
  const original = [{ ingredient: 'rose', drops: 1 }]
  const mixer = createMixer({ recipe: recipeFor(1, 1), pours: original, pick: () => true,
    dispense: () => false, discard: () => false, restart: () => false })
  mixer.pick('pear')
  assert.equal(mixer.dispense(), false)
  assert.equal(mixer.restart(), false)
  assert.equal(mixer.count, 1)
  assert.deepEqual(mixer.pours, original)
})

test('an already-paid dropper is restored, then discarded without changing saved pours', () => {
  const mixer = createMixer({ recipe: recipeFor(1, 1), pours: [{ ingredient: 'rose', drops: 1 }],
    held: { ingredient: 'pear', drops: 2 }, pick: () => true, dispense: () => true, discard: () => true, restart: () => true })
  assert.equal(mixer.held, 'pear')
  assert.equal(mixer.count, 2)
  assert.equal(mixer.discard(), true)
  assert.equal(mixer.count, 0)
  assert.deepEqual(mixer.pours, [{ ingredient: 'rose', drops: 1 }])
})
