import { createElement, Coins, Menu, Settings, Star, Sun } from 'lucide'
import { t } from '../i18n/index.ts'
import { movementKey } from './settings.ts'
import './floor-hud.css'
import './store-hud.css'

export function storeMovementHint() {
  if (matchMedia('(pointer: coarse)').matches) return t('Tap the floor to walk. Tap a label to approach, then tap again to use it.')
  let mouse = false
  try { mouse = localStorage.getItem(movementKey) === 'mouse' } catch { /* Use keyboard movement. */ }
  return t(mouse ? 'WASD or right-click to move. Left-click a nearby label or press E.' : 'WASD or arrows to move. Left-click a nearby label or press E.')
}

function movementKeys() {
  if (matchMedia('(pointer: coarse)').matches) return [t('Tap floor'), t('Tap label')]
  let mouse = false
  try { mouse = localStorage.getItem(movementKey) === 'mouse' } catch { /* Use keyboard movement. */ }
  return [t(mouse ? 'Right click' : 'WASD'), t('Left click')]
}

/** Common floor chrome. Services register their own status and actions outside this HUD. */
export function storeHud(host: HTMLElement, handlers: { settings(button: HTMLButtonElement): void; menu(): void }) {
  const hud = document.createElement('div')
  hud.className = 'store-hud'
  hud.innerHTML = '<div class="store-clock glass"><span class="store-sun"></span><span><b class="store-day"></b> <b class="store-time"></b><small></small></span></div><div class="store-upper"><div class="store-needs"></div><div class="store-wallet glass"><span class="store-level"></span><span class="store-cash"></span></div><button class="glass store-settings" type="button"></button><button class="glass store-menu" type="button"></button></div><div class="store-hint glass controls"><kbd></kbd><span></span><kbd></kbd><span></span></div><div class="store-task glass" role="status"></div>'
  const get = <T extends HTMLElement>(selector: string) => hud.querySelector<T>(selector)!
  get('.store-sun').append(createElement(Sun))
  const settings = get<HTMLButtonElement>('.store-settings'), menu = get<HTMLButtonElement>('.store-menu')
  settings.append(createElement(Settings)); menu.append(createElement(Menu))
  settings.title = settings.ariaLabel = t('Settings')
  menu.title = menu.ariaLabel = t('Menu (Esc)')
  settings.onclick = () => handlers.settings(settings)
  menu.onclick = handlers.menu
  const star = createElement(Star), coins = createElement(Coins)
  const level = get('.store-level'), cash = get('.store-cash')
  level.append(star, document.createElement('span')); cash.append(coins, document.createElement('span'))
  const hint = get('.store-hint')
  const [moveKey, moveText, actKey, actText] = [...hint.children] as HTMLElement[]
  moveText.textContent = t('Move')
  actText.textContent = t('Interact')
  const dayNode = get('.store-day'), timeNode = get('.store-time'), hoursNode = get('.store-clock small')
  const levelNode = level.lastElementChild!, cashNode = cash.lastElementChild!
  const set = (node: Element, value: string) => { if (node.textContent !== value) node.textContent = value }
  host.append(hud)
  return {
    hud, needs: get('.store-needs'), task: get('.store-task'),
    update(day: string, time: string, hours: string, progress: string, money: string) {
      const [move, act] = movementKeys()
      set(moveKey, move); set(actKey, act)
      set(dayNode, day); set(timeNode, time); set(hoursNode, hours)
      set(levelNode, progress); set(cashNode, money)
    },
  }
}
