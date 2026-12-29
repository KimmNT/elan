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
import '../spa/visit.css'

/** A shop visit shares the town's clock, wallet and active-tab claim. */
export function visitBusiness(game: Salon, service: RentalBusiness, lot: RentalLot, active: () => boolean, leave: () => void) {
  const perfume = service === 'perfume'
  const prices = servicePrices[service]
  const panel = document.createElement('dialog')
  panel.className = 'spa-visit'
  panel.setAttribute('aria-labelledby', 'spa-name')
  panel.innerHTML = `
    <div class="spa-floor">
      <div class="spa-top">
        <h2 id="spa-name"></h2><span class="shop-level"></span><span class="spa-time"></span><strong class="spa-wallet"></strong>
        <button type="button" class="spa-exit"></button>
      </div>
      <div class="spa-scene"></div>
      <div class="spa-desk">
        <div class="spa-next" aria-live="polite"></div>
        <div class="spa-actions"></div>
        <div class="spa-result" role="status"></div>
      </div>
    </div>
    <div class="spa-work" hidden></div>`
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!
  const floor = find('.spa-floor'), work = find('.spa-work'), scene = find('.spa-scene')
  const time = find('.spa-time'), wallet = find('.spa-wallet'), result = find('.spa-result')
  const next = find('.spa-next'), actions = find('.spa-actions')
  const outside = find('.spa-exit')
  const coins = (n: number) => t('{n} coins', { n })
  find('#spa-name').textContent = t(perfume ? 'Perfume Shop' : 'Massage & Spa')
  outside.textContent = t('Walk outside')
  let menu: 'shop' | 'computer' | 'consult' = 'shop'
  const desk = find('.spa-desk')
  const levelLabel = find('.shop-level')
  let treatment: (() => void) | undefined
  let last = ''
  let disposed = false
  const walking = () => !disposed && menu === 'shop' && !treatment && panel.open && active()
  const room = shopFloor(scene,game,service,walking,interact)
  outside.onclick = () => room.use('door')
  function act(action: () => boolean, success = '') {
    if (disposed || !active()) return false
    const saved = action()
    result.textContent = saved ? success : t('Could not save. Check the shop and try again.')
    update()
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
      actions.querySelector('button')?.focus()
    }
    function finish(action: () => boolean, message = '') {
      if (game.state[service]?.guest?.id === id) act(action, message)
      resume()
    }
    treatment = perfume
      ? startBlend(work, blend => finish(() => game.finishPerfume(blend)), resume, id,
        formula => finish(() => game.measurePerfume(formula), t('Blend saved. Take it to the wrapping table.')), guest.formula)
      : startTreatment(work, score => finish(() => game.finishSpa(score)), resume, id)
  }
  function button(label: string, run: () => void, disabled = false) {
    const b = document.createElement('button')
    b.textContent = label
    b.type = 'button'
    b.disabled = disabled
    b.onclick = () => {
      if (panel.open && actions.contains(b) && !b.disabled && active()) {
        result.textContent = ''
        run()
      }
    }
    actions.append(b)
  }
  function show(nextMenu: typeof menu) {
    room.stop()
    menu = nextMenu
    desk.classList.toggle('computer',menu === 'computer')
    desk.classList.toggle('consult',menu === 'consult')
    scene.inert = outside.inert = menu !== 'shop'
    result.textContent = ''
    update()
    actions.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true })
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
      return
    }
    if (!room.ready) {
      result.textContent = t('Waiting for {name}', { name: guest.name })
      return
    }
    if (station === 'guest') return show('consult')
    if (station === 'till') {
      act(() => perfume ? game.collectPerfume() : game.collectSpa(), t('Paid by {name}', { name: guest.name }))
      return
    }
    serve(guest.id)
  }
  function update() {
    if (disposed) return
    room.update(menu !== 'shop' || !!treatment)
    const s = game.state, shop = s[service]
    if (!shop || treatment) return
    const { guest, team, stock, level, reputation, receipts } = shop
    const now = clockText(clockMinutes(s))
    if (time.textContent !== now) time.textContent = now
    if (wallet.textContent !== coins(s.cash)) wallet.textContent = coins(s.cash)
    const key = [guest?.id, guest?.stage, shop.nextArrival, stock, level, reputation, receipts.length,
      team.manager, team.greeter, team.cashier, team.technicians.length, menu, s.phase, s.cash, shop.finish, shop.cabinet, !!guest?.formula,
      room.ready, room.current, room.current && room.near(room.current), room.near('door'), room.near('computer')].join('/')
    if (last === key) return
    last = key
    const focused = actions.contains(document.activeElement)
    outside.textContent = t(room.near('door') ? 'Walk outside' : 'Go to door')
    actions.replaceChildren()
    next.replaceChildren()
    const title = document.createElement('h3')
    const detail = document.createElement('div')
    next.append(title, detail)
    const progress = t('Level {level} · {reputation} reputation', { level, reputation })
    levelLabel.textContent = progress
    const stockText = stock === 1 ? t(perfume ? '1 fragrance kit in stock' : 'Oil for 1 treatment') :
      t(perfume ? '{n} fragrance kits in stock' : '{n} treatments in stock', { n: stock })
    if (menu === 'computer') {
      title.textContent = t('Supplies & team')
      detail.textContent = stockText + ' · ' + (level < 4 ? t('Hiring unlocks at shop level 4.') : t('Team'))
      button(t(perfume ? 'Buy {n} fragrance kits' : 'Buy oils for {n} treatments', { n: packSize(shop) }) + ' · ' + coins(prices.stock),
        () => act(() => perfume ? game.stockPerfume() : game.stockSpa()), s.cash < prices.stock)
      const roles: [SpaRole, string, boolean][] = [
        ['technician', perfume ? 'Perfumer' : 'Technician', !!team.technicians.length], ['greeter', 'Greeter', team.greeter],
        ['cashier', 'Cashier', team.cashier],
      ]
      if (level >= 4) for (const [role, label, hired] of roles) {
        button(t(label) + (hired ? ' ✓' : ' · ' + coins(prices[role])), () => act(() => perfume ? game.hirePerfume(role) : game.hireSpa(role)),
          hired || s.cash < prices[role])
      }
      if (team.manager) detail.textContent += ' · ' + t('Manager mode') + ' ✓'
      else if (canManage(team) && guest?.stage !== 'treatment') {
        button(t('Enable Manager mode'), () => {
          if (window.confirm(t('Let this team serve guests and restock supplies automatically?'))) act(() => perfume ? game.managePerfume() : game.manageSpa())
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
      const request = createTreatment(guest.id).request
      detail.textContent = perfume ? blendSummary(requestFor(guest.id)) :
        [request.area,request.pressure,...request.strokes].map(key => t(key)).join(' · ')
      button(t('Take order'), () => {
        if (game.state[service]?.guest?.id !== guest.id) return
        if (act(() => perfume ? game.beginPerfume() : game.beginSpa())) show('shop')
      }, !stock)
      button(t('Back'), () => show('shop'))
    } else {
      const station = room.current
      const near = station && room.near(station)
      const waiting = guest?.stage === 'waiting'
      const request = guest && t('Order for {name}', {name: guest.name})
      title.textContent = team.manager ? t('Manager mode') + (guest ? ' · ' + guest.name : '') :
        !guest ? (shop.nextArrival !== null ? t('Next guest at {time}', { time: clockText(shop.nextArrival) }) :
          t('No more appointments today')) :
        waiting ? (room.ready ? t('Meet {name}', {name:guest.name}) :
          t(perfume ? '{name} is browsing' : '{name} is coming in', {name: guest.name})) :
          request + (guest.bill ? ' · ' + '★'.repeat(guest.bill.stars) : '')
      detail.textContent = stockText + ' · ' + (guest?.bill && 'blend' in guest.bill ? blendSummary(guest.bill.blend) :
        t('Walk or tap a label, then tap again or press E.'))
      if (station && guest) {
        const places = {
          guest: guest.name, bench: t(perfume ? 'Scent bar' : 'Massage table'), wrap: t('Gift wrapping'),
          till: t('Register'), computer: t('Computer'), door: t('Door'),
        }
        const verb = station === 'guest' ? t('Check the order') :
          station === 'bench' ? t(perfume ? 'Blend perfume' : 'Start treatment') :
          station === 'wrap' ? t('Wrap the bottle') :
          station === 'till' ? t('Collect payment') + ' · ' + coins(guest.bill!.total) : t('Open computer')
        const hold = station !== 'computer' && !room.ready && (near || waiting)
        button(hold ? t('Waiting for {name}', { name: guest.name }) :
          near ? verb : t('Walk to {place}', { place: places[station] }), () => room.use(station), !!hold)
      }
      if (station !== 'computer') button(t(room.near('computer') ? 'Open computer' : 'Computer'), () => room.use('computer'))
    }
    if (focused) actions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
  }
  panel.oncancel = event => {
    event.preventDefault()
    if (menu !== 'shop') show('shop')
    else if (!treatment) leave()
  }
  document.body.append(panel)
  panel.showModal()
  update()
  return {
    lot, update,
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
