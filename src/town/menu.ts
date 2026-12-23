import type { SalonGame } from '../game/api.ts'
import { bagSize, foods, type FoodPlace } from '../content/food.ts'
import { t } from '../i18n/index.ts'
import { foodIcon } from '../ui/bag.ts'

/**
 * Phase 4: the restaurant's or café's menu, opened from the host's "See the menu". It lies over the room like the
 * talk box. Buying calls the salon in play now (read on every press, never kept); in the demo town there is no salon,
 * so the menu shows its items and prices with a note instead of Buy buttons. The shift waits while it is open.
 */
export function createMenu(game: () => SalonGame | null, onClose: () => void) {
  const panel = document.createElement('section')
  panel.className = 'menu'
  panel.hidden = true
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-labelledby', 'menu-title')
  panel.innerHTML = `
    <div class="menu-head"><h2 id="menu-title"></h2><button type="button" class="menu-back"></button></div>
    <ul></ul>
    <div class="menu-foot"><span class="menu-wallet"></span><span class="menu-status" role="status"></span></div>`
  document.querySelector('main')!.append(panel)
  const list = panel.querySelector('ul')!
  const back = panel.querySelector<HTMLButtonElement>('.menu-back')!
  const wallet = panel.querySelector('.menu-wallet')!
  const status = panel.querySelector('.menu-status')!
  let place: FoodPlace = 'restaurant'

  function draw(focusId?: string) {
    const salon = game()
    panel.querySelector('h2')!.textContent = t(place === 'restaurant' ? 'Restaurant' : 'Café')
    back.textContent = t('Back')
    wallet.textContent = salon
      ? t('{coins} coins · Bag {n}/12', { coins: String(salon.state.cash), n: String(salon.state.bag.length) })
      : t('Walk out of your salon in élan to buy here.')
    list.replaceChildren(
      ...foods
        .filter(food => food.place === place)
        .map(food => {
          const item = document.createElement('li')
          const restores = [food.hunger && t('Hunger +{n}', { n: String(food.hunger) }), food.thirst && t('Thirst +{n}', { n: String(food.thirst) })]
            .filter(Boolean)
            .join(' · ')
          item.innerHTML = foodIcon(food)
          const text = document.createElement('div')
          text.append(Object.assign(document.createElement('strong'), { textContent: t(food.name) }), Object.assign(document.createElement('span'), { textContent: restores }))
          const price = Object.assign(document.createElement('b'), { textContent: t('{n} coins', { n: String(food.price) }) })
          item.append(text, price)
          if (salon) {
            const buy = Object.assign(document.createElement('button'), { type: 'button', textContent: t('Buy') })
            buy.dataset.food = food.id
            buy.setAttribute('aria-label', t('Buy {item} for {n} coins', { item: t(food.name), n: String(food.price) }))
            buy.onclick = () => purchase(food.id)
            item.append(buy)
          }
          return item
        }),
    )
    const target = focusId ? panel.querySelector<HTMLElement>(`[data-food="${focusId}"]`) : null
    ;(target ?? panel.querySelector<HTMLElement>('[data-food]') ?? back).focus({ preventScroll: true })
  }
  function purchase(id: string) {
    const salon = game()
    if (!salon) return
    const food = foods.find(f => f.id === id)!
    const reason = salon.state.bag.length >= bagSize ? 'Your bag is full' : food.price > salon.state.cash ? 'Not enough coins' : null
    if (!reason && salon.buyFood(id)) status.textContent = t('{item} is in your bag', { item: t(food.name) })
    // With room and coins, a refusal means the save failed and the purchase was undone.
    else status.textContent = t(reason ?? 'Couldn’t save. Nothing was bought.')
    draw(id)
  }
  function close() {
    if (panel.hidden) return
    panel.hidden = true
    onClose()
  }
  back.onclick = close
  panel.addEventListener('keydown', e => {
    if (e.code === 'Escape') {
      e.preventDefault()
      close()
    } else if (['ArrowDown', 'ArrowUp'].includes(e.code)) {
      e.preventDefault()
      const buttons = [...panel.querySelectorAll<HTMLButtonElement>('button')]
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
      buttons[(at + (e.code === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus({ preventScroll: true })
    }
    // Keys used here never reach the room's walking keys.
    e.stopPropagation()
  })

  return {
    get open() {
      return !panel.hidden
    },
    show(next: FoodPlace) {
      place = next
      status.textContent = ''
      panel.hidden = false
      draw()
    },
    /** Close without the owner choosing to (another tab took over, the save changed): no callbacks. */
    hide() {
      panel.hidden = true
    },
    close,
  }
}
