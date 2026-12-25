import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClickGate, createTap, fingerTap, keepPath, watchTap } from '../src/world/tap.ts'

const press = (over = {}) => ({ pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: 100, clientY: 100, ...over })

test('a finger or pen tip counts; a mouse, a pen barrel button or a second finger does not', () => {
  assert.equal(fingerTap(press()), true)
  assert.equal(fingerTap(press({ pointerType: 'pen' })), true)
  assert.equal(fingerTap(press({ pointerType: 'mouse' })), false)
  assert.equal(fingerTap(press({ pointerType: 'pen', button: 2 })), false)
  assert.equal(fingerTap(press({ isPrimary: false })), false)
})

test('a press and release that stay within 12 px is a tap', () => {
  const tap = createTap()
  assert.equal(tap.down(press()), true)
  tap.move(press({ clientX: 108, clientY: 105 }))
  assert.equal(tap.up(press({ clientX: 106, clientY: 104 })), true)
  assert.equal(tap.active, false)
})

test('a drag that strays and comes back is not a tap', () => {
  const tap = createTap()
  tap.down(press())
  tap.move(press({ clientX: 140 }))
  assert.equal(tap.up(press()), false)
})

test('a release far from the press is not a tap, even with no move events', () => {
  const tap = createTap()
  tap.down(press())
  assert.equal(tap.up(press({ clientY: 130 })), false)
})

test('a second finger, a cancel or another pointer ends the tap', () => {
  const two = createTap()
  two.down(press())
  assert.equal(two.down(press({ pointerId: 2, isPrimary: false })), false)
  assert.equal(two.up(press()), false)

  const cancelled = createTap()
  cancelled.down(press())
  cancelled.cancel()
  assert.equal(cancelled.up(press()), false)

  const other = createTap()
  other.down(press())
  assert.equal(other.up(press({ pointerId: 7 })), false)
})

test('a mouse press never starts a tap', () => {
  const tap = createTap()
  assert.equal(tap.down(press({ pointerType: 'mouse' })), false)
  assert.equal(tap.up(press({ pointerType: 'mouse' })), false)
})

// Codex review: a press held on a label survived a second finger on the floor, and a window blur.
const pointer = (type, over = {}) => Object.assign(new Event(type), press(over))

test('one shared tap: a second finger anywhere on the page cancels a press held on a label', () => {
  const page = new EventTarget()
  const tap = createTap()
  watchTap(page, tap)
  page.dispatchEvent(pointer('pointerdown'))
  tap.down(press()) // the label's own handler, after the page's capture listener
  page.dispatchEvent(pointer('pointerdown', { pointerId: 2, isPrimary: false }))
  page.dispatchEvent(pointer('pointerup', { pointerId: 2, isPrimary: false }))
  assert.equal(tap.up(press()), false)
})

test('one shared tap: the reverse order, floor first then a finger on a label, cancels too', () => {
  const tap = createTap()
  tap.down(press()) // floor
  assert.equal(tap.down(press({ pointerId: 2, isPrimary: false })), false) // label
  assert.equal(tap.up(press()), false)
  assert.equal(tap.up(press({ pointerId: 2, isPrimary: false })), false)
})

test('one shared tap: blur, pointercancel or a mouse press on the page cancels a held press', () => {
  for (const event of [new Event('blur'), pointer('pointercancel'), pointer('pointerdown', { pointerId: 9, pointerType: 'mouse' })]) {
    const page = new EventTarget()
    const tap = createTap()
    watchTap(page, tap)
    tap.down(press())
    page.dispatchEvent(event)
    assert.equal(tap.up(press()), false, event.type)
  }
})

test('the page watcher leaves the held finger alone', () => {
  const page = new EventTarget()
  const tap = createTap()
  watchTap(page, tap)
  tap.down(press())
  page.dispatchEvent(pointer('pointermove', { clientX: 104 }))
  assert.equal(tap.up(press({ clientX: 104 })), true)
})

test('only the click that follows a touch tap on the same label is swallowed, and only once', () => {
  const gate = createClickGate(700)
  gate.arm('door', 1000)
  assert.equal(gate.swallows('door', '', 1100), false, 'keyboard Enter')
  assert.equal(gate.swallows('door', 'mouse', 1100), false, 'mouse click')
  assert.equal(gate.swallows('computer', 'touch', 1100), false, 'another label')
  assert.equal(gate.swallows('door', 'touch', 1100), true)
  assert.equal(gate.swallows('door', 'touch', 1150), false, 'once')
  gate.arm('door', 2000)
  assert.equal(gate.swallows('door', 'pen', 2800), false, 'too late')
})

test('a rejected touch on one label does not swallow keyboard activation of another', () => {
  const gate = createClickGate(700)
  gate.arm('computer', 1000) // a drag on Computer, released there
  assert.equal(gate.swallows('door', '', 1050), false)
  assert.equal(gate.swallows('door', 'mouse', 1050), false)
})

test('a walk survives a salon update unless it came from the mouse and the movement setting changed', () => {
  assert.equal(keepPath('tap', false, false), true)
  assert.equal(keepPath('tap', true, false), true)
  assert.equal(keepPath('mouse', true, true), true)
  assert.equal(keepPath('mouse', true, false), false)
  assert.equal(keepPath('mouse', false, true), false)
})
