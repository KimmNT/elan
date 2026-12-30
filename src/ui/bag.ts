import type { SalonGame } from '../game/api.ts'
import { bagColumns, bagSize, foodById, isLow, type Food } from '../content/food.ts'
import { t } from '../i18n/index.ts'
import { createElement, Backpack, Dumbbell, GlassWater, TriangleAlert, Utensils, Zap } from 'lucide'
import { statRings, type Stat } from './stats.ts'
import { isTired } from '../content/body.ts'
import './bag.css'

/**
 * Phase 4: the owner's stats bar (a ring for every stat: hunger, thirst, Stamina, Strength), the bag button and the
 * 4 × 3 bag, shared by the salon and the town. The bag does not pause the shift, so it is not one of the salon's
 * dialogs. While it is open it owns the keyboard (a capture listener on window stops every other key handler), and the
 * page releases held keys and queued walks through `release`, so the owner stands still until it closes.
 */
export type BagHost = {
  /** Where the stats bar goes. */
  bar: HTMLElement
  /** The salon in play now. Read on every use, never kept: a refresh or a lost salon replaces or removes it. */
  game: () => SalonGame | null
  /** Whether the bag may open now (not while painting, in a dialog, a talk box, a menu or an evening fade). */
  allowed: () => boolean
  /** Stop the owner: clear held keys and any queued walk. */
  release: () => void
}

/** A food's picture in its two colours, shared with the town menus. */
export const foodIcon = (food: Food) => {
  const [dish, inside] = food.colors
  // A can, cup or bowl in the house style.
  const shape = food.id === 'energy'
    ? `<rect x="9" y="4" width="14" height="24" rx="3" fill="${dish}" stroke="#214b49" stroke-width="1.2"/>` +
      '<ellipse cx="16" cy="5.5" rx="6.5" ry="2" fill="#e4e5d9" stroke="#214b49" stroke-width=".8"/>' +
      '<path d="M14.3 5.2h3.8M12 8.7h8M12 25h8" fill="none" stroke="#d5f0e7" stroke-width="1.1" stroke-linecap="round"/>' +
      `<path d="m17.7 10.2-6 8h4.1l-1.4 5.4 6-8h-4.1z" fill="${inside}" stroke="#987331" stroke-width=".55" stroke-linejoin="round"/>`
    : food.verb === 'Drink'
    ? `<path d="M9 8h14l-2 17a3 3 0 0 1-3 2.6h-4A3 3 0 0 1 11 25z" fill="${dish}" stroke="#4a3b30" stroke-width="1.3"/>` +
      `<path d="M10.2 13h11.6l-1.4 11.6a2 2 0 0 1-2 1.6h-4.8a2 2 0 0 1-2-1.6z" fill="${inside}"/>`
    : `<ellipse cx="16" cy="15" rx="11" ry="3.6" fill="${inside}" stroke="#4a3b30" stroke-width="1.3"/>` +
      `<path d="M5 15.5a11 9 0 0 0 22 0" fill="${dish}" stroke="#4a3b30" stroke-width="1.3"/>`
  return `<svg viewBox="0 0 32 32" aria-hidden="true">${shape}</svg>`
}

/** The same localized restoration text for the bag and the café or restaurant menu. */
export function foodEffects(food: Food) {
  return [
    food.hunger > 0 && t('Hunger +{n}', { n: food.hunger }),
    food.thirst > 0 && t('Thirst +{n}', { n: food.thirst }),
    !!food.stamina && t('Stamina +{n}', { n: food.stamina }),
  ].filter(Boolean).join(' · ')
}

/** Every stat is a ring (statRings decides what each shows); an icon in the middle, plus Strength's level as a corner badge. */
const stats: Stat[] = ['hunger', 'thirst', 'stamina', 'strength']
const icons = { hunger: Utensils, thirst: GlassWater, stamina: Zap, strength: Dumbbell }

function needMeter(stat: Stat) {
  return `<span class="need" data-need="${stat}" role="meter" aria-valuemin="0" aria-valuemax="100">
    <svg class="need-ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="16" />
      <circle class="need-fill" cx="18" cy="18" r="16" pathLength="100" stroke-dasharray="100" />
    </svg>
    <span class="need-icon" aria-hidden="true"></span>
    <span class="need-level" aria-hidden="true" hidden></span>
    <span class="need-low" aria-hidden="true" hidden></span>
  </span>`
}

export function createBag(host: BagHost) {
  const bar = document.createElement('div')
  bar.className = 'needs'
  bar.innerHTML = `
    <div class="meters">${stats.map(needMeter).join('')}</div>
    <button type="button" class="bag-button" aria-haspopup="dialog" aria-expanded="false"><span class="bag-icon" aria-hidden="true"></span><span class="bag-n"></span></button>`
  host.bar.append(bar)
  const button = bar.querySelector<HTMLButtonElement>('.bag-button')!
  // Icons, not words, on the bar (the words stay in the labels for screen readers and tooltips).
  for (const stat of stats) bar.querySelector(`[data-need="${stat}"] .need-icon`)!.append(createElement(icons[stat]))
  for (const low of bar.querySelectorAll('.need-low')) low.append(createElement(TriangleAlert))
  button.querySelector('.bag-icon')!.append(createElement(Backpack))
  // A mouse reads a ring's exact value in its tooltip; a finger taps the ring to see the same words for a moment.
  const tip = document.createElement('span')
  tip.className = 'need-tip'
  tip.setAttribute('role', 'status')
  tip.hidden = true
  bar.append(tip)
  let tipTimer = 0
  bar.querySelector('.meters')!.addEventListener('pointerup', e => {
    const event = e as PointerEvent
    const meter = (event.target as Element).closest<HTMLElement>('.need')
    if (event.pointerType === 'mouse' || !meter) return
    tip.textContent = meter.title
    tip.hidden = false
    clearTimeout(tipTimer)
    tipTimer = window.setTimeout(() => { tip.hidden = true }, 2500)
  })

  const panel = document.createElement('div')
  panel.className = 'bag-layer'
  panel.hidden = true
  panel.innerHTML = `
    <div class="bag-backdrop"></div>
    <div class="bag" role="dialog" aria-modal="true" aria-labelledby="bag-title">
      <div class="bag-head"><h2 id="bag-title"></h2><span class="bag-count"></span><button type="button" class="bag-close"></button></div>
      <div class="bag-grid" role="grid"></div>
      <div class="bag-detail" aria-live="polite"></div>
    </div>`
  document.body.append(panel)
  const toast = document.createElement('div')
  toast.className = 'needs-toast'
  toast.setAttribute('role', 'status')
  toast.hidden = true
  document.body.append(toast)

  const grid = panel.querySelector<HTMLElement>('.bag-grid')!
  const detail = panel.querySelector<HTMLElement>('.bag-detail')!
  let open = false, selected = 0, shown = '', drawn = '', toastTimer = 0
  let layerRoot: HTMLElement = document.body
  // The page's other top-level parts, made inert while the bag is open so nothing behind it can take focus or a key.
  let quieted: HTMLElement[] = []
  let wasLow: { hunger: boolean; thirst: boolean; stamina: boolean } | null = null

  function say(text: string) {
    toast.textContent = text
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (toast.hidden = true), 2600)
  }

  function drawBar() {
    const game = host.game()
    bar.hidden = !game
    if (!game) return
    const s = game.state
    const rings = statRings(s)
    // The low flags are in the key: 25 → 24.99 slows the walk while the rounded number stays 25.
    const key = rings.map(r => [r.fill, r.now, r.max, r.low, r.centre].join(':')).join() + '|' + s.bag.join()
    if (key === shown) return
    shown = key
    for (const ring of rings) {
      const meter = bar.querySelector<HTMLElement>(`[data-need="${ring.stat}"]`)!
      meter.classList.toggle('low', ring.low)
      meter.querySelector<SVGCircleElement>('.need-fill')!.style.strokeDashoffset = String(100 - ring.fill)
      meter.querySelector<HTMLElement>('.need-low')!.hidden = !ring.low
      // Strength keeps its dumbbell and shows its level as a small badge in the corner.
      const level = meter.querySelector<HTMLElement>('.need-level')!
      level.hidden = ring.centre === null
      level.textContent = ring.centre ?? ''
      const label = t(ring.label, ring.values) + (ring.low ? ' · ' + t('Low') : '')
      meter.setAttribute('aria-label', label)
      meter.setAttribute('aria-valuemax', String(ring.max))
      meter.setAttribute('aria-valuenow', String(ring.now))
      meter.title = label
    }
    const bagLabel = t('Bag {n}/12', { n: String(s.bag.length) })
    button.querySelector('.bag-n')!.textContent = `${s.bag.length}/${bagSize}`
    button.setAttribute('aria-label', bagLabel)
    button.title = bagLabel
    // Warn once each time a need drops below the line, not when a page opens with it already low.
    const now = { hunger: isLow(s.hunger), thirst: isLow(s.thirst), stamina: isTired(s.stamina) }
    if (wasLow) {
      // Several can cross at once (Skip wait): say each.
      const notes = [
        now.hunger && !wasLow.hunger && t('You’re getting hungry'),
        now.thirst && !wasLow.thirst && t('You’re getting thirsty'),
        now.stamina && !wasLow.stamina && t('You’re getting tired'),
      ].filter(Boolean)
      if (notes.length) say(notes.join(' · '))
    }
    wasLow = now
    // The meters change every few seconds; the slots and their buttons are rebuilt only when the bag itself changes,
    // so a focused Eat or Drop button stays where it is.
    if (open && s.bag.join() !== drawn) {
      const inside = panel.contains(document.activeElement)
      drawBag()
      if (inside) focusSlot()
    }
  }

  function drawBag() {
    const game = host.game()
    if (!game) return close()
    const bag = game.state.bag
    drawn = bag.join()
    panel.querySelector('#bag-title')!.textContent = t('Bag')
    panel.querySelector('.bag-count')!.textContent = `${bag.length}/${bagSize}`
    panel.querySelector('.bag-close')!.textContent = t('Close')
    selected = Math.min(selected, bagSize - 1)
    grid.replaceChildren(...Array.from({ length: bagSize }, (_, slot) => {
      const food = foodById(bag[slot])
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.className = 'slot'
      cell.tabIndex = slot === selected ? 0 : -1
      cell.setAttribute('role', 'gridcell')
      cell.setAttribute('aria-selected', String(slot === selected))
      cell.innerHTML = food ? foodIcon(food) + `<span>${t(food.name)}</span>` : ''
      cell.setAttribute('aria-label', food ? t(food.name) : t('Empty slot'))
      cell.onclick = () => choose(slot)
      return cell
    }))
    const food = foodById(bag[selected])
    if (!food) {
      detail.replaceChildren(Object.assign(document.createElement('p'), { textContent: bag.length ? t('Choose an item') : t('Your bag is empty. Buy food at the restaurant and drinks at the café.') }))
      return
    }
    const name = Object.assign(document.createElement('strong'), { textContent: t(food.name) })
    const gain = Object.assign(document.createElement('span'), { textContent: foodEffects(food) })
    const use = Object.assign(document.createElement('button'), { type: 'button', className: 'primary', textContent: t(food.verb) })
    const drop = Object.assign(document.createElement('button'), { type: 'button', textContent: t('Drop') })
    use.onclick = () => act(() => host.game()?.useItem(selected))
    drop.onclick = () => act(() => host.game()?.dropItem(selected))
    const actions = Object.assign(document.createElement('div'), { className: 'bag-actions' })
    actions.append(use, drop)
    detail.replaceChildren(name, gain, actions)
  }

  function act(run: () => boolean | undefined) {
    // A refusal here means the save failed and the change was undone.
    if (run() === false) say(t('Couldn’t save. Your bag is unchanged.'))
    shown = ''
    drawBar()
    drawBag()
    focusSlot()
  }

  function choose(slot: number) {
    selected = slot
    drawBag()
    focusSlot()
  }
  const focusSlot = () => grid.querySelectorAll<HTMLElement>('.slot')[selected]?.focus({ preventScroll: true })

  function show() {
    if (open || !host.game() || !host.allowed()) return
    host.release()
    open = true
    panel.hidden = false
    button.setAttribute('aria-expanded', 'true')
    // The shift keeps running behind the bag; only the page's controls go quiet.
    quieted = [...layerRoot.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== panel && el !== toast && !el.inert)
    for (const el of quieted) el.inert = true
    drawBag()
    focusSlot()
  }
  function close() {
    if (!open) return
    open = false
    panel.hidden = true
    button.setAttribute('aria-expanded', 'false')
    for (const el of quieted) el.inert = false
    quieted = []
    if (document.activeElement && panel.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }

  /** Tab and Shift+Tab go round the bag's own buttons and never leave it. */
  function cycle(back: boolean) {
    const stops = [...panel.querySelectorAll<HTMLElement>('.bag button')].filter(b => b.tabIndex >= 0)
    if (!stops.length) return
    const at = stops.indexOf(document.activeElement as HTMLElement)
    const next = at < 0 ? (back ? stops.length - 1 : 0) : (at + (back ? -1 : 1) + stops.length) % stops.length
    stops[next].focus({ preventScroll: true })
  }

  button.onclick = () => (open ? close() : show())
  panel.querySelector<HTMLElement>('.bag-close')!.onclick = close
  panel.querySelector<HTMLElement>('.bag-backdrop')!.onclick = close
  panel.addEventListener('contextmenu', e => e.preventDefault())

  // Capture, so this runs before the page's own key handlers and the salon World's.
  window.addEventListener('keydown', e => {
    const typing = e.target instanceof HTMLElement && !!e.target.closest('input, textarea, select, [contenteditable]')
    if (!open) {
      if (e.code === 'KeyB' && !e.repeat && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && host.allowed() && host.game()) {
        e.preventDefault()
        e.stopImmediatePropagation()
        show()
      }
      return
    }
    // While open, only the bag reacts.
    e.stopImmediatePropagation()
    if (e.key === 'Tab') {
      e.preventDefault()
      cycle(e.shiftKey)
      return
    }
    if (e.key === 'Escape' || e.code === 'KeyB') {
      e.preventDefault()
      close()
      return
    }
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -bagColumns, ArrowDown: bagColumns }
    if (e.key in moves) {
      e.preventDefault()
      const next = selected + moves[e.key]
      if (next >= 0 && next < bagSize) choose(next)
      return
    }
    // Enter and Space press the focused bag button as usual; every other key, and Enter or Space anywhere else,
    // is swallowed so the owner cannot walk or act.
    if ((e.key !== 'Enter' && e.key !== ' ') || !panel.contains(document.activeElement)) e.preventDefault()
  }, true)
  window.addEventListener('keyup', e => { if (open) e.stopImmediatePropagation() }, true)

  return {
    /** Move the same bag into a top-layer shop dialog, then restore it on exit. */
    mount(root: HTMLElement, target: HTMLElement) {
      close()
      layerRoot = root
      target.append(bar)
      root.append(panel, toast)
    },
    /** Redraw the bar (cheap when nothing changed); call every frame. Closes the bag if it may no longer be open. */
    update() {
      if (open && (!host.game() || !host.allowed())) close()
      drawBar()
    },
    close,
    get open() {
      return open
    },
  }
}
