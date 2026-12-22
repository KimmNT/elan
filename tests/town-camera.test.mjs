import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector3 } from 'three'
import { frameTown } from '../src/town/camera.ts'
import { floorHeight, walkable } from '../src/town/paths.ts'

test('one stationary town view fits the rooftops, bridge and full walking area', () => {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  const point = new Vector3()
  for (const [width, height] of [[1280, 720], [1920, 929], [1024, 768], [390, 844], [844, 390]]) {
    frameTown(camera, width, height)
    function visible(x, y, z) {
      point.set(x, y, z).project(camera)
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1,
        `Outside ${width} × ${height} at (${x}, ${y}, ${z})`)
    }
    for (const x of [-8.9, -3, 0, 3, 8.9]) {
      visible(x, 6.7, -2.6)
      visible(x, 0, 1.2)
    }
    for (let x = -9; x <= 9; x += .25) for (let z = 1.2; z <= 17.81; z += .1) {
      if (!walkable({ x, z })) continue
      const ground = floorHeight({ x, z })
      visible(x, ground, z)
      visible(x, ground + 2.2, z)
    }
  }
})
