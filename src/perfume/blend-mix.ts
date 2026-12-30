import { ingredients, maxMixDrops, type Blend, type Ingredient, type MixBlend, type MixFormula, type Pour } from '../content/perfume.ts'
import { button, confirmDialog } from '../ui/controls/index.ts'
import { createMixer } from './blend-mixer.ts'
import { blendText as t } from './blend-i18n.ts'
import { packagingControls } from './blend-wrap.ts'
import { perfumeIllustration } from './blend-art.ts'
import { ingredientBottle, dropperIllustration } from './ingredients-art.ts'
import './blend.css'
import './blend-mix.css'

export type MixWorkshopOptions = {
  recipe: readonly Pour[]
  pours: readonly Pour[]
  held?: Pour
  stock(ingredient: Ingredient): number
  pick(ingredient: Ingredient): boolean
  dispense(): boolean
  discard(): boolean
  restart(): boolean
  finish(): boolean
  cancel(): void
}

let nextId = 0
const mounted = new WeakMap<HTMLElement, () => void>()
const line = (pour: Pour) => `${t(pour.ingredient)} · ${t(pour.drops === 1 ? 'oneDrop' : 'dropCount', { count: pour.drops })}`
const pigments: Record<Ingredient, readonly [number, number, number]> = {
  bergamot: [217, 174, 62], pear: [152, 172, 79], rose: [197, 105, 118],
  jasmine: [224, 199, 140], cedar: [159, 93, 52], vanilla: [223, 163, 83],
}

/** Every pickup is charged by the host; only successfully saved pours enter the bottle. */
export function startMix(host: HTMLElement, options: MixWorkshopOptions): () => void {
  mounted.get(host)?.()
  const panel = document.createElement('section')
  panel.className = 'perfume-blend perfume-mixer'
  panel.tabIndex = -1
  const id = `perfume-mix-${++nextId}`
  panel.setAttribute('aria-labelledby', id)
  const heading = document.createElement('h2')
  heading.id = id
  heading.textContent = t('mixing')
  const hint = document.createElement('p')
  hint.textContent = t('mixHint')
  const request = document.createElement('div')
  request.className = 'blend-request'
  const requestTitle = document.createElement('h3'); requestTitle.textContent = t('request')
  const requested = document.createElement('ol')
  for (const pour of options.recipe) { const li = document.createElement('li'); li.textContent = line(pour); requested.append(li) }
  request.append(requestTitle, requested)
  const shelf = document.createElement('div')
  shelf.className = 'mix-shelf'
  const bottle = button(t('pour'), () => {
    if (!live()) return
    if (!mixer.dispense()) { status.textContent = t('failedSave'); return }
    status.textContent = t('mixSaved')
    refresh()
  })
  bottle.classList.add('mix-main-bottle')
  const bottleMark = document.createElement('span'); bottleMark.className = 'mix-bottle-art'; bottleMark.setAttribute('aria-hidden', 'true')
  bottle.prepend(bottleMark)
  const held = document.createElement('p'); held.className = 'mix-held'; held.setAttribute('aria-live', 'polite')
  const cursor = document.createElement('span'); cursor.className = 'mix-dropper-cursor'; cursor.hidden = true; cursor.setAttribute('aria-hidden', 'true')
  cursor.innerHTML = dropperIllustration() + '<b></b>'
  const saved = document.createElement('div'); saved.className = 'mix-saved'
  const savedTitle = document.createElement('h3'); savedTitle.textContent = t('savedPours')
  const savedList = document.createElement('ol')
  const empty = document.createElement('p'); empty.textContent = t('noPours')
  saved.append(savedTitle, savedList, empty)
  const status = document.createElement('p'); status.className = 'blend-status'; status.setAttribute('role', 'status')
  const actions = document.createElement('div'); actions.className = 'blend-actions'
  const discard = button(t('discard'), () => { status.textContent = mixer.discard() ? t('discarded') : t('failedSave'); refresh() })
  const restart = button(t('restartMix'), () => confirmDialog({
    title: t('restartTitle'), message: t('restartMessage'), cancel: t('back'), confirm: t('restartMix'),
    accept() { if (!live()) return; status.textContent = mixer.restart() ? t('discarded') : t('failedSave'); refresh() },
  }))
  const cancel = button(t('cancel'), () => { if (live()) { cleanup(); options.cancel() } })
  const finish = button(t('carry'), () => {
    if (!live() || finishing) return
    if (mixer.count || !mixer.pours.length) { status.textContent = t('pourFirst'); return }
    finishing = true
    if (!options.finish()) { finishing = false; status.textContent = t('failedSave'); return }
    cleanup()
  })
  finish.classList.add('ec-primary')
  const mixer = createMixer({ recipe: options.recipe, pours: options.pours, held: options.held,
    pick: options.pick, dispense: options.dispense, discard: options.discard, restart: options.restart })
  const controls = ingredients.map(ingredient => {
    const control = button('', () => {
      if (!live()) return
      if (mixer.held && mixer.held !== ingredient) { status.textContent = t('wrongBottle'); return }
      if (!mixer.pick(ingredient)) { status.textContent = t(options.stock(ingredient) <= 0 ? 'noStock' : 'failedSave'); return }
      status.textContent = ''
      refresh()
    })
    control.classList.add('mix-ingredient')
    control.dataset.ingredient = ingredient
    const mark = document.createElement('span'); mark.className = 'mix-ingredient-art'; mark.setAttribute('aria-hidden', 'true')
    mark.innerHTML = ingredientBottle(ingredient, `${id}-${ingredient}`)
    const name = document.createElement('strong'); name.textContent = t(ingredient)
    const remaining = document.createElement('small')
    control.append(mark, name, remaining)
    shelf.append(control)
    return { ingredient, control, remaining }
  })
  actions.append(discard, restart, cancel, finish)
  panel.append(heading, hint, request, shelf, bottle, held, saved, status, actions, cursor)
  let closed = false, finishing = false
  let pointer: { x: number; y: number } | undefined
  function live() { return !closed && panel.isConnected && panel.parentNode === host }
  function cleanup() {
    if (closed) return
    closed = true
    panel.remove()
    if (mounted.get(host) === cleanup) mounted.delete(host)
  }
  function refresh() {
    const amount = mixer.count
    held.textContent = mixer.held ? t(amount === 1 ? 'heldOne' : 'held', { note: t(mixer.held), count: amount }) : t('emptyDropper')
    bottle.disabled = !amount
    discard.disabled = !amount
    restart.disabled = !amount && !mixer.pours.length
    finish.disabled = !mixer.pours.length || !!amount
    panel.classList.toggle('has-dropper', !!amount)
    cursor.querySelector('b')!.textContent = String(amount)
    cursor.hidden = !amount || !pointer
    if (pointer) { cursor.style.left = `${pointer.x}px`; cursor.style.top = `${pointer.y}px` }
    for (const { ingredient, control, remaining } of controls) {
      const count = options.stock(ingredient)
      remaining.textContent = t(count === 1 ? 'stockOne' : 'stock', { count })
      control.setAttribute('aria-label', t(count === 1 ? 'selectOneBottle' : 'selectBottle', { note: t(ingredient), count }))
      control.setAttribute('aria-pressed', String(mixer.held === ingredient))
      control.disabled = count <= 0 || amount + mixer.pours.reduce((sum, pour) => sum + pour.drops, 0) >= maxMixDrops
    }
    const pours = mixer.pours
    const totalDrops = pours.reduce((sum, pour) => sum + pour.drops, 0)
    const color = totalDrops ? `rgb(${[0, 1, 2].map(channel =>
      Math.round(pours.reduce((sum, pour) => sum + pigments[pour.ingredient][channel] * pour.drops, 0) / totalDrops)).join(',')})` : undefined
    const notes: Partial<Pick<Blend, 'top' | 'heart' | 'base'>> = {}
    const drops: Blend['drops'] = [0, 0, 0]
    for (const pour of pours) {
      if (pour.ingredient === 'bergamot' || pour.ingredient === 'pear') { notes.top = pour.ingredient; drops[0] = Math.min(4, drops[0] + pour.drops) }
      else if (pour.ingredient === 'rose' || pour.ingredient === 'jasmine') { notes.heart = pour.ingredient; drops[1] = Math.min(4, drops[1] + pour.drops) }
      else { notes.base = pour.ingredient; drops[2] = Math.min(4, drops[2] + pour.drops) }
    }
    bottleMark.innerHTML = perfumeIllustration(`${id}-main`, { stage: 'packaging', notes, drops, wrapped: false,
      mixColor: color, fillFraction: totalDrops / maxMixDrops })
    empty.hidden = pours.length > 0
    savedList.replaceChildren(...pours.map(pour => { const li = document.createElement('li'); li.textContent = line(pour); return li }))
  }
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !live()) return
    event.preventDefault(); event.stopPropagation(); cleanup(); options.cancel()
  })
  const trackPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    pointer = { x: event.clientX, y: event.clientY }
    if (mixer.count) { cursor.hidden = false; cursor.style.left = `${pointer.x}px`; cursor.style.top = `${pointer.y}px` }
  }
  panel.addEventListener('pointerdown', trackPointer)
  panel.addEventListener('pointermove', trackPointer)
  panel.addEventListener('pointerleave', () => { pointer = undefined; cursor.hidden = true })
  mounted.set(host, cleanup)
  host.append(panel)
  refresh()
  panel.focus({ preventScroll: true })
  return cleanup
}

export type MixWrapOptions = {
  formula: MixFormula
  requested?: Pick<MixBlend, 'bottle' | 'ribbon'>
  finish(blend: MixBlend): boolean
  cancel(): void
}

/** Ordered and legacy blends share the same bottle and ribbon controls. */
export function startMixWrap(host: HTMLElement, options: MixWrapOptions): () => void {
  mounted.get(host)?.()
  const panel = document.createElement('section'); panel.className = 'perfume-blend mix-wrap'; panel.tabIndex = -1
  const heading = document.createElement('h2'); heading.textContent = t('table'); heading.id = `perfume-wrap-title-${++nextId}`
  panel.setAttribute('aria-labelledby', heading.id)
  const request = document.createElement('div'); request.className = 'blend-request'
  const requestTitle = document.createElement('h3'); requestTitle.textContent = t('request'); request.append(requestTitle)
  const recipeList = document.createElement('ol')
  for (const pour of options.formula.recipe) { const item = document.createElement('li'); item.textContent = line(pour); recipeList.append(item) }
  request.append(recipeList)
  if (options.requested) {
    const requestText = document.createElement('p')
    requestText.textContent = `${t('bottle')} · ${t(options.requested.bottle)}  |  ${t('ribbon')} · ${t(options.requested.ribbon)}`
    request.append(requestText)
  }
  const preview = document.createElement('div'); preview.className = 'blend-illustration'; preview.setAttribute('aria-hidden', 'true')
  const fields = document.createElement('div'); fields.className = 'blend-tools'
  const status = document.createElement('p'); status.setAttribute('role', 'status')
  let bottle: MixBlend['bottle'] | undefined, ribbon: MixBlend['ribbon'] | undefined
  let wrapped = false, closed = false, finishing = false
  const live = () => !closed && panel.isConnected && panel.parentNode === host
  const wrap = button(t('wrapGift'), () => { if (!live() || !bottle || !ribbon) return; wrapped = true; status.textContent = t('wrapped'); update() })
  const finish = button(t('finish'), () => {
    if (!live() || finishing || !wrapped || !bottle || !ribbon) return
    finishing = true
    if (!options.finish({ recipe: options.formula.recipe.map(p => ({ ...p })), pours: options.formula.pours.map(p => ({ ...p })), bottle, ribbon })) { finishing = false; status.textContent = t('failedSave'); return }
    cleanup()
  })
  finish.classList.add('ec-primary')
  const cancel = button(t('cancel'), () => { if (live()) { cleanup(); options.cancel() } })
  const actions = document.createElement('div'); actions.className = 'blend-actions'; actions.append(cancel, wrap, finish)
  fields.append(...packagingControls({ chooseBottle: value => { if (!live()) return; bottle = value; wrapped = false; status.textContent = ''; update() }, chooseRibbon: value => { if (!live()) return; ribbon = value; wrapped = false; status.textContent = ''; update() } }))
  panel.append(heading, request, preview, fields, status, actions)
  const illustrationId = `perfume-wrap-${++nextId}`
  function update() {
    wrap.disabled = !bottle || !ribbon || wrapped
    finish.disabled = !wrapped
    preview.innerHTML = perfumeIllustration(illustrationId, { stage: 'packaging', notes: {}, drops: [0, 0, 0], bottle, ribbon, wrapped })
  }
  function cleanup() { if (closed) return; closed = true; panel.remove(); if (mounted.get(host) === cleanup) mounted.delete(host) }
  panel.addEventListener('keydown', event => { if (event.key === 'Escape' && live()) { event.preventDefault(); event.stopPropagation(); cleanup(); options.cancel() } })
  mounted.set(host, cleanup); host.append(panel); update(); panel.focus({ preventScroll: true })
  return cleanup
}
