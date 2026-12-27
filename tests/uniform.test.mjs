import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  uniformColours, apronColours, defaultUniform, uniformColour, apronColour, repairUniform, apronReadable, colourDistance,
  lightness, isStaffColour, staffOutfit
} from '../src/content/uniform.ts'
import { guestClothes } from '../src/world/people.ts'
import { wardrobeItems } from '../src/content/wardrobe.ts'

test('each palette has stable, unique ids and distinct colours', () => {
  assert.ok(uniformColours.length >= 8 && uniformColours.length <= 12)
  assert.ok(apronColours.length >= 6)
  for (const palette of [uniformColours, apronColours]) {
    assert.equal(new Set(palette.map(c => c.id)).size, palette.length)
    assert.equal(new Set(palette.map(c => c.hex)).size, palette.length)
    for (const c of palette) assert.match(c.id, /^[a-z]+$/)
  }
})

test('the saved ids look up their colour and unknown ids find nothing', () => {
  for (const c of uniformColours) assert.equal(uniformColour(c.id), c)
  for (const c of apronColours) assert.equal(apronColour(c.id), c)
  assert.equal(uniformColour('nope'), undefined)
  assert.equal(apronColour(undefined), undefined)
  assert.equal(uniformColour('constructor'), undefined)
})

test('a staff colour is never close to what any guest, townsfolk or the owner wardrobe wears', () => {
  const reserved = new Set(guestClothes)
  for (const item of wardrobeItems) if (['top', 'bottoms'].includes(item.slot)) for (const hex of item.colors) reserved.add(hex)
  assert.ok(reserved.size > 40)
  for (const c of [...uniformColours, ...apronColours]) {
    for (const hex of reserved) {
      assert.ok(colourDistance(c.hex, hex) >= 12, `${c.id} ${c.hex.toString(16)} is too close to ${hex.toString(16)}`)
    }
    assert.equal(isStaffColour(c.hex), true)
  }
  for (const hex of reserved) assert.equal(isStaffColour(hex), false)
})

test('the uniforms stay apart from one another', () => {
  for (const a of uniformColours) for (const b of uniformColours) {
    // Live check: green and emerald at dE 20 read as the same bright green; royal and purple at 25 and sky and teal at 32 were fine.
    if (a !== b) assert.ok(colourDistance(a.hex, b.hex) >= 24, `${a.id} and ${b.id} look alike`)
  }
})

test('a uniform is neither so dark it vanishes into dusk shadows nor so pale it vanishes into the floor, and none is warm', () => {
  for (const u of uniformColours) {
    const l = lightness(u.hex)
    assert.ok(l >= 32 && l <= 80, `${u.id} lightness ${l.toFixed(0)}`)
    // Red, orange and brown uniforms merge with the parquet and the rug (hue 0 to 50 degrees).
    const [r, g, b] = [(u.hex >> 16) & 255, (u.hex >> 8) & 255, u.hex & 255]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    if (max - min > 40) {
      const hue = ((max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min)) * 60 + 360) % 360
      assert.ok(hue > 50 && hue < 340, `${u.id} hue ${hue.toFixed(0)} is a floor colour`)
    }
  }
})

test('an apron must differ from its uniform in colour and in greyscale, and never be dark on dark or pale on pale', () => {
  const u = uniformColours[0]
  assert.equal(apronReadable(u.id, undefined), false)
  assert.equal(apronReadable('nope', apronColours[0].id), false)
  for (const a of uniformColours) for (const b of apronColours) {
    const ok = apronReadable(a.id, b.id)
    const [la, lb] = [lightness(a.hex), lightness(b.hex)]
    const apart = colourDistance(a.hex, b.hex) >= 40 && Math.abs(la - lb) >= 28 && Math.max(la, lb) >= 45 && Math.min(la, lb) <= 70
    assert.equal(ok, apart, `${a.id}/${b.id}`)
  }
  assert.equal(apronReadable(u.id, apronColours.find(a => a.hex === u.hex)?.id), false)
})

test('lime is not an apron: it made loud complementary clashes on royal, purple, magenta and emerald', () => {
  assert.equal(apronColour('lime'), undefined)
  assert.equal(apronReadable('royal', 'lime'), false)
  assert.ok(apronColours.every(a => a.id !== 'lime' && a.hex !== 0x8cc63f))
})

test('every uniform has several readable aprons and the default pair is readable', () => {
  for (const a of uniformColours) {
    assert.ok(apronColours.filter(b => apronReadable(a.id, b.id)).length >= 3, a.id)
  }
  assert.equal(apronReadable(defaultUniform.uniform, defaultUniform.apron), true)
})

test('staffOutfit turns a saved pair into the world colours and never throws on a bad one', () => {
  assert.equal(staffOutfit(undefined), undefined)
  assert.equal(staffOutfit(null), undefined)
  const pair = repairUniform({ uniform: 'royal' })
  assert.deepEqual(staffOutfit(pair), { clothes: uniformColour(pair.uniform).hex, apron: apronColour(pair.apron).hex })
  // A damaged save still dresses the staff in a valid pair.
  const fixed = staffOutfit({ uniform: 'nope' })
  assert.ok(isStaffColour(fixed.clothes) && isStaffColour(fixed.apron))
})

test('repairUniform keeps a valid pair, repairs the rest and never throws', () => {
  const [u, a] = [uniformColours[2], apronColours.find(x => apronReadable(uniformColours[2].id, x.id))]
  assert.deepEqual(repairUniform({ uniform: u.id, apron: a.id }), { uniform: u.id, apron: a.id })
  for (const bad of [undefined, null, 7, 'x', [], {}, { uniform: 'nope', apron: 'nope' }, { uniform: u.id }, { apron: a.id }]) {
    const fixed = repairUniform(bad)
    assert.ok(uniformColour(fixed.uniform) && apronColour(fixed.apron), JSON.stringify(bad))
    assert.equal(apronReadable(fixed.uniform, fixed.apron), true, JSON.stringify(bad))
  }
  // A half pair keeps the half that is valid.
  assert.equal(repairUniform({ uniform: u.id }).uniform, u.id)
  assert.equal(repairUniform({ apron: a.id }).apron, a.id)
  // Two valid ids that clash are repaired to a readable pair, keeping the uniform.
  const clash = apronColours.find(x => !apronReadable(u.id, x.id))
  if (clash) {
    const fixed = repairUniform({ uniform: u.id, apron: clash.id })
    assert.equal(fixed.uniform, u.id)
    assert.equal(apronReadable(fixed.uniform, fixed.apron), true)
  }
})
