import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gymGain, gymCost, topStrength, canTrain, trained, benchResult, ropeResult, bagResult, markerAt, band, beats, beatGap, bagTime, bagTaps, benchLift, longestLift, gainText } from '../src/content/gym.ts'
import { withBody, staminaMax } from '../src/content/body.ts'
import { coach } from '../src/content/gym.ts'
import { vi } from '../src/i18n/vi.ts'

// Every line the gym shows (src/ui/workout.ts, src/town/talk.ts coach(), src/town/main.ts labels, src/ui/stats.ts).
const gymText = [
  coach.name, coach.greeting, coach.tips, 'How does training work?', 'Thanks, Coach', 'Talk to {name}',
  'Use the weight bench', 'Use the jump rope', 'Use the punching bag',
  'Weight bench', 'Jump rope', 'Punching bag',
  'Hold Space (or press and hold the button) to lift, and let go while the marker is in the green band. Five lifts.',
  'Press Space (or tap) each time the rope reaches the bottom. Taps off the beat break your rhythm.',
  'Press Space (or tap) as fast as you can for 10 seconds.',
  'OK', 'Good', 'Great!',
  'Training needs at least 25 Stamina. Try an energy drink from the café or sleep at home.', 'Your Strength is at its best: level 10.', 'It’s too late to train now.',
  'Each game costs 15 Stamina.', 'Start', 'Back to the gym', 'Hold to lift', 'Jump', 'Punch', 'Stop',
  'Stopped. That one did not count.', 'Stopped while you were away. That one did not count.', 'Try again', 'Again',
  'Lift {n} of {total}', 'Beat {n} of {total}', '{n} seconds left',
  'Nothing counted. Have another go?', 'That workout could not be saved, so it did not count.', 'That workout did not count.',
  '{result} +{n}% Strength',
  'Strength level {n}! Coach Marcus: “You’ve done it. That’s as strong as it gets.”',
  'Strength level {n}! Coach Marcus: “That’s the way. You’re getting stronger.”',
  'Strength level {n} (max)',
  'A weight bench, a jump rope and a punching bag, with Coach Marcus at the desk. Each short game costs Stamina and builds Strength. Walk out of your salon in élan to train here.',
]

test('every line in the gym has a Vietnamese translation that keeps its slots', () => {
  for (const line of gymText) {
    assert.ok(vi[line], 'missing Vietnamese: ' + line)
    for (const slot of line.match(/\{\w+\}/g) ?? []) assert.ok(vi[line].includes(slot), 'slot kept: ' + line)
  }
})

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`)
const body = (strength = 1, strengthProgress = 0, stamina = staminaMax(strength)) => ({ strength, strengthProgress, stamina })

test('a result fills a share of the Strength ring, less at higher levels', () => {
  near(gymGain('ok', 1), 0.05)
  near(gymGain('good', 1), 0.10)
  near(gymGain('great', 1), 0.15)
  near(gymGain('great', 5), 0.075) // level 5 gives half the level-1 gain
  near(gymGain('good', 3), 0.10 / 1.5)
})

test('a game costs 15 Stamina, and a tired owner or one at the top cannot start', () => {
  assert.equal(gymCost, 15)
  assert.equal(topStrength, 10)
  assert.equal(canTrain(body(1, 0, 25)), 'ok')
  assert.equal(canTrain(body(1, 0, 24.99)), 'tired')
  assert.equal(canTrain(body(10, 0, 280)), 'top')
})

test('a Great at 95% levels up, carries the rest over and raises Stamina with the tank', () => {
  const next = trained(body(1, 0.95, 25), 'great')
  assert.equal(next.strength, 2)
  near(next.strengthProgress, 0.10)
  near(next.stamina, 30) // 25 − 15 + 20
})

test('ten 10% gains reach a level despite rounding', () => {
  let b = body(1, 0, 1000)
  for (let i = 0; i < 10; i++) b = trained(b, 'good')
  assert.equal(b.strength, 2)
  assert.ok(b.strengthProgress >= 0 && b.strengthProgress < 1e-6, `progress ${b.strengthProgress}`)
})

test('an ordinary game only costs Stamina and adds progress; Stamina never goes below 0', () => {
  const next = trained(body(2, 0.2, 60), 'ok')
  assert.equal(next.strength, 2)
  near(next.strengthProgress, 0.2 + 0.05 / 1.25)
  near(next.stamina, 45)
  assert.equal(trained(body(1, 0, 10), 'ok').stamina, 0)
})

test('reaching level 10 stops there with the ring full', () => {
  const next = trained(body(9, 0.99, 260), 'great')
  assert.equal(next.strength, 10)
  assert.equal(next.strengthProgress, 0)
  near(next.stamina, 265) // 260 − 15 + 20
})

test('a loaded save never holds Strength above 10', () => {
  const s = withBody({ strength: 14, strengthProgress: 0.5, stamina: 999 })
  assert.equal(s.strength, 10)
  assert.equal(s.stamina, staminaMax(10))
  assert.equal(staminaMax(10), 280)
  assert.equal(withBody({ strength: 10, strengthProgress: 0.7, stamina: 100 }).strengthProgress, 0)
})

// The bench: the marker sweeps 0 → 1 → 0; letting go inside the green band is a good lift. Five lifts per set.
test('the bench marker sweeps back and forth', () => {
  near(markerAt(0), 0)
  assert.ok(markerAt(400) > 0.4 && markerAt(400) < 0.6)
  assert.ok(markerAt(800) > 0.99)
  assert.ok(markerAt(1200) > 0.4 && markerAt(1200) < 0.6)
  near(markerAt(1600), 0)
})

test('bench lifts released in the band score; no input gives no result', () => {
  const inBand = (band.from + band.to) / 2
  assert.equal(benchResult([]), null)
  assert.equal(benchResult([inBand, inBand, inBand, inBand, inBand]), 'great')
  assert.equal(benchResult([inBand, inBand, inBand, 0, 1]), 'good')
  assert.equal(benchResult([0, 1, inBand, 0, 1]), 'ok')
  assert.equal(benchResult([0, 0, 0, 0, 0]), 'ok') // tried every lift: something for the effort
  // A lift held without letting go counts as a miss (recorded as -1).
  assert.equal(benchResult([-1, -1, -1, -1, -1]), null)
})

test('jump rope: taps on the beat score, taps off the beat cancel them out', () => {
  const lead = 3 * beatGap
  const onBeat = Array.from({ length: beats }, (_, i) => lead + i * beatGap + 20)
  assert.equal(ropeResult([]), null)
  assert.equal(ropeResult(onBeat), 'great')
  assert.equal(ropeResult(onBeat.slice(0, 10)), 'good')
  assert.equal(ropeResult(onBeat.slice(0, 3)), 'ok')
  // Mashing between beats does not win: every stray tap takes one hit away.
  const mash = Array.from({ length: 200 }, (_, i) => lead + i * 50)
  assert.notEqual(ropeResult(mash), 'great')
  assert.notEqual(ropeResult(mash), 'good')
})

test('punching bag: taps in 10 seconds, with impossibly fast repeats ignored', () => {
  assert.equal(bagTime, 10000)
  const every = ms => Array.from({ length: Math.floor(bagTime / ms) }, (_, i) => i * ms)
  assert.equal(bagResult([]), null)
  assert.equal(bagResult(every(150)), 'great') // about 6.7 a second
  assert.equal(bagResult(every(220)), 'good') // about 4.5 a second
  assert.equal(bagResult(every(1000)), 'ok')
  // A doubled synthetic click (two events 5 ms apart) counts once.
  assert.equal(bagResult(every(220).flatMap(t => [t, t + 5])), 'good')
  // Taps after the 10 seconds do not count.
  assert.equal(bagResult(every(1000).map(t => t + bagTime)), null)
})

test('the punch counter shows the punches the grade counts', () => {
  // 30 pairs of taps 10 ms apart, the pairs 250 ms apart: 30 punches, not 60, and an OK.
  const pairs = Array.from({ length: 30 }, (_, i) => [i * 250, i * 250 + 10]).flat()
  assert.equal(bagTaps(pairs), 30)
  assert.equal(bagResult(pairs), 'ok')
  assert.equal(bagTaps([]), 0)
})

test('a bench lift held past 3 seconds is a miss, however late the release is noticed', () => {
  assert.equal(benchLift(longestLift + 1), -1)
  assert.equal(benchLift(800), markerAt(800))
})

test('the gain shows one decimal when it is not whole', () => {
  assert.equal(gainText('great', 1), '15')
  assert.equal(gainText('great', 5), '7.5')
  assert.equal(gainText('ok', 3), '3.3')
})
