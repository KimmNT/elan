import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tracks, trackSrc, placeBed, spotBed, effectSrc, spotLevel } from '../src/content/sound.ts'

test('the starter piano, place sounds and effects use built-in MP3 files', () => {
  assert.equal(tracks[0].title, 'By the Window')
  const all = [tracks[0].src, ...Object.values(placeBed), ...Object.values(spotBed), ...Object.values(effectSrc)]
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
