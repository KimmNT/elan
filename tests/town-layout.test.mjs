import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rows, places, stops, rowsCovering, rentalLots } from '../src/town/layout.ts'

test('the fifth rental extends the lane west of Home and preserves the other rows', () => {
  assert.deepEqual(rows.back.lots, ['rentLaneWest', 'home', 'gym', 'rentBack', 'decor', 'rentNorth'])
  assert.deepEqual(rows.middle.lots, ['supply', 'shop', 'salon', 'fashion', 'rentEast'])
  assert.deepEqual(rows.front.lots, ['restaurant', 'cafe', 'park', 'cityhall', 'library'])
  for (const row of Object.values(rows)) {
    const xs = row.lots.map(p => places[p].x)
    assert.ok(xs.every((x, i) => i === 0 || x > xs[i - 1]), `${row.lots} run west to east`)
  }
  assert.equal(places.salon.x, 0)
  assert.equal(places.salon.row, 'middle')
})

test('five shops for rent, and the gym beside home', () => {
  const rentals = Object.keys(places).filter(id => places[id].name === 'For rent')
  assert.equal(rentals.length, 5)
  assert.deepEqual(new Set(rentalLots), new Set(rentals))
  assert.equal(places.gym.row, places.home.row)
  assert.ok(Math.abs(places.gym.x - places.home.x) <= 6.5)
})

test('the lane is north of the middle row and the front row stands across the canal', () => {
  assert.ok(rows.back.z < rows.middle.z && rows.middle.z < rows.front.z)
  assert.ok(rows.front.z - rows.middle.z >= 16)
})

test('a row fades only while it covers the owner', () => {
  assert.deepEqual(rowsCovering(stops.salon), [])
  assert.ok(rowsCovering({ x: 0, z: rows.back.z + 2.5 }).includes('middle'))
  assert.deepEqual(rowsCovering(stops.library), [])
})

test('every door stop sits on its own row’s pavement', () => {
  for (const [id, place] of Object.entries(places)) {
    if (id === 'park') continue
    const z = stops[id].z, row = rows[place.row]
    assert.ok(z >= row.z + 1.2 && z <= row.z + 4.18, `${id} stop ${z} on the ${place.row} pavement`)
    assert.ok(Math.abs(stops[id].x - place.x) < 1, `${id} stop in front of its door`)
  }
})
