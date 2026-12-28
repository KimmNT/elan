import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTreatment } from '../src/spa/treatment-session.ts'
import { beginTrace, guides } from '../src/spa/treatment-trace.ts'

test('the second appointment has its own request and keeps it when resumed', () => {
  const treatment = createTreatment(2)
  assert.deepEqual(treatment.request, createTreatment(2).request)
  assert.equal(treatment.request.area, 'Back area')
  assert.equal(treatment.request.pressure, 'Medium')
  treatment.chooseArea('Back area')
  treatment.choosePressure('Medium')
  for (const kind of ['Circle', 'Press', 'Glide']) {
    assert.equal(treatment.nextStroke, kind)
    treatment.recordStroke(100)
  }
  assert.equal(treatment.finish(), 100)
})

test('matching the guest’s area and pressure and completing the three strokes earns 100 once', () => {
  const treatment = createTreatment()
  assert.equal(treatment.finish(), undefined)
  treatment.chooseArea('Shoulders')
  treatment.choosePressure('Gentle')
  assert.equal(treatment.finish(), undefined)
  for (const kind of ['Glide', 'Circle', 'Press']) {
    assert.equal(treatment.nextStroke, kind)
    treatment.recordStroke(100)
  }
  assert.equal(treatment.nextStroke, undefined)
  assert.equal(treatment.finish(), 100)
  assert.equal(treatment.finish(), undefined)
})

test('a sparse pointer move can complete a glide if it starts at the first dot', () => {
  const start = { x: .14, y: .5 }
  const end = { x: .86, y: .5 }
  assert.equal(beginTrace('Glide', end), undefined)
  const trace = beginTrace('Glide', start)
  assert.equal(trace.score(), undefined, 'a tap cannot complete a glide')
  trace.move(end)
  assert.equal(trace.score(), 100)
})

test('area and pressure are applied before the strokes and count toward the service score', () => {
  const treatment = createTreatment()
  treatment.recordStroke(100)
  assert.equal(treatment.nextStroke, 'Glide')
  treatment.chooseArea('Legs')
  treatment.choosePressure('Firm')
  for (const score of [100, 50, 0]) treatment.recordStroke(score)
  treatment.chooseArea('Shoulders')
  treatment.choosePressure('Gentle')
  assert.equal(treatment.finish(), 20)
})

test('a circle must visit the guide in order and a press must stay on its dot', () => {
  const [start, , farSide] = guides.Circle
  const shortcut = beginTrace('Circle', start)
  shortcut.move(farSide)
  shortcut.move(start)
  assert.equal(shortcut.score(), undefined)

  const circle = beginTrace('Circle', start)
  for (const point of guides.Circle.slice(1)) circle.move(point)
  assert.equal(circle.score(), 100)

  const [dot] = guides.Press
  const dragged = beginTrace('Press', dot)
  dragged.move({ x: .8, y: .5 })
  dragged.move(dot)
  assert.equal(dragged.score(), undefined)
  assert.equal(beginTrace('Press', dot).score(), 100)
})
