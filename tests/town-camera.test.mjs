import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector3 } from 'three'
import { frameTown, townWest, townEast } from '../src/town/camera.ts'
import { floorHeight, walkable } from '../src/town/paths.ts'
import { rows, places } from '../src/town/layout.ts'

const sizes = [[1280, 720], [1920, 929], [1024, 768], [390, 844], [844, 390]]
const wide = [[1280, 720], [1442, 732], [1920, 929], [1920, 800]]
const point = new Vector3()
function onScreen(camera, x, y, z) {
  point.set(x, y, z).project(camera)
  return Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1
}
const camera = () => new OrthographicCamera(-1, 1, 1, -1, 0.1, 140)
// Each building's sign, just above its door, and its pin.
const signs = Object.entries(places).filter(([id]) => id !== 'park').map(([id, p]) => [id, p.x, 3.3, rows[p.row].z - 0.06])

test('walking on a wide screen shows a few of the row’s buildings and reveals the rest along it', () => {
  const view = camera()
  for (const [name, row] of Object.entries(rows)) {
    // The park counts as one of the front row's lots: it fills the middle of that row's view.
    const fronts = row.lots.map(id => places[id].x)
    for (const [width, height] of wide) {
      const seen = new Set()
      for (let owner = row.west; owner <= row.east; owner += 1) {
        frameTown(view, width, height, owner, false, row.z + 2.5)
        const shown = fronts.filter(x => onScreen(view, x, 3, row.z - 1.8))
        // The front row's park is wide enough to fill the view on its own.
        assert.ok(shown.length >= (name === 'front' ? 1 : 3) && shown.length <= 5, `${shown.length} ${name} fronts at ${width} × ${height}, owner at ${owner}`)
        for (const x of shown) seen.add(x)
      }
      assert.equal(seen.size, fronts.length, `every ${name} front comes into view at ${width} × ${height}`)
    }
  }
})

test('walking keeps the owner and the ground ahead in view anywhere, and their row’s roofs on a pavement', () => {
  const view = camera()
  for (const [width, height] of [...sizes, ...wide])
    for (let x = -25; x <= 25; x += 1)
      for (let z = rows.back.z + 1.2; z <= rows.front.z + 4.19; z += 0.4) {
        if (!walkable({ x, z })) continue
        const frame = frameTown(view, width, height, x, false, z)
        const at = `${width} × ${height}, owner at (${x}, ${z.toFixed(1)})`
        assert.ok(frame.x - frame.span / 2 >= -townWest - 0.001 && frame.x + frame.span / 2 <= townEast + 0.001, at)
        const ground = floorHeight({ x, z })
        assert.ok(onScreen(view, x, ground, z) && onScreen(view, x, ground + 2.2, z), `owner, ${at}`)
        assert.ok(onScreen(view, x, 0, Math.min(z + 1.5, rows.front.z + 4.18)), `ground ahead, ${at}`)
        const row = Object.values(rows).find(r => z >= r.z + 1.2 && z <= r.z + 4.18)
        if (!row) continue
        const edge = frame.span / 2 - 2.3
        for (const rx of [frame.x - edge, frame.x, frame.x + edge])
          assert.ok(onScreen(view, rx, 6.7, row.z - 2.6), `roof at ${rx}, ${at}`)
        const hall = places.cityhall
        if (row === rows[hall.row] && Math.abs(hall.x - frame.x) < edge)
          assert.ok(onScreen(view, hall.x, 8.6, row.z - 2.3), `City Hall spire, ${at}`)
      }
})

test('walking from one row to the next moves the view smoothly, without a jump at the next pavement', () => {
  const view = camera()
  // The east connector from the lane down to the main street, and the bridge path from the main street to the front row.
  const paths = [
    [16.5, rows.back.z + 2.5, rows.middle.z + 2.5],
    [4, rows.middle.z + 2.5, rows.front.z + 2.5],
  ]
  for (const [width, height] of [...sizes, ...wide])
    for (const [x, from, to] of paths) {
      let last = frameTown(view, width, height, x, false, from).z
      for (let z = from + 0.05; z <= to; z += 0.05) {
        const next = frameTown(view, width, height, x, false, z).z
        // 0.05 of walking may move the view at most 0.5: a gentle follow, never a cut.
        assert.ok(Math.abs(next - last) <= 0.5, `view moved ${(next - last).toFixed(2)} at depth ${z.toFixed(2)}, x ${x}, ${width} × ${height}`)
        last = next
      }
    }
})

test('the map views show every building’s sign and pin on wide screens', () => {
  const view = camera()
  for (const [width, height] of sizes.filter(([w, h]) => w >= h)) {
    frameTown(view, width, height, 0, true)
    for (const [id, x, y, z] of signs) assert.ok(onScreen(view, x, y, z), `${id} sign at ${width} × ${height}`)
    for (const [id, p] of Object.entries(places)) assert.ok(onScreen(view, p.x, p.y, p.z), `${id} pin at ${width} × ${height}`)
  }
})

test('phone-width map views can pan to every sign', () => {
  const view = camera()
  for (const [id, x, y, z] of signs) {
    let found = false
    for (let focus = -30; focus <= 30 && !found; focus += 2)
      for (let depth = rows.back.z; depth <= rows.front.z + 4 && !found; depth += 2) {
        frameTown(view, 390, 844, focus, true, depth)
        found = onScreen(view, x, y, z)
      }
    assert.ok(found, `${id} reachable on a phone`)
  }
})

test('a map view tall enough for all three rows stays centred when dragged north or south', () => {
  const view = camera()
  const centres = [-80, -30, 0, 40, 90].map(depth => frameTown(view, 390, 844, 0, true, depth).z)
  for (const z of centres) assert.ok(Math.abs(z - centres[2]) < 1e-6, `centre ${z} after a drag, ${centres[2]} at rest`)
})
