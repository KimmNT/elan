import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderFor, enter, next, remember, emptyQueues } from '../src/audio/playlist.ts'

const five = ['a', 'b', 'c', 'd', 'e']

test('the radio station migrates the last track, offset and its queue from an older place playlist', () => {
  const old = {
    last: { track: 'c', offset: 42.5 },
    places: {
      salon: { order: ['a', 'b', 'c', 'd', 'e'], index: 2, track: 'c', offset: 10 },
      decor: { order: ['e', 'c', 'a', 'd', 'b'], index: 1, track: 'c', offset: 42.5 },
    },
  }
  const station = enter(old, 'radio', five)
  assert.equal(station.track, 'c')
  assert.equal(station.offset, 42.5)
  assert.deepEqual(station.queues.places.radio.order, ['e', 'c', 'a', 'd', 'b'])
  assert.deepEqual(Object.keys(station.queues.places), ['radio'])
  assert.equal(next(station.queues, 'radio', five).track, 'a')
})

test('the station restores the last offset even if only the legacy last-song record survived', () => {
  const station = enter({ last: { track: 'd', offset: 17 }, places: {} }, 'radio', five)
  assert.equal(station.track, 'd')
  assert.equal(station.offset, 17)
  const reload = enter(remember(station.queues, 'radio', 'd', 35), 'radio', five)
  assert.equal(reload.track, 'd')
  assert.equal(reload.offset, 35)
  assert.deepEqual(reload.queues.places.radio.order, station.queues.places.radio.order)
})

test('each place has its own fixed order of the shared list', () => {
  const salon = orderFor('salon', five), cafe = orderFor('cafe', five), decor = orderFor('decor', five)
  for (const order of [salon, cafe, decor]) assert.deepEqual([...order].sort(), five)
  assert.notDeepEqual(salon, cafe)
  assert.notDeepEqual(cafe, decor)
  assert.notDeepEqual(salon, decor)
  assert.deepEqual(orderFor('salon', five), salon) // the same every visit
})

test('a full cycle in one place plays every track once', () => {
  let q = emptyQueues()
  let step = enter(q, 'cafe', five)
  q = step.queues
  const heard = [step.track]
  for (let i = 1; i < five.length; i++) {
    step = next(q, 'cafe', five)
    q = step.queues
    heard.push(step.track)
  }
  assert.deepEqual([...heard].sort(), five)
  assert.equal(next(q, 'cafe', five).track, heard[0]) // then the cycle starts again
})

test('Previous wraps to the last track and Next returns to the first at zero offset', () => {
  const first = enter(emptyQueues(), 'salon', five)
  const last = next(remember(first.queues, 'salon', first.track, 42), 'salon', five, -1)
  assert.equal(last.track, first.queues.places.salon.order.at(-1))
  assert.equal(last.offset, 0)
  const back = next(last.queues, 'salon', five, 1)
  assert.equal(back.track, first.track)
  assert.equal(back.offset, 0)
})

test('switching down to the free piano removes locked songs and keeps that choice on unlock', () => {
  let step = enter(emptyQueues(), 'salon', five)
  if (step.track === 'a') step = next(step.queues, 'salon', five)
  const reset = enter(step.queues, 'salon', ['a'])
  assert.equal(reset.track, 'a')
  assert.equal(reset.offset, 0)
  const unlocked = enter(reset.queues, 'salon', five)
  assert.equal(unlocked.track, 'a')
  assert.deepEqual([...unlocked.queues.places.salon.order].sort(), five)
})

test('coming back to a place resumes its song where it was', () => {
  let q = enter(emptyQueues(), 'salon', five).queues
  const track = q.places.salon.track
  q = remember(q, 'salon', track, 42.5)
  q = enter(q, 'cafe', five).queues
  const back = enter(q, 'salon', five)
  assert.equal(back.track, track)
  assert.equal(back.offset, 42.5)
})

test('a new place does not open on the song just heard when another exists', () => {
  // Find a place whose first track is the one heard last, then enter it.
  let q = enter(emptyQueues(), 'salon', five).queues
  const heard = q.places.salon.track
  q = remember(q, 'salon', heard, 10)
  const place = ['cafe', 'decor', 'gym', 'supply', 'fashion', 'restaurant', 'home', 'street']
    .find(p => orderFor(p, five)[0] === heard)
  assert.ok(place, 'some place starts on the same track')
  const step = enter(q, place, five)
  assert.notEqual(step.track, heard)
  assert.equal(step.offset, 0)
})

test('with one track, a new place keeps playing it from where it was heard', () => {
  let q = enter(emptyQueues(), 'salon', ['solo']).queues
  q = remember(q, 'salon', 'solo', 73)
  const cafe = enter(q, 'cafe', ['solo'])
  assert.equal(cafe.track, 'solo')
  assert.equal(cafe.offset, 73)
  assert.equal(next(cafe.queues, 'cafe', ['solo']).track, 'solo')
})

test('with one track, coming back to a place keeps the song running instead of rewinding it', () => {
  let q = enter(emptyQueues(), 'salon', ['solo']).queues
  q = remember(q, 'salon', 'solo', 10)
  q = enter(q, 'street', ['solo']).queues
  q = remember(q, 'street', 'solo', 20)
  const back = enter(q, 'salon', ['solo'])
  assert.equal(back.track, 'solo')
  assert.equal(back.offset, 20)
  // many fast changes never rewind it either
  let queues = back.queues, here = 'salon'
  for (const [place, at] of [['cafe', 25], ['street', 26], ['salon', 27], ['cafe', 31]]) {
    const step = enter(remember(queues, here, 'solo', at), place, ['solo'])
    assert.equal(step.offset, at)
    queues = step.queues
    here = place
  }
})

test('a damaged saved order with a song twice still plays each song once a cycle', () => {
  const damaged = { last: null, places: { cafe: { order: ['a', 'a', 'b', 'c', 'd', 'e'], index: 0, track: 'a', offset: 0 } } }
  let step = enter(damaged, 'cafe', five)
  let q = step.queues
  const heard = [step.track]
  for (let i = 1; i < five.length; i++) {
    step = next(q, 'cafe', five)
    q = step.queues
    heard.push(step.track)
  }
  assert.deepEqual([...heard].sort(), five)
})

test('a removed track is skipped and a new one joins the order', () => {
  let q = enter(emptyQueues(), 'gym', five).queues
  const gone = q.places.gym.track
  q = remember(q, 'gym', gone, 30)
  const now = five.filter(id => id !== gone).concat('f')
  const step = enter(q, 'gym', now)
  assert.notEqual(step.track, gone)
  assert.equal(step.offset, 0)
  let queues = step.queues
  const heard = [step.track]
  for (let i = 1; i < now.length; i++) {
    const s = next(queues, 'gym', now)
    queues = s.queues
    heard.push(s.track)
  }
  assert.deepEqual([...heard].sort(), [...now].sort())
})

test('an empty list plays nothing, and damaged saved queues start over', () => {
  assert.equal(enter(emptyQueues(), 'salon', []).track, null)
  const damaged = { last: 7, places: { salon: { order: 'x', index: -3, track: 9, offset: 'no' } } }
  const step = enter(damaged, 'salon', five)
  assert.ok(five.includes(step.track))
  assert.equal(step.offset, 0)
})
