import { test } from 'node:test'
import assert from 'node:assert/strict'
import { uniformColours, apronColours, defaultUniform, apronReadable } from '../src/content/uniform.ts'
import { chooseUniform, nextSwatch, uniformPickerView } from '../src/ui/uniform-picker.ts'

const view = (draft = defaultUniform, current = defaultUniform) => uniformPickerView({ draft, current, preview: '<img alt="" src="x">' })
const count = (html, text) => html.split(text).length - 1
const groupOf = (html, name) => html.slice(html.indexOf(`data-group="${name}"`), html.indexOf(`data-group="${name}"`) + 20000)

test('each colour group is a labelled radio group with one checked swatch and a name for every swatch', () => {
  const html = view()
  assert.equal(count(html, 'role="radiogroup"'), 2)
  assert.equal(count(html, 'role="radio"'), uniformColours.length + apronColours.length)
  assert.equal(count(html, 'aria-checked="true"'), 2)
  for (const c of [...uniformColours, ...apronColours]) assert.ok(html.includes(`aria-label="${c.name}`), c.name)
  assert.ok(html.includes('aria-label="Uniform colour"') && html.includes('aria-label="Apron colour"'))
})

test('the selected swatch shows a check mark, not only a colour, and only the selected one is in the tab order', () => {
  const html = view()
  assert.equal(count(html, 'class="check"'), 2)
  assert.equal(count(html, 'tabindex="0"'), 2)
  assert.equal(count(html, 'tabindex="-1"'), uniformColours.length + apronColours.length - 2)
  const other = { uniform: 'royal', apron: chooseUniform({ uniform: 'royal', apron: 'butter' }, 'uniform', 'royal').apron }
  const moved = view(other)
  assert.equal(count(moved, 'aria-checked="true"'), 2)
  assert.ok(moved.includes('data-id="royal" aria-checked="true"') || /data-id="royal"[^>]*aria-checked="true"/.test(moved))
})

test('an apron that would not read against the chosen uniform is marked unavailable, never silently hidden', () => {
  const html = view()
  const aprons = groupOf(html, 'apron')
  for (const a of apronColours) {
    const tag = aprons.match(new RegExp(`<button[^>]*data-id="${a.id}"[^>]*>`))[0]
    assert.equal(tag.includes('aria-disabled="true"'), !apronReadable(defaultUniform.uniform, a.id), a.id)
  }
  assert.ok(apronColours.some(a => !apronReadable(defaultUniform.uniform, a.id)), 'the fixture has an unavailable apron')
})

test('"In use" shows only when the draft equals the pair the game really holds', () => {
  assert.ok(view(defaultUniform, defaultUniform).includes('In use'))
  const draft = chooseUniform(defaultUniform, 'uniform', 'purple')
  assert.equal(draft.uniform, 'purple')
  const html = view(draft, defaultUniform)
  assert.ok(!html.includes('In use'))
  assert.ok(html.includes('data-save'))
  assert.ok(!view(defaultUniform, defaultUniform).includes('data-save'), 'nothing to save when the draft is in use')
})

test('the preview is shown with the picker, apart from the saved pair', () => {
  assert.ok(view().includes('<img alt="" src="x">'))
})

test('picking a uniform keeps the apron when it still reads and swaps it when it would not', () => {
  for (const u of uniformColours) for (const a of apronColours) {
    if (!apronReadable(defaultUniform.uniform, a.id)) continue
    const next = chooseUniform({ uniform: defaultUniform.uniform, apron: a.id }, 'uniform', u.id)
    assert.equal(next.uniform, u.id)
    assert.equal(apronReadable(next.uniform, next.apron), true)
    if (apronReadable(u.id, a.id)) assert.equal(next.apron, a.id)
  }
})

test('picking an apron that does not read, or an unknown id, changes nothing', () => {
  const clash = apronColours.find(a => !apronReadable(defaultUniform.uniform, a.id))
  assert.deepEqual(chooseUniform(defaultUniform, 'apron', clash.id), defaultUniform)
  assert.deepEqual(chooseUniform(defaultUniform, 'apron', 'nope'), defaultUniform)
  assert.deepEqual(chooseUniform(defaultUniform, 'uniform', 'nope'), defaultUniform)
  assert.deepEqual(chooseUniform(defaultUniform, 'bogus', 'red'), defaultUniform)
  const ok = apronColours.find(a => a.id !== defaultUniform.apron && apronReadable(defaultUniform.uniform, a.id))
  assert.equal(chooseUniform(defaultUniform, 'apron', ok.id).apron, ok.id)
})

test('arrow keys move within a group, wrap, skip unavailable swatches, and Home and End jump', () => {
  const ids = ['a', 'b', 'c', 'd']
  assert.equal(nextSwatch(ids, [], 'a', 'ArrowRight'), 'b')
  assert.equal(nextSwatch(ids, [], 'a', 'ArrowDown'), 'b')
  assert.equal(nextSwatch(ids, [], 'd', 'ArrowRight'), 'a')
  assert.equal(nextSwatch(ids, [], 'a', 'ArrowLeft'), 'd')
  assert.equal(nextSwatch(ids, [], 'a', 'ArrowUp'), 'd')
  assert.equal(nextSwatch(ids, ['b'], 'a', 'ArrowRight'), 'c')
  assert.equal(nextSwatch(ids, ['d'], 'a', 'ArrowLeft'), 'c')
  assert.equal(nextSwatch(ids, ['a'], 'c', 'Home'), 'b')
  assert.equal(nextSwatch(ids, ['d'], 'a', 'End'), 'c')
  assert.equal(nextSwatch(ids, [], 'a', 'Enter'), undefined)
  assert.equal(nextSwatch(ids, ['b', 'c', 'd'], 'a', 'ArrowRight'), undefined, 'nowhere to go')
  assert.equal(nextSwatch(ids, [], 'zz', 'ArrowRight'), 'a', 'an unknown current starts at the edge')
})
