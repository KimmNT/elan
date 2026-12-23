import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector3 } from 'three'
import { frameTown } from '../src/town/camera.ts'
import { floorHeight, walkable } from '../src/town/paths.ts'

const sizes = [[1280, 720], [1920, 929], [1024, 768], [390, 844], [844, 390]]
const point = new Vector3()
function onScreen(camera, x, y, z) {
  point.set(x, y, z).project(camera)
  return Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1
}

const wide = [[1280, 720], [1442, 732], [1920, 929], [1920, 800]]

test('walking on a wide screen shows about four buildings and reveals more as the owner walks', () => {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  const fronts = [-37, -31, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30]
  for (const [width, height] of wide) {
    const seen = new Set()
    for (let owner = -39; owner <= 33; owner += 1) {
      frameTown(camera, width, height, owner, false, 2.5)
      const shown = fronts.filter((x) => onScreen(camera, x, 3, -1.8))
      assert.ok(shown.length >= 4 && shown.length <= 5, `${shown.length} fronts at ${width} × ${height}, owner at ${owner}`)
      for (const x of shown) seen.add(x)
    }
    assert.equal(seen.size, fronts.length, `every front comes into view at ${width} × ${height}`)
  }
})

test('walking keeps the owner and the ground ahead in view anywhere, and the roofs while on the pavement', () => {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  for (const [width, height] of [...sizes, ...wide])
    for (let x = -39; x <= 33; x += 1)
      for (let z = 1.2; z <= 17.81; z += 0.4) {
        if (!walkable({ x, z })) continue
        const view = frameTown(camera, width, height, x, false, z)
        const at = `${width} × ${height}, owner at (${x}, ${z.toFixed(1)})`
        // The view never runs past either end of the drawn street: the townhouse's garden west, the last shop east.
        assert.ok(view.x - view.span / 2 >= -41.001 && view.x + view.span / 2 <= 35.001, at)
        const ground = floorHeight({ x, z })
        assert.ok(onScreen(camera, x, ground, z) && onScreen(camera, x, ground + 2.2, z), `owner, ${at}`)
        assert.ok(onScreen(camera, x, 0, z + 1.5), `ground ahead, ${at}`)
        if (z > 4.18) continue
        // The camera looks along the street at a slight angle, so keep a 2.3-unit margin at the sides.
        const edge = view.span / 2 - 2.3
        for (const rx of [view.x - edge, view.x, view.x + edge])
          assert.ok(onScreen(camera, rx, 6.7, -2.6), `roof at ${rx}, ${at}`)
        if (Math.abs(24 - view.x) < edge) assert.ok(onScreen(camera, 24, 8.6, -2.3), `City Hall spire, ${at}`)
      }
})

test('the map views show every building on wide screens', () => {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  for (const [width, height] of sizes.filter(([w, h]) => w >= h)) {
    frameTown(camera, width, height, 30, true)
    for (const x of [-37, -31, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30]) assert.ok(onScreen(camera, x, 5, -1.8), `${x} at ${width} × ${height}`)
  }
})
