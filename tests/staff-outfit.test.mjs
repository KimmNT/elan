import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Person, guestClothes } from '../src/world/people.ts'
import { finish } from '../src/world/props.ts'
import { imageKey } from '../src/world/shop-image.ts'

const colours = person => {
  const seen = new Set()
  person.root.traverse(o => { if (o.isMesh) seen.add(o.material.color.getHex()) })
  return seen
}
const outfit = { clothes: 0x2f5fc4, apron: 0xfff1a8 }
// An apron or uniform colour no guest, apron trim or skin uses, so its presence proves the garment took it.
const hexes = [outfit.clothes, outfit.apron]
const shades = person => [...colours(person)]
const staff = (index, man, uniform) => new Person(new T.Group(), index, 'staff', undefined, uniform, man)

test('dress recolours the clothes and the apron of every staff look, both genders, with or without an old role apron', () => {
  for (let i = 0; i < 9; i++) for (const man of [false, true]) for (const uniform of [undefined, 0x896d9a]) {
    const person = staff(i, man, uniform)
    const before = colours(person)
    for (const hex of hexes) assert.ok(!before.has(hex), `look ${i} already has ${hex.toString(16)}`)
    person.dress(outfit)
    const after = colours(person)
    for (const hex of hexes) assert.ok(after.has(hex), `look ${i} man=${man} lacks ${hex.toString(16)}`)
    // Gone: the guest top and trousers the staff look started with, and the old apron.
    const clothesGone = guestClothes.filter(h => before.has(h) && !after.has(h))
    assert.ok(clothesGone.length >= 2, `look ${i} kept its guest clothes`)
    if (uniform) assert.ok(!after.has(uniform), `look ${i} kept its role apron`)
  }
})

test('dress again recolours in place and dress(undefined) puts the old look back', () => {
  const person = staff(3, false, 0xc4a36e)
  const original = shades(person).sort()
  person.dress(outfit)
  const second = { clothes: 0xd02a2a, apron: 0x17171c }
  person.dress(second)
  const now = colours(person)
  assert.ok(now.has(second.clothes) && now.has(second.apron))
  assert.ok(!now.has(outfit.clothes) && !now.has(outfit.apron), 'the first pair is left behind')
  person.dress(undefined)
  assert.deepEqual(shades(person).sort(), original)
})

test('dressing staff never changes the colour of a shared material, so guests keep their clothes', () => {
  const guest = new Person(new T.Group(), 4, 'guest')
  const guestBefore = [...colours(guest)].sort()
  const cachedBefore = guestClothes.map(h => finish(h).color.getHex())
  const person = staff(4, false)
  person.dress(outfit)
  person.dress({ clothes: 0x6a3fb5, apron: 0xd9c7f5 })
  assert.deepEqual(guestClothes.map(h => finish(h).color.getHex()), cachedBefore)
  assert.deepEqual([...colours(guest)].sort(), guestBefore)
  const late = new Person(new T.Group(), 4, 'guest')
  assert.deepEqual([...colours(late)].sort(), guestBefore)
})

test('dressing keeps the pose, position and visibility of the model', () => {
  const person = staff(1, true)
  person.root.position.set(2, 0, 3)
  person.root.rotation.y = 1.2
  person.root.visible = false
  person.pose(0.2, false, true)
  person.dress(outfit)
  assert.equal(person.root.position.x, 2)
  assert.equal(person.root.position.z, 3)
  assert.equal(person.root.rotation.y, 1.2)
  assert.equal(person.root.visible, false)
})

test('the staff preview is cached per pair, every other picture keeps its plain id', () => {
  assert.equal(imageKey('Lily'), 'Lily')
  assert.equal(imageKey('desk'), 'desk')
  assert.equal(imageKey('tech'), 'tech')
  assert.equal(imageKey('Lily', outfit), 'Lily', 'a guest portrait ignores the outfit')
  const a = imageKey('tech', outfit), b = imageKey('tech', { clothes: outfit.apron, apron: outfit.clothes })
  assert.notEqual(a, 'tech')
  assert.notEqual(a, b)
  assert.equal(imageKey('tech', { ...outfit }), a)
})

// The owner is built with canvas textures (needs a browser), and has no staff parts, so dress returns at once there.
test('dress does nothing on a guest', () => {
  for (const man of [false, true]) {
    const guest = new Person(new T.Group(), 2, 'guest', undefined, undefined, man)
    const before = [...colours(guest)].sort()
    guest.dress(outfit)
    assert.deepEqual([...colours(guest)].sort(), before)
  }
})
