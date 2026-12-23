import { test } from 'node:test'
import assert from 'node:assert/strict'
import { floorHeight, move, route, walkable } from '../src/town/paths.ts'

const spawn = { x: 0, z: 2.5 }
const park = { x: -4, z: 10.85 }
const stops = [spawn, { x: 0, z: 1.63 }, { x: -6.15, z: 2.58 }, { x: 6, z: 2.55 }, park]

// The rest of the street, west to east: décor, library, shop for rent, restaurant, nail supply,
// fashion, City Hall and the far shop for rent.
const shops = [[-37, 2.2], [-31, 2.2], [-24, 2.1], [-18, 2.3], [-12, 2.75], [12, 2.2], [18, 2.2], [24, 2.1], [30, 2.3]]
  .map(([x, z]) => ({ x, z }))

test('the storefronts, promenade, bridge and park are open, with clearance around props', () => {
  for (const p of [...stops, ...shops, { x: -9, z: 3 }, { x: 9, z: 3 }, { x: -10, z: 3 }, { x: -39, z: 3 },
    { x: 33, z: 3 }, { x: 4, z: 6 }, { x: 0, z: 17 }])
    assert.ok(walkable(p), JSON.stringify(p))
  for (const [x, z] of [
    [0, 0.5], [2.18, 1.01], [-7.53, 1.55], [-4.26, 1.64], [6, 1.71], [3, 4.4],
    [0, 6], [2.87, 6], [5.13, 7], [-4, 9.6], [9, 9.6], [-7.93, 9.37],
    [-4.1, 14.51], [6.9, 14.51], [10, 12], [0, 19],
    // Past the street's ends, the canal beyond the promenade, restaurant tables, a street tree and a neighbour.
    [-39.5, 3], [33.5, 3], [-34, 0.9], [-12, 5], [20, 6], [-12, 1.5], [15, 1.2], [13.4, 1.35],
  ]) assert.equal(walkable({ x, z }), false, `${x}, ${z}`)
})

test('every building on the long street can be reached on foot from the salon and from either end', () => {
  for (const from of [spawn, { x: -39, z: 3 }, { x: 33, z: 3 }, park]) for (const to of shops) {
    const path = route(from, to)
    assert.deepEqual(path.at(-1), to, JSON.stringify({ from, to }))
    let p = from
    for (const next of path) {
      const end = move(p, next.x - p.x, next.z - p.z)
      assert.ok(Math.hypot(next.x - end.x, next.z - end.z) < 1e-6, JSON.stringify({ p, next, end }))
      p = next
    }
  }
})

test('clicks reach each landmark and both sides of the fountains in clear straight legs', () => {
  const destinations = [...stops, { x: -8, z: 17 }, { x: 8, z: 17 }, { x: 4, z: 6.64 }]
  for (const from of destinations) for (const to of destinations) {
    if (from === to) continue
    const path = route(from, to)
    assert.deepEqual(path.at(-1), to)
    assert.notDeepEqual(path[0], from)
    let p = from
    for (const next of path) {
      const end = move(p, next.x - p.x, next.z - p.z)
      assert.ok(Math.hypot(next.x - end.x, next.z - end.z) < 1e-6, JSON.stringify({ p, next, end }))
      p = next
    }
  }
  assert.deepEqual(route(spawn, stops[2]), [stops[2]])
})

test('blocked clicks land nearby and distant off-map clicks do nothing', () => {
  for (const [x, z, limit] of [[6, 1.71, 0.9], [0, 6, 2.1], [-4.1, 14.51, 3], [9.3, 3, 0.5]]) {
    const end = route(spawn, { x, z }).at(-1)
    assert.ok(end && walkable(end))
    assert.ok(Math.hypot(end.x - x, end.z - z) <= limit)
  }
  assert.deepEqual(route(spawn, { x: 100, z: 100 }), [])
  assert.deepEqual(route(spawn, spawn), [])
})

test('a blocked starting point first recovers to nearby ground', () => {
  const path = route({ x: -5.15, z: 2.35 }, park)
  assert.ok(path.length && walkable(path[0]))
  assert.ok(Math.hypot(path[0].x + 5.15, path[0].z - 2.35) < 0.4)
  assert.deepEqual(path.at(-1), park)
})

test('walking crosses the arched planks, but cannot tunnel through railings, water or props', () => {
  const start = { x: 4, z: 3 }
  const crest = move(start, 0, 3.64)
  assert.deepEqual(start, { x: 4, z: 3 })
  assert.ok(Math.abs(crest.z - 6.64) < 1e-6)
  assert.ok(Math.abs(floorHeight(crest) - 0.56) < 1e-6)
  assert.equal(floorHeight(start), 0)
  assert.ok(move(crest, 8, 0).x < 5)
  assert.ok(move(crest, 0, 4).z > 10)
  assert.ok(move(spawn, 0, 14).z < 4.5)
  assert.ok(move(park, 0, 7).z < 12.5)
  const slide = move(spawn, 1, 4)
  assert.ok(slide.x > 0.99 && slide.z > 4 && slide.z < 4.5)
  const edge = move(spawn, -50, 0)
  assert.ok(edge.x <= -32.9 && walkable(edge))
  assert.ok(move({ x: 20, z: 3 }, 0, 5).z <= 4.18) // no promenade east of the bridge block
})
