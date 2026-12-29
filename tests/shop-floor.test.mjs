import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shopLayout } from '../src/town/shop-layout.ts'

for (const id of ['perfume', 'spa']) {
  test(id + ' visitors can reach every station and the way out around real furniture', () => {
    const room = shopLayout(id)
    assert.equal(room.free({ x: -1, z: 0 }), false)
    assert.equal(room.free({ x: 0, z: 4 }), false)
    const stops = [...Object.values(room.stations).map(s => s.stand), ...Object.values(room.posts)]
    for (const from of stops) for (const to of stops) {
      const path = room.route(from, to)
      let here = from
      for (const step of path) {
        assert.ok(room.clear(here, step), JSON.stringify({from, to, here, step}))
        here = step
      }
      assert.ok(Math.hypot(here.x - to.x, here.z - to.z) < .15, JSON.stringify({ from, to, here }))
    }
  })
}
