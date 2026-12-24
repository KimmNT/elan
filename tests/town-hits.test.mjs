import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Raycaster, Vector3 } from 'three'
import { frameTown } from '../src/town/camera.ts'
import { placeAt } from '../src/town/hits.ts'
import { rows, places, stops } from '../src/town/layout.ts'

/** The ray from the walking camera, framed on `owner`, through the point `at` on the ground or a building. */
function rayTo(owner, at, width = 1280, height = 720) {
  const camera = new OrthographicCamera()
  frameTown(camera, width, height, owner.x, false, owner.z)
  const ndc = new Vector3(at.x, at.y ?? 0, at.z).project(camera)
  const ray = new Raycaster()
  ray.setFromCamera({ x: ndc.x, y: ndc.y }, camera)
  return ray.ray
}

test('a click on the lane behind the main street is a walk, not a visit to the faded row', () => {
  const owner = { x: 2, z: rows.back.z + 2.7 }
  for (const at of [{ x: 3, z: rows.back.z + 3.5 }, { x: -3, z: rows.back.z + 3 }, { x: 8, z: rows.back.z + 2 }]) {
    const hit = placeAt(rayTo(owner, at), owner)
    assert.equal(hit, null, `lane click at ${at.x}, ${at.z} picked ${hit}`)
  }
  assert.equal(placeAt(rayTo(owner, { x: 2.5, z: rows.back.z + 3.5 }, 390, 844), owner), null, 'phone tap on the lane')
})

test('a click on the path between the restaurant and the café is a walk', () => {
  const owner = { x: -17.5, z: 14 }
  for (const z of [11, 13]) assert.equal(placeAt(rayTo(owner, { x: -17.5, z }), owner), null, `path click at z ${z}`)
  // Further down the path, the ray passes just west of the café's wall.
  const lower = { x: -17.5, z: 11 }
  assert.equal(placeAt(rayTo(lower, { x: -17.5, z: 14 }), lower), null, 'path click at z 14 from z 11')
})

test('a click down the alley beside élan is a walk', () => {
  const owner = { x: -3.6, z: -8 }
  assert.equal(placeAt(rayTo(owner, { x: -3.6, z: -5.5 }), owner), null, 'alley click')
})

test('a tap on a faded building’s door or sign still opens it', () => {
  const lane = stops.gym
  // The heart on the shop next door's shutters, and élan's door, seen through the faded main street on a phone.
  assert.equal(placeAt(rayTo(lane, { x: places.shop.x, y: 1.56, z: -0.03 }, 390, 844), lane), 'shop', 'the heart on the shop next door')
  assert.equal(placeAt(rayTo(lane, { x: 0, y: 1.25, z: 0.48 }, 390, 844), lane), 'salon', 'élan’s door')
  assert.equal(placeAt(rayTo(lane, { x: places.fashion.x, y: 3.31, z: -0.06 }), lane), 'fashion', 'the Fashion sign')
})

test('buildings of the owner’s own row, and the row behind, still open on a click', () => {
  const salon = stops.salon
  assert.equal(placeAt(rayTo(salon, { x: places.fashion.x, y: 2, z: places.fashion.z }), salon), 'fashion')
  const lane = stops.gym
  assert.equal(placeAt(rayTo(lane, { x: places.gym.x, y: 2, z: places.gym.z }), lane), 'gym')
})

test('the map views keep every place clickable', () => {
  const camera = new OrthographicCamera()
  frameTown(camera, 1280, 720, 0, true)
  for (const [id, p] of Object.entries(places)) {
    if (id === 'park') continue
    const ndc = new Vector3(p.x, 2, p.z).project(camera)
    const ray = new Raycaster()
    ray.setFromCamera({ x: ndc.x, y: ndc.y }, camera)
    assert.equal(placeAt(ray.ray, null), id, `${id} in the 3D map`)
  }
})
