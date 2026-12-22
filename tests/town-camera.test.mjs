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

test('walking keeps the owner, rooftops and nearby ground in view anywhere on the street', () => {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  for (const [width, height] of sizes) for (const owner of [-33, -24, -12, 0, 4, 12, 24, 33]) {
    const view = frameTown(camera, width, height, owner)
    const at = `${width} × ${height}, owner at ${owner}`
    // The view never runs past either end of the drawn street.
    assert.ok(view.x - view.span / 2 >= -35.001 && view.x + view.span / 2 <= 35.001, at)
    // The camera looks along the street at a slight angle, so keep the same 2.3-unit margin as the old fixed view.
    const edge = view.span / 2 - 2.3
    for (const x of [view.x - edge, view.x, view.x + edge]) {
      assert.ok(onScreen(camera, x, 6.7, -2.6), `roof at ${x}, ${at}`)
      assert.ok(onScreen(camera, x, 0, 1.2), `pavement at ${x}, ${at}`)
    }
    for (let x = Math.ceil(view.x - edge); x <= view.x + edge; x += 0.25)
      for (let z = 1.2; z <= 17.81; z += 0.1) {
        if (!walkable({ x, z })) continue
        const ground = floorHeight({ x, z })
        assert.ok(onScreen(camera, x, ground, z) && onScreen(camera, x, ground + 2.2, z), `(${x}, ${z}), ${at}`)
      }
    assert.ok(onScreen(camera, Math.max(-33, Math.min(33, owner)), 2.2, 2.5), `owner, ${at}`)
  }
})

test('the map views show every building on wide screens', () => {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  for (const [width, height] of sizes.filter(([w, h]) => w >= h)) {
    frameTown(camera, width, height, 30, true)
    for (const x of [-31, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30]) assert.ok(onScreen(camera, x, 5, -1.8), `${x} at ${width} × ${height}`)
  }
})
