import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { makeStreet } from '../src/town/street.ts'
import { looks, townLook } from '../src/town/events/calendar.ts'
import { season } from '../src/content/salon.ts'

test('Birthday is only January 21, 2027 UTC', () => {
  const start = Date.UTC(2027, 0, 21)
  assert.equal(townLook(start - 1), 'Rainy season')
  assert.equal(townLook(start), 'Birthday')
  assert.equal(townLook(start + 86400000 - 1), 'Birthday')
  assert.equal(townLook(start + 86400000), 'Rainy season')
  assert.equal(townLook(Date.UTC(2028, 0, 21)), 'Rainy season')
})

test('Tết begins February 1, 2027 and hands off to Valentine’s Day at midnight UTC', () => {
  const start = Date.UTC(2027, 1, 1), valentine = Date.UTC(2027, 1, 14)
  assert.equal(townLook(start - 1), 'Rainy season')
  assert.equal(townLook(start), 'Tết 2027')
  assert.equal(townLook(valentine - 1), 'Tết 2027')
  assert.equal(townLook(valentine), 'Valentine’s Day')
  assert.equal(townLook(valentine + 86400000), 'Rainy season')
  assert.equal(townLook(Date.UTC(2028, 1, 1)), 'Rainy season')
  assert.equal(townLook(Date.UTC(2028, 1, 14)), 'Valentine’s Day')
})

test('outdoor events leave the salon calendar intact and other dates follow it', () => {
  for (const date of [Date.UTC(2027, 0, 21), Date.UTC(2027, 1, 1), Date.UTC(2027, 1, 14)]) {
    assert.notEqual(townLook(date), season(date))
    assert.equal(season(date), 'Rainy season')
  }
  for (const [month, expected] of [[9,'Halloween'], [10,'Rainy season'], [11,'Christmas']]) {
    assert.equal(townLook(Date.UTC(2026, month, 15)), expected)
  }
})

test('all six looks replace the previous trim and inherit the fade of a row covering the owner', () => {
  // Street signs and the static lamp halo are the only canvas textures in this scene.
  const ctx = { fillRect() {}, strokeRect() {}, fillText() {}, createRadialGradient: () => ({ addColorStop() {} }) }
  const scene = new Scene()
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  let street
  try {
    street = makeStreet(scene)
  } finally {
    delete globalThis.document
  }
  const rows = Object.values(street.rows)
  const original = rows.map(row => new Set(row.group.children))
  const count = scene.children.length
  for (const material of street.rows.middle.materials) {
    material.transparent = true
    material.opacity = .25
  }
  let previous = []
  for (const look of [...looks, looks[0]]) {
    street.decorate(look)
    assert.equal(scene.children.length, count + 1, 'one park display')
    for (const group of previous) assert.equal(group.parent, null)
    previous = rows.map(({group, materials}, i) => {
      const added = group.children.filter(obj => !original[i].has(obj))
      assert.equal(added.length, 1, 'one set of decorations per row')
      assert.ok(added[0].children.length > 0)
      for (const mesh of added[0].children) {
        assert.ok(materials.includes(mesh.material))
        assert.equal(mesh.material.opacity, group === street.rows.middle.group ? .25 : 1)
        const bounds = mesh.isInstancedMesh ? mesh : mesh.geometry
        bounds.computeBoundingSphere()
        assert.ok(Number.isFinite(bounds.boundingSphere.radius))
      }
      return added[0]
    })
  }
})
