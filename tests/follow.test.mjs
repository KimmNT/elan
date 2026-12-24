import test from 'node:test'
import assert from 'node:assert/strict'
import { createFollowers } from '../src/world/follow.ts'

const open = { clear: () => true }
const run = (pack, path, seconds, world = open, dt = 1 / 30) => {
  // The leader walks the path at 2.9 m/s, then stands at its end.
  let at = { ...path[0] }, leg = 1
  const seen = []
  for (let t = 0; t < seconds; t += dt) {
    let budget = 2.9 * dt
    while (budget > 0 && leg < path.length) {
      const next = path[leg], gap = Math.hypot(next.x - at.x, next.z - at.z)
      if (gap <= budget) { at = { ...next }; budget -= gap; leg++ } else {
        at = { x: at.x + (next.x - at.x) * budget / gap, z: at.z + (next.z - at.z) * budget / gap }
        budget = 0
      }
    }
    pack.update(at, 0, dt, world)
    seen.push(pack.pets.map(p => ({ ...p.point })))
  }
  return { at, seen }
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

test('a pet catches up and waits a short way behind once the owner stops', () => {
  const pack = createFollowers(1)
  pack.reset({ x: 0, z: 0 }, 0, open)
  const { at } = run(pack, [{ x: 0, z: 0 }, { x: 6, z: 0 }], 5)
  const d = dist(pack.pets[0].point, at)
  assert.ok(d > 0.6 && d < 1.1, `waits ${d.toFixed(2)} m from the owner`)
  assert.equal(pack.pets[0].moving, false)
})

test('several pets follow in a line, each keeping its distance from the one ahead', () => {
  const pack = createFollowers(3)
  pack.reset({ x: 0, z: 0 }, 0, open)
  const { at } = run(pack, [{ x: 0, z: 0 }, { x: 8, z: 0 }], 6)
  const [a, b, c] = pack.pets.map(p => p.point)
  assert.ok(dist(a, at) > 0.6, 'first pet keeps off the owner')
  assert.ok(dist(a, b) > 0.4 && dist(b, c) > 0.4, `apart: ${dist(a, b).toFixed(2)}, ${dist(b, c).toFixed(2)}`)
  assert.ok(dist(c, at) < 3, 'the last pet is not left behind')
})

test('pets follow the owner round a corner instead of cutting across it', () => {
  const pack = createFollowers(2)
  pack.reset({ x: 0, z: 0 }, 0, open)
  const { seen } = run(pack, [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 4 }], 5)
  // Cutting the corner would pass through x≈2, z≈2; following the route keeps every pet on the two legs.
  for (const frame of seen.slice(40)) for (const p of frame) {
    const offRoute = Math.min(Math.abs(p.z), Math.abs(p.x - 4))
    assert.ok(offRoute < 0.35, `pet at ${p.x.toFixed(2)},${p.z.toFixed(2)} left the route`)
  }
})

test('a pet never steps onto blocked ground', () => {
  // A wall at x 2..3: the owner is carried over it, the pet stops short.
  const world = { clear: (a, b) => ![a, b].some(p => p.x > 2 && p.x < 3) }
  const pack = createFollowers(1)
  pack.reset({ x: 0, z: 0 }, 0, world)
  const { seen } = run(pack, [{ x: 0, z: 0 }, { x: 6, z: 0 }], 4, world)
  for (const frame of seen) assert.ok(!(frame[0].x > 2 && frame[0].x < 3), `pet stood at ${frame[0].x.toFixed(2)}`)
})

test('a pet that starts behind a wall finds the way round when the ground offers a route', () => {
  // A wall along z = 1 from x -2 to 2; the pet starts north of it (its bed), the owner waits south of it.
  const blocked = p => p.z > 0.8 && p.z < 1.2 && p.x > -2 && p.x < 2
  const clear = (a, b) => {
    for (let i = 0; i <= 20; i++) if (blocked({ x: a.x + (b.x - a.x) * i / 20, z: a.z + (b.z - a.z) * i / 20 })) return false
    return true
  }
  const world = { clear, route: (a, b) => [{ x: 2.4, z: a.z }, { x: 2.4, z: b.z }, { ...b }] }
  const pack = createFollowers(1)
  pack.place([{ x: 0, z: 2 }], { x: 0, z: -2 })
  for (let i = 0; i < 300; i++) pack.update({ x: 0, z: -2 }, 0, 1 / 30, world)
  const p = pack.pets[0].point
  assert.ok(p.z < 0.8, `pet reached the owner's side (at ${p.x.toFixed(2)},${p.z.toFixed(2)})`)
})

function spreadOut(blocked, owner, yaw) {
  const clear = (a, b) => {
    for (let i = 0; i <= 20; i++) if (blocked({ x: a.x + (b.x - a.x) * i / 20, z: a.z + (b.z - a.z) * i / 20 })) return false
    return true
  }
  const pack = createFollowers(4)
  pack.reset(owner, yaw, { clear })
  const all = [owner, ...pack.pets.map(p => p.point)]
  for (let i = 0; i < all.length; i++) {
    if (i) assert.ok(!blocked(all[i]), `pet ${i} on blocked ground`)
    for (let j = i + 1; j < all.length; j++) {
      const d = Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z)
      assert.ok(d >= 0.4, `${i ? 'pet ' + i : 'owner'} and pet ${j} only ${d.toFixed(2)} apart`)
    }
  }
}

test('four pets reset in a corner (a room door) stand apart from each other and the owner', () => {
  // The Home street door: a wall just left of the owner, the front boundary just ahead of them.
  spreadOut(p => p.x < -3.5 || p.z > 2.65 || p.z < -3, { x: -3.3, z: 1.75 }, Math.PI / 2)
})

test('four pets reset on a narrow strip (a step and planter) stand apart', () => {
  // The élan pin: the strip is closed by the step just behind the owner.
  spreadOut(p => p.z > 1.9 || p.z < 1.35 || p.x > 0.3 || p.x < -4, { x: -0.3, z: 1.63 }, -Math.PI / 2)
})

test('place sets each pet where it is (its bed) to set off from', () => {
  const pack = createFollowers(2)
  pack.place([{ x: 1, z: 1 }, { x: -1, z: 1 }], { x: 0, z: 0 })
  assert.deepEqual(pack.pets.map(p => p.point), [{ x: 1, z: 1 }, { x: -1, z: 1 }])
})

test('reset puts each pet beside the owner, clear of a blocked side', () => {
  const world = { clear: (a, b) => b.x >= -0.01 || a.x >= -0.01 && b.x >= -0.01 }
  const pack = createFollowers(2)
  pack.reset({ x: 0, z: 0 }, 0, world)
  for (const p of pack.pets) {
    assert.ok(p.point.x >= -0.01, 'not on the blocked side')
    assert.ok(dist(p.point, { x: 0, z: 0 }) > 0.3, 'not on top of the owner')
  }
})
