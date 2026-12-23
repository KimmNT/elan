import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Person } from '../src/world/people.ts'

const knot = 0xfce3b7 // the centre of every hair bow
const colours = person => {
  const seen = new Set()
  person.root.traverse(o => { if (o.isMesh) seen.add(o.material.color.getHex()) })
  return seen
}
const height = person => new T.Box3().setFromObject(person.root).max.y

test('a man has no skirt, hair bow or ribbon, and poses walking, seated and idle', () => {
  for (let i = 0; i < 9; i++) for (const role of ['guest', 'staff']) {
    const man = new Person(new T.Group(), i, role, undefined, role === 'staff' ? 0x718da0 : undefined, true)
    // Compare booleans: a failing assert on a Three.js object prints its whole scene graph and runs out of memory.
    assert.ok(man.hem === undefined, `look ${i} ${role} wears a skirt`)
    assert.ok(!colours(man).has(knot), `look ${i} ${role} wears a bow`)
    for (const [walking, seated] of [[true, false], [false, true], [false, false]]) man.pose(0.1, walking, seated)
    assert.ok(height(man) > 1.4 && height(man) < 1.8, `look ${i} height ${height(man)}`)
  }
})

test('women keep their looks: skirts on looks 0, 2 and 7, hair bows on looks 0, 1, 4 and 7', () => {
  for (let i = 0; i < 9; i++) {
    const woman = new Person(new T.Group(), i, 'guest')
    assert.equal(woman.hem !== undefined, [0, 2, 7].includes(i), `look ${i}`)
    assert.equal(colours(woman).has(knot), [0, 1, 4, 7].includes(i), `look ${i} bow`)
  }
})
