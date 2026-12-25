import { apronColour, apronColours, apronReadable, lightness, uniformColour, uniformColours, type StaffColour, type UniformPair } from '../content/uniform.ts'
import { t } from '../i18n/index.ts'

// The staff colour picker for a store's manage screen: pure markup and key rules, no game and no wiring. The caller
// keeps a draft pair apart from the saved one, shows `preview` (a staff picture for the draft), and writes only on
// Save; "In use" appears when the draft equals the pair the game really holds, so it never shows before a write.

export type PickerGroup = 'uniform' | 'apron'
export interface PickerView {
  draft: UniformPair
  /** What the game holds for this store right now (written, not just chosen). */
  current: UniformPair
  /** Ready-made HTML of the staff figure wearing the draft pair. */
  preview: string
}
export interface PickerFocus { group: PickerGroup, id: string }

const same = (a: UniformPair, b: UniformPair) => a.uniform === b.uniform && a.apron === b.apron
const check = '<svg viewBox="0 0 16 16" width="18" height="18" focusable="false"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'

/** An apron can be worn only when it reads against the uniform, so choosing one that does not changes nothing. */
export function chooseUniform(draft: UniformPair, group: string, id: string): UniformPair {
  if (group === 'uniform' && uniformColour(id)) {
    const apron = apronReadable(id, draft.apron) ? draft.apron : apronColours.find(a => apronReadable(id, a.id))?.id
    return apron ? { uniform: id, apron } : draft
  }
  if (group === 'apron' && apronColour(id) && apronReadable(draft.uniform, id)) return { uniform: draft.uniform, apron: id }
  return draft
}

/** Arrow keys move within a group (wrapping, skipping unavailable swatches); Home and End jump to the ends. */
export function nextSwatch(ids: readonly string[], unavailable: readonly string[], current: string, key: string): string | undefined {
  const free = (id: string) => !unavailable.includes(id)
  const at = ids.indexOf(current)
  if (key === 'Home') return ids.find(free)
  if (key === 'End') return [...ids].reverse().find(free)
  const step = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 0
  if (!step) return undefined
  for (let n = 1; n <= ids.length; n++) {
    const id = ids[((at < 0 ? (step > 0 ? -1 : 0) : at) + step * n + ids.length * n) % ids.length]
    if (id !== current && free(id)) return id
  }
  return undefined
}

function swatch(group: PickerGroup, colour: StaffColour, selected: boolean, available: boolean) {
  const hex = '#' + colour.hex.toString(16).padStart(6, '0')
  const name = t(colour.name)
  return '<button type="button" class="swatch" role="radio" data-group="' + group + '" data-id="' + colour.id + '" aria-checked="' + selected +
    '"' + (available ? '' : ' aria-disabled="true"') + ' tabindex="' + (selected ? 0 : -1) + '" aria-label="' + name + '" title="' + name +
    '" style="--tone:' + hex + '">' +
    (selected ? '<span class="check" data-tone="' + (lightness(colour.hex) > 60 ? 'dark' : 'light') + '" aria-hidden="true">' + check + '</span>' : '') +
    '</button>'
}

function swatches(group: PickerGroup, label: string, palette: StaffColour[], draft: UniformPair) {
  const chosen = group === 'uniform' ? draft.uniform : draft.apron
  return '<div class="swatches" role="radiogroup" data-group="' + group + '" aria-label="' + t(label) + '">' +
    palette.map(c => swatch(group, c, c.id === chosen, group === 'uniform' || apronReadable(draft.uniform, c.id))).join('') + '</div>'
}

export function uniformPickerView({ draft, current, preview }: PickerView) {
  const names = t('{uniform} uniform, {apron} apron', { uniform: t(uniformColour(draft.uniform)?.name ?? ''), apron: t(apronColour(draft.apron)?.name ?? '') })
  const action = same(draft, current) ? '<span class="equipped">' + t('In use') + '</span>' :
    '<button type="button" class="primary" data-save>' + t('Save colours') + '</button>'
  return '<section class="uniform-picker" aria-label="' + t('Staff uniform') + '">' +
    '<div class="uniform-preview">' + preview + '</div>' +
    '<div class="uniform-colours">' + swatches('uniform', 'Uniform colour', uniformColours, draft) + swatches('apron', 'Apron colour', apronColours, draft) +
    '<p class="uniform-names" role="status">' + names + '</p>' + action + '</div></section>'
}

export interface PickerHandlers {
  /** The draft changed; `focus` is the swatch to refocus after the caller redraws. */
  draft(pair: UniformPair, focus: PickerFocus): void
  save(pair: UniformPair): void
}

/** Wire a rendered picker. Pass `focus` after a redraw to put focus back on the swatch the player was using. */
export function bindUniformPicker(root: HTMLElement, draft: UniformPair, handlers: PickerHandlers, focus?: PickerFocus) {
  const find = (group: string, id: string) => root.querySelector<HTMLElement>(`[role="radio"][data-group="${group}"][data-id="${id}"]`)
  const pick = (group: PickerGroup, id: string) => {
    const next = chooseUniform(draft, group, id)
    if (next === draft) return
    handlers.draft(next, { group, id })
  }
  for (const button of root.querySelectorAll<HTMLElement>('[role="radio"]')) {
    const group = button.dataset.group as PickerGroup, id = button.dataset.id!
    button.addEventListener('click', () => { if (button.getAttribute('aria-disabled') !== 'true') pick(group, id) })
    button.addEventListener('keydown', event => {
      const siblings = [...root.querySelectorAll<HTMLElement>(`[role="radio"][data-group="${group}"]`)]
      const ids = siblings.map(s => s.dataset.id!)
      const off = siblings.filter(s => s.getAttribute('aria-disabled') === 'true').map(s => s.dataset.id!)
      const next = nextSwatch(ids, off, id, event.key)
      if (next === undefined) return
      event.preventDefault()
      pick(group, next)
    })
  }
  root.querySelector('[data-save]')?.addEventListener('click', () => handlers.save(draft))
  if (focus) find(focus.group, focus.id)?.focus()
}
