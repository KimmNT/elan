import { shopFloor } from './shop-floor.ts'
import type { Station } from './shop-layout.ts'
import type { Salon } from '../game/salon.ts'
import { clockMinutes, clockText } from '../game/clock.ts'
import { canManage } from '../game/team.ts'
import { servicePrices, packSize, cabinetPrice, finishes, type SpaRole } from '../game/spa.ts'
import { t } from '../i18n/index.ts'
import { createTreatment } from '../spa/treatment-session.ts'
import { startTreatment } from '../spa/treatment.ts'
import { requestFor } from '../content/perfume.ts'
import { startBlend } from '../perfume/blend.ts'
import { blendSummary } from '../perfume/blend-i18n.ts'
import type { RentalBusiness, RentalLot } from './layout.ts'
import { storeHud, storeMovementHint } from '../ui/store-hud.ts'
import { button as sharedButton, confirmDialog } from '../ui/controls/index.ts'
import '../spa/visit.css'

type BusinessUI = {
  name: string
  singleStock: string
  pluralStock: string
  buyStock: string
  technician: string
  arriving: string
  request(id: number): string
  stock(game: Salon): boolean
  hire(game: Salon, role: SpaRole): boolean
  manage(game: Salon): boolean
  collect(game: Salon): boolean
  start(game: Salon, host: HTMLElement, id: number, finish: (action: () => boolean, message?: string) => void, resume: () => void): () => void
  begin(game: Salon): boolean
}
// Every business explicitly supplies its own actions and service presentation.
const businessUI: Record<RentalBusiness, BusinessUI> = {
  perfume: {
    name: 'Perfume Shop', singleStock: '1 fragrance kit in stock', pluralStock: '{n} fragrance kits in stock',
    buyStock: 'Buy {n} fragrance kits', technician: 'Perfumer', arriving: '{name} is browsing',
    request: id => blendSummary(requestFor(id)), stock: game => game.stockPerfume(),
    hire: (game, role) => game.hirePerfume(role), manage: game => game.managePerfume(),
    collect: game => game.collectPerfume(), begin: game => game.beginPerfume(),
    start: (game, host, id, finish, resume) => startBlend(host, blend => finish(() => game.finishPerfume(blend)), resume, id,
      formula => finish(() => game.measurePerfume(formula), t('Blend saved. Take it to the wrapping table.')), game.state.perfume?.guest?.formula),
  },
  spa: {
    name: 'Massage & Spa', singleStock: 'Oil for 1 treatment', pluralStock: '{n} treatments in stock',
    buyStock: 'Buy oils for {n} treatments', technician: 'Technician', arriving: '{name} is coming in',
    request: id => { const request = createTreatment(id).request; return [request.area, request.pressure, ...request.strokes].map(key => t(key)).join(' · ') },
    stock: game => game.stockSpa(), hire: (game, role) => game.hireSpa(role), manage: game => game.manageSpa(),
    collect: game => game.collectSpa(), begin: game => game.beginSpa(),
    start: (game, host, id, finish, resume) => startTreatment(host, score => finish(() => game.finishSpa(score)), resume, id),
  },
}

/** A shop visit shares the town's clock, wallet and active-tab claim. */
export function visitBusiness(game: Salon, service: RentalBusiness, lot: RentalLot, active: () => boolean, leave: () => void,
  host: { mount(root: HTMLElement, bar: HTMLElement): void; settings(button: HTMLButtonElement): void; busy(): boolean }) {
  const business = businessUI[service]
  const prices = servicePrices[service]
  const panel = document.createElement('dialog')
  panel.className = 'spa-visit'
  panel.tabIndex = -1
  panel.setAttribute('aria-labelledby', 'spa-name')
  panel.innerHTML = `
    <div class="spa-floor">
      <div class="spa-scene"></div>
      <div class="spa-desk" role="dialog" aria-modal="true" aria-labelledby="spa-name" hidden>
        <h2 id="spa-name"></h2>
        <div class="spa-next" aria-live="polite"></div>
        <div class="spa-actions"></div>
        <div class="spa-result" role="status"></div>
      </div>
    </div>
    <div class="spa-work" hidden></div>`
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!
  const floor = find('.spa-floor'), work = find('.spa-work'), scene = find('.spa-scene')
  scene.tabIndex = -1
  const result = find('.spa-result')
  const next = find('.spa-next'), actions = find('.spa-actions')
  const coins = (n: number) => t('{n} coins', { n })
  find('#spa-name').textContent = t(business.name)
  let menu: 'shop' | 'computer' | 'consult' | 'menu' = 'shop'
  const desk = find('.spa-desk')
  const hud = storeHud(floor, { settings: button => { room.stop(); host.settings(button) }, menu: () => show('menu') })
  let treatment: (() => void) | undefined
  let last = ''
  let disposed = false
  const walking = () => !disposed && menu === 'shop' && !treatment && panel.open && active() && !host.busy()
  const focusScene = () => { if (walking()) scene.focus({ preventScroll: true }) }
  const room = shopFloor(scene,game,service,walking,interact)
  scene.querySelectorAll('.shop-pin').forEach(pin => pin.classList.add('pin', 'glass'))
  function act(action: () => boolean, success = '') {
    if (disposed || !active()) return false
    const saved = action()
    result.textContent = saved ? success : t('Could not save. Check the shop and try again.')
    update()
    if (menu === 'shop' && result.textContent) hud.task.textContent = result.textContent
    return saved
  }
  function serve(id: number) {
    const guest = game.state[service]?.guest
    if (!walking() || guest?.id !== id || guest.stage !== 'treatment') return
    room.stop()
    floor.hidden = true
    work.hidden = false
    function resume() {
      treatment = undefined
      work.hidden = true
      floor.hidden = false
      update()
      focusScene()
    }
    function finish(action: () => boolean, message = '') {
      if (game.state[service]?.guest?.id === id) act(action, message)
      resume()
    }
    treatment = business.start(game, work, id, finish, resume)
  }
  function button(label: string, run: () => void, disabled = false) {
    const b = sharedButton(label, () => {
      if (panel.open && actions.contains(b) && !b.disabled && active()) {
        result.textContent = ''
        run()
      }
    })
    b.disabled = disabled
    actions.append(b)
  }
  function show(nextMenu: typeof menu) {
    room.stop()
    menu = nextMenu
    desk.classList.toggle('computer',menu === 'computer')
    desk.classList.toggle('consult',menu === 'consult')
    desk.hidden = menu === 'shop'
    scene.inert = hud.hud.inert = menu !== 'shop'
    result.textContent = ''
    update()
    if (menu === 'shop') focusScene()
    else actions.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true })
  }
  function interact(station: Station) {
    if (!walking()) return
    result.textContent = ''
    if (station === 'door') return leave()
    if (station === 'computer') return show('computer')
    const shop = game.state[service]!
    const { guest } = shop
    if (!guest || shop.team.manager || room.current !== station) {
      result.textContent = t(shop.team.manager ? 'Your team is serving guests.' :
        guest?.stage === 'waiting' ? (shop.stock ? 'Meet your guest first.' : 'Out of stock') : 'No order here yet.')
      hud.task.textContent = result.textContent
      return
    }
    if (!room.ready) {
      result.textContent = t('Waiting for {name}', { name: guest.name })
      hud.task.textContent = result.textContent
      return
    }
    if (station === 'guest') return show('consult')
    if (station === 'till') {
      act(() => business.collect(game), t('Paid by {name}', { name: guest.name }))
      return
    }
    serve(guest.id)
  }
  function update() {
    if (disposed) return
    room.update(menu !== 'shop' || !!treatment || host.busy())
    const s = game.state, shop = s[service]
    if (!shop || treatment) return
    const { guest, team, stock, level, reputation, receipts } = shop
    const now = clockText(clockMinutes(s))
    hud.update(t('Day {n}', { n: s.day }), now, t(s.phase === 'morning' ? 'Opens at 09:00' : s.phase === 'open' ? 'Open until 17:00' : s.phase === 'closing' ? 'Finishing visits' : 'After hours'), t('Level {level} · {reputation} reputation', { level, reputation }), coins(s.cash))
    const key = [guest?.id, guest?.stage, shop.nextArrival, stock, level, reputation, receipts.length,
      team.manager, team.greeter, team.cashier, team.technicians.length, menu, s.phase, s.cash, shop.finish, shop.cabinet, !!guest?.formula,
      room.ready, room.current, room.current && room.near(room.current), room.near('door'), room.near('computer')].join('/')
    if (last === key) return
    last = key
    const focused = actions.contains(document.activeElement)
    actions.replaceChildren()
    next.replaceChildren()
    const title = document.createElement('h3')
    const detail = document.createElement('div')
    next.append(title, detail)
    const stockText = stock === 1 ? t(business.singleStock) : t(business.pluralStock, { n: stock })
    if (menu === 'menu') {
      title.textContent = t('Salon menu and pause')
      detail.textContent = storeMovementHint()
      button(t('Resume'), () => show('shop'))
      button(t('Computer'), () => { show('shop'); room.use('computer') })
      button(t('Walk outside'), () => { show('shop'); room.use('door') })
    } else if (menu === 'computer') {
      title.textContent = t('Supplies & team')
      detail.textContent = stockText + ' · ' + (level < 4 ? t('Hiring unlocks at shop level 4.') : t('Team'))
      button(t(business.buyStock, { n: packSize(shop) }) + ' · ' + coins(prices.stock),
        () => act(() => business.stock(game)), s.cash < prices.stock)
      const roles: [SpaRole, string, boolean][] = [
        ['technician', business.technician, !!team.technicians.length], ['greeter', 'Greeter', team.greeter],
        ['cashier', 'Cashier', team.cashier],
      ]
      if (level >= 4) for (const [role, label, hired] of roles) {
        button(t(label) + (hired ? ' ✓' : ' · ' + coins(prices[role])), () => act(() => business.hire(game, role)),
          hired || s.cash < prices[role])
      }
      if (team.manager) detail.textContent += ' · ' + t('Manager mode') + ' ✓'
      else if (canManage(team) && guest?.stage !== 'treatment') {
        button(t('Enable Manager mode'), () => {
          confirmDialog({ title: t('Enable Manager mode'), message: t('Let this team serve guests and restock supplies automatically?'), cancel: t('Back'), confirm: t('Enable Manager mode'), accept: () => act(() => business.manage(game)) })
        })
      }
      const upgrade = t('Supply cabinet') + (shop.cabinet ? ' ✓' : ' · ' + coins(cabinetPrice))
      button(upgrade, () => act(() => game.furnishShop(service,'cabinet')), shop.cabinet || s.cash < cabinetPrice)
      if (!shop.cabinet) detail.textContent += ' · ' + t('Cabinet upgrade gives 8 supplies per delivery.')
      const names = { original: 'Original', lagoon: 'Lagoon', honey: 'Honey' }
      const heading = document.createElement('span')
      heading.textContent = t('Choose a finish')
      actions.append(heading)
      for (const finish of finishes) {
        const selected = (shop.finish ?? 'original') === finish
        button(t(names[finish]) + (selected ? ' ✓' : ''), () => act(() => game.furnishShop(service,finish)), selected)
      }
      button(t('Back to shop'), () => show('shop'))
    } else if (guest && menu === 'consult') {
      title.textContent = t('Order for {name}', { name: guest.name })
      detail.textContent = business.request(guest.id)
      button(t('Take order'), () => {
        if (game.state[service]?.guest?.id !== guest.id) return
        if (act(() => business.begin(game))) show('shop')
      }, !stock)
      button(t('Back'), () => show('shop'))
    } else {
      const waiting = guest?.stage === 'waiting'
      const request = guest && t('Order for {name}', {name: guest.name})
      title.textContent = team.manager ? t('Manager mode') + (guest ? ' · ' + guest.name : '') :
        !guest ? (shop.nextArrival !== null ? t('Next guest at {time}', { time: clockText(shop.nextArrival) }) :
          t('No more appointments today')) :
        waiting ? (room.ready ? t('Meet {name}', {name:guest.name}) :
          t(business.arriving, {name: guest.name})) :
          request + (guest.bill ? ' · ' + '★'.repeat(guest.bill.stars) : '')
      detail.textContent = stockText + ' · ' + (guest?.bill && 'blend' in guest.bill ? blendSummary(guest.bill.blend) :
        t('Walk or tap a label, then tap again or press E.'))
      hud.task.textContent = title.textContent
    }
    if (focused) actions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
  }
  panel.oncancel = event => {
    event.preventDefault()
    if (menu !== 'shop') show('shop')
    else if (!treatment && !host.busy()) show('menu')
  }
  document.body.append(panel)
  panel.showModal()
  panel.focus({ preventScroll: true })
  host.mount(panel, hud.needs)
  update()
  return {
    lot, update, stop: () => room.stop(), focusScene,
    get paused() { return menu !== 'shop' || !!treatment },
    dispose() {
      disposed = true
      treatment?.()
      panel.close()
      panel.remove()
      room.dispose()
    },
  }
}
