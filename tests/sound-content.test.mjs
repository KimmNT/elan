import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tracks, trackSrc, placeBed, spotBed, effectSrc, spotLevel } from '../src/content/sound.ts'

test('every sound file sits under /assets/audio/ as an mp3', () => {
  const all = [...tracks.map(t => t.src), ...Object.values(placeBed), ...Object.values(spotBed), ...Object.values(effectSrc)]
  for (const src of all) assert.match(src, /^\/assets\/audio\/[a-z-]+\.mp3$/)
  assert.equal(trackSrc('by-the-window'), '/assets/audio/by-the-window.mp3')
  assert.equal(trackSrc('missing'), undefined)
})

test('a street spot is full close by, silent far away and smooth between', () => {
  assert.equal(spotLevel(0), 1)
  assert.equal(spotLevel(4), 1)
  assert.equal(spotLevel(16), 0)
  assert.equal(spotLevel(40), 0)
  assert.equal(spotLevel(Infinity), 0)
  assert.equal(spotLevel(NaN), 0)
  assert.ok(Math.abs(spotLevel(10) - 0.5) < 1e-9)
  assert.ok(spotLevel(6) > spotLevel(8) && spotLevel(8) > spotLevel(12))
})
