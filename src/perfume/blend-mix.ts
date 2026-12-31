import { decorations, ingredients, maxMixDrops, papers, type Decoration, type Ingredient, type MixBlend, type MixFormula, type Packaging, type Paper, type Pour } from '../content/perfume.ts'
import { button, confirmDialog } from '../ui/controls/index.ts'
import { createMixer } from './blend-mixer.ts'
import { blendText as t } from './blend-i18n.ts'
import { tabletopBottle, tabletopDecoration, tabletopIllustration, tabletopIngredient, tabletopPaper } from './tabletop-art.ts'
import { dropperIllustration } from './ingredients-art.ts'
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

function mixtureAppearance(recipe: readonly Pour[], pours: readonly Pour[]) {
  const total = pours.reduce((sum, pour) => sum + pour.drops, 0)
  const mixColor = total ? `rgb(${[0, 1, 2].map(channel =>
    Math.round(pours.reduce((sum, pour) => sum + pigments[pour.ingredient][channel] * pour.drops, 0) / total)).join(',')})` : undefined
  return { mixColor, fillFraction: total / Math.max(8, recipe.reduce((sum, pour) => sum + pour.drops, 0)) }
}

/** Every pickup is charged by the host; only successfully saved pours enter the bottle. */
export function startMix(host: HTMLElement, options: MixWorkshopOptions): () => void {
  mounted.get(host)?.()
  const panel = document.createElement('section')
  panel.className = 'perfume-blend perfume-mixer'
  panel.tabIndex = -1
  const id = `perfume-mix-${++nextId}`
  panel.setAttribute('aria-labelledby', id)
  const backdrop = document.createElement('div'); backdrop.className = 'mix-backdrop'; backdrop.setAttribute('aria-hidden', 'true')
  backdrop.innerHTML = tabletopIllustration(`${id}-scene`)
  const heading = document.createElement('h2')
  heading.id = id
  heading.textContent = t('mixing')
  const hint = document.createElement('p')
  hint.textContent = t('mixHint')
  const request = document.createElement('div')
  request.className = 'blend-request glass'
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
    droplet.classList.remove('falling')
    void droplet.offsetWidth
    droplet.classList.add('falling')
  })
  bottle.classList.add('mix-main-bottle')
  const bottleMark = document.createElement('span'); bottleMark.className = 'mix-bottle-art'; bottleMark.setAttribute('aria-hidden', 'true')
  const droplet = document.createElement('span'); droplet.className = 'mix-falling-drop'; droplet.setAttribute('aria-hidden', 'true')
  bottle.prepend(bottleMark)
  bottle.append(droplet)
  const held = document.createElement('p'); held.className = 'mix-held'; held.setAttribute('aria-live', 'polite')
  const cursor = document.createElement('span'); cursor.className = 'mix-dropper-cursor'; cursor.hidden = true; cursor.setAttribute('aria-hidden', 'true')
  cursor.innerHTML = dropperIllustration() + '<b></b>'
  const saved = document.createElement('div'); saved.className = 'mix-saved glass'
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
    mark.innerHTML = tabletopIngredient(ingredient, `${id}-${ingredient}`)
    const name = document.createElement('strong'); name.textContent = t(ingredient)
    const remaining = document.createElement('small')
    control.append(mark, name, remaining)
    shelf.append(control)
    return { ingredient, control, remaining }
  })
  actions.append(discard, restart, cancel, finish)
  panel.append(backdrop, heading, hint, request, shelf, bottle, held, saved, status, actions, cursor)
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
    bottleMark.innerHTML = tabletopBottle(`${id}-main`, { ...mixtureAppearance(options.recipe, pours), open: true })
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
  requested?: Packaging
  finish(blend: MixBlend): boolean
  cancel(): void
}

/** The same workbench becomes a wrapping table with paper and decoration shelves. */
export function startMixWrap(host: HTMLElement, options: MixWrapOptions): () => void {
  mounted.get(host)?.()
  const panel = document.createElement('section'); panel.className = 'perfume-blend perfume-mixer mix-wrap'; panel.tabIndex = -1
  const id = `perfume-wrap-${++nextId}`
  const backdrop = document.createElement('div'); backdrop.className = 'mix-backdrop'; backdrop.setAttribute('aria-hidden', 'true')
  backdrop.innerHTML = tabletopIllustration(`${id}-scene`, 'wrap')
  const heading = document.createElement('h2'); heading.textContent = t('table'); heading.id = `perfume-wrap-title-${++nextId}`
  panel.setAttribute('aria-labelledby', heading.id)
  const request = document.createElement('div'); request.className = 'blend-request glass'
  const requestTitle = document.createElement('h3'); requestTitle.textContent = t('request'); request.append(requestTitle)
  const recipeList = document.createElement('ol')
  for (const pour of options.formula.recipe) { const item = document.createElement('li'); item.textContent = line(pour); recipeList.append(item) }
  request.append(recipeList)
  if (options.requested) {
    const requestText = document.createElement('p')
    requestText.textContent = `${t('paper')} · ${t(options.requested.paper)}  |  ${t('decoration')} · ${t(options.requested.decoration)}`
    request.append(requestText)
  }
  const saved = document.createElement('div'); saved.className = 'mix-saved glass'
  const savedTitle = document.createElement('h3'); savedTitle.textContent = t('savedPours')
  const savedList = document.createElement('ol')
  for (const pour of options.formula.pours) { const item = document.createElement('li'); item.textContent = line(pour); savedList.append(item) }
  saved.append(savedTitle, savedList)
  const hint = document.createElement('p'); hint.textContent = t('wrappingHint')
  const preview = document.createElement('div'); preview.className = 'mix-main-bottle'; preview.setAttribute('aria-hidden', 'true')
  const previewArt = document.createElement('span'); previewArt.className = 'mix-bottle-art'; preview.append(previewArt)
  const paperShelf = document.createElement('div'); paperShelf.className = 'wrap-shelf wrap-paper-shelf'
  paperShelf.setAttribute('role', 'group'); paperShelf.setAttribute('aria-label', t('paper'))
  const decorationShelf = document.createElement('div'); decorationShelf.className = 'wrap-shelf wrap-decoration-shelf'
  decorationShelf.setAttribute('role', 'group'); decorationShelf.setAttribute('aria-label', t('decoration'))
  const status = document.createElement('p'); status.className = 'blend-status'; status.setAttribute('role', 'status')
  let paper: Paper | undefined, decoration: Decoration | undefined
  let closed = false, finishing = false
  const live = () => !closed && panel.isConnected && panel.parentNode === host
  const finish = button(t('finishWrapping'), () => {
    if (!live() || finishing || !paper || !decoration) return
    finishing = true
    if (!options.finish({ recipe: options.formula.recipe.map(p => ({ ...p })), pours: options.formula.pours.map(p => ({ ...p })), paper, decoration })) { finishing = false; status.textContent = t('failedSave'); return }
    cleanup()
  })
  finish.classList.add('ec-primary')
  const cancel = button(t('cancel'), () => { if (live()) { cleanup(); options.cancel() } })
  const actions = document.createElement('div'); actions.className = 'blend-actions'; actions.append(cancel, finish)
  const paperButtons = papers.map(value => {
    const choice = button('', () => { if (!live()) return; paper = value; status.textContent = ''; update() })
    choice.classList.add('wrap-choice', 'wrap-paper-choice'); choice.dataset.paper = value
    const mark = document.createElement('span'); mark.className = 'wrap-choice-art'; mark.setAttribute('aria-hidden', 'true'); mark.innerHTML = tabletopPaper(value, `${id}-paper-${value}`)
    const label = document.createElement('span'); label.textContent = t(value)
    choice.append(mark, label); paperShelf.append(choice)
    return { value, choice }
  })
  const decorationButtons = decorations.map(value => {
    const choice = button('', () => { if (!live()) return; decoration = value; status.textContent = ''; update() })
    choice.classList.add('wrap-choice', 'wrap-decoration-choice'); choice.dataset.decoration = value
    const label = document.createElement('span'); label.textContent = t(value)
    const mark = document.createElement('span'); mark.className = 'wrap-choice-art'; mark.setAttribute('aria-hidden', 'true'); mark.innerHTML = tabletopDecoration(value, `${id}-decoration-${value}`)
    choice.append(mark, label); decorationShelf.append(choice)
    return { value, choice }
  })
  panel.append(backdrop, heading, hint, request, paperShelf, decorationShelf, preview, saved, status, actions)
  function update() {
    finish.disabled = !paper || !decoration
    for (const item of paperButtons) item.choice.setAttribute('aria-pressed', String(item.value === paper))
    for (const item of decorationButtons) item.choice.setAttribute('aria-pressed', String(item.value === decoration))
    previewArt.innerHTML = tabletopBottle(`${id}-bottle`, { ...mixtureAppearance(options.formula.recipe, options.formula.pours), paper, decoration })
  }
  function cleanup() { if (closed) return; closed = true; panel.remove(); if (mounted.get(host) === cleanup) mounted.delete(host) }
  panel.addEventListener('keydown', event => { if (event.key === 'Escape' && live()) { event.preventDefault(); event.stopPropagation(); cleanup(); options.cancel() } })
  mounted.set(host, cleanup); host.append(panel); update(); panel.focus({ preventScroll: true })
  return cleanup
}
