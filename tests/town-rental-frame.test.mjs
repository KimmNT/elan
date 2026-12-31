import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

// Run the real town RAF callback without a browser or WebGL context.
const town = ts.createSourceFile('town/main.ts',
  readFileSync(new URL('../src/town/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true)
function frameDeclaration(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText() === 'run' &&
    node.initializer && ts.isArrowFunction(node.initializer)) return node.initializer
  return ts.forEachChild(node, frameDeclaration)
}
const frameSource = ts.transpileModule(`const run = ${frameDeclaration(town).getText()}; globalThis.frame = run`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText

function townFrame() {
  const calls = []
  const record = name => () => { calls.push(name) }
  const context = {
    away: false, dawn: false, bedtime: null, last: 0, doorNote: '', lease: null,
    game: {}, bag: { update: record('bag') },
    business: { paused: false, update: record('rental') },
    trip: { tick: (seconds, paused, length) => calls.push(['tick', seconds, paused, length]) },
    document: { hidden: false, querySelector: () => null },
    shiftPreference: { get: () => 4 }, roomBusy: () => false,
    refresh: record('refresh'), dress: record('dress town actors'), petLine: record('update town pets'),
    syncLight: record('light the street'), needs: record('update town actors’ needs'),
    seatLily: record('update the café guest'), listen: record('update street ambience'),
    drawPurse: record('draw town purse'), showStatus: record('draw town header'),
    map: { walk: { near: 'shop' } },
    closedNote: () => { calls.push('check town door'); return 'Closed' },
    promptFor: record('draw town door prompt'),
    bedClock: record('bedtime'), requestAnimationFrame: record('next frame'),
  }
  runInNewContext(frameSource, context)
  return { context, calls }
}

test('rental walking uses the shared clock and bag without updating the covered town', () => {
  const { context, calls } = townFrame()
  context.frame(16)
  assert.deepEqual(calls, ['refresh', 'bag', ['tick', .016, false, 4], 'rental', 'bedtime', 'next frame'])

  calls.length = 0
  context.business.paused = true
  context.frame(32)
  assert.deepEqual(calls, ['refresh', 'bag', ['tick', .016, true, 4], 'rental', 'bedtime', 'next frame'])
})

test('the first street frame after exiting a rental catches up the town and its prompts', () => {
  const { context, calls } = townFrame()
  context.frame(16)
  calls.length = 0
  context.business = null
  context.frame(32)
  assert.deepEqual(calls, ['refresh', 'dress town actors', 'update town pets', 'light the street',
    'update town actors’ needs', 'update the café guest', 'update street ambience', 'bag',
    ['tick', .016, false, 4], 'draw town purse', 'draw town header', 'check town door',
    'draw town door prompt', 'bedtime', 'next frame'])
})
