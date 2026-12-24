import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alley, floorHeight, move, route, walkable } from '../src/town/paths.ts'
import { rows, places, stops } from '../src/town/layout.ts'

const length = path => path.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) : 0), 0)
// Every leg of a route stays on open ground.
function walkableLegs(from, path) {
  let a = from
  for (const b of path) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1)
    for (let i = 1; i <= n; i++) {
      const p = { x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }
      if (!walkable(p)) return p
    }
    a = b
  }
  return null
}

test('every door is on open ground', () => {
  for (const [id, stop] of Object.entries(stops)) assert.ok(walkable(stop), `${id} at ${stop.x}, ${stop.z}`)
})

test('every building can be reached from élan’s door, and élan from every building', () => {
  for (const [id, stop] of Object.entries(stops)) {
    if (id === 'salon') continue
    const there = route(stops.salon, stop), back = route(stop, stops.salon)
    assert.ok(there.length > 0, `élan to ${id}`)
    assert.ok(back.length > 0, `${id} to élan`)
    assert.equal(walkableLegs(stops.salon, there), null, `élan to ${id} stays on open ground`)
  }
})

test('the midnight walk home starts from the front row’s far east', () => {
  const corner = { x: rows.front.east - 0.5, z: rows.front.z + 2.5 }
  assert.ok(walkable(corner))
  const path = route(corner, stops.home)
  assert.ok(path.length > 0)
  assert.equal(walkableLegs(corner, path), null)
})

test('the walk from élan stays short: under 30 on this side of the canal, under 40 across it', () => {
  for (const [id, stop] of Object.entries(stops)) {
    if (id === 'salon') continue
    // route() leaves out the start, so count the first leg from élan's door too.
    const walked = length([stops.salon, ...route(stops.salon, stop)])
    const limit = places[id].row === 'front' || id === 'park' ? 40 : 30
    assert.ok(walked < limit, `élan to ${id}: ${walked.toFixed(1)} (limit ${limit})`)
  }
})

test('the alley beside élan leads straight through to the lane', () => {
  const walked = id => length([stops.salon, ...route(stops.salon, stops[id])])
  for (let z = rows.middle.z + 1.2; z >= rows.back.z + 4.18; z -= 0.25) assert.ok(walkable({ x: alley.x, z }), `alley at z ${z}`)
  assert.ok(walked('gym') < 22, `élan to the gym: ${walked('gym').toFixed(1)}`)
  assert.ok(walked('home') < 26, `élan to home: ${walked('home').toFixed(1)}`)
  // The alley is a path, not a way into the buildings either side of it.
  for (const x of [alley.x - alley.half - 0.4, alley.x + alley.half + 0.4]) assert.ok(!walkable({ x, z: -3 }), `wall at ${x}`)
})

test('blocked clicks land nearby and distant off-map clicks do nothing', () => {
  // A click on a back-row shop front, within the three units a blocked click snaps across.
  const target = { x: 0, z: rows.back.z - 1 }
  const inside = route(stops.salon, target)
  assert.ok(inside.length > 0)
  const end = inside.at(-1)
  assert.ok(Math.hypot(end.x - target.x, end.z - target.z) <= 3)
  assert.deepEqual(route(stops.salon, { x: 60, z: 0 }), [])
})

test('both bridges carry the walker over the canal; railings and water do not', () => {
  assert.ok(floorHeight({ x: 4, z: 6.64 }) > 0.3)
  assert.ok(floorHeight({ x: -17.5, z: 6.8 }) >= 0.08)
  assert.equal(floorHeight({ x: 0, z: 2.5 }), 0)
  assert.ok(walkable({ x: -17.5, z: 6.8 }))
  assert.ok(move({ x: -8, z: 3 }, 0, 6).z <= 4.18)
  assert.ok(move({ x: 4, z: 6.6 }, 8, 0).x < 5)
})

test('a blocked starting point first recovers to nearby ground', () => {
  const path = route({ x: 0, z: -1 }, stops.home)
  assert.ok(path.length > 0)
  assert.ok(walkable(path[0]))
})
