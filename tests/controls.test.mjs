import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boundedStep } from '../src/ui/controls/bounds.ts'

test('restock stepper moves in units and stops at either end', () => {
  assert.equal(boundedStep(2, -1, 1, 5), 1)
  assert.equal(boundedStep(1, -1, 1, 5), 1)
  assert.equal(boundedStep(4, 1, 1, 5), 5)
  assert.equal(boundedStep(5, 1, 1, 5), 5)
})

test('stepper initial value stays within custom limits, including a fixed value', () => {
  assert.equal(boundedStep(-1, 0, 0, 10), 0)
  assert.equal(boundedStep(15, 0, 0, 10), 10)
  assert.equal(boundedStep(1, 1, 4, 4), 4)
})
