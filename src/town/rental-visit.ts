import { shopFloor } from './shop-floor.ts'
import { greetingStations, mixingStations, type Station } from './shop-layout.ts'
import type { Salon } from '../game/salon.ts'
import { clockMinutes, clockText } from '../game/clock.ts'
import { canManage } from '../game/team.ts'
import { servicePrices, packSize, cabinetPrice, finishes, shopPhase, type SpaRole } from '../game/spa.ts'
import { t } from '../i18n/index.ts'
import { createTreatment } from '../spa/treatment-session.ts'
import { startTreatment } from '../spa/treatment.ts'
import { packagingFor } from '../content/perfume.ts'
import { isPot } from '../content/home.ts'
import type { CareTarget } from '../game/api.ts'
import type { Perfume, PerfumeBill } from '../game/perfume.ts'
import { startMix, startMixWrap, type MixWrapOptions } from '../perfume/blend-mix.ts'
import { blendSummary, mixBlendSummary, mixFeedbackText, mixSummary, packagingSummary } from '../perfume/blend-i18n.ts'
import { perfumeComputer } from '../perfume/computer.ts'
import type { RentalBusiness, RentalLot } from './layout.ts'
import { storeHud, storeMovementHint } from '../ui/store-hud.ts'
import { button as sharedButton, confirmDialog } from '../ui/controls/index.ts'
import '../spa/visit.css'

function perfumeFeedback(bill: PerfumeBill) {
  return bill.feedback ? mixFeedbackText(bill.feedback) : bill.score === 100 ? mixFeedbackText('perfect') : `★ ${bill.stars}/5`
}

/** A shop visit shares the town's clock, wallet and active-tab claim. */
export function visitBusiness(game: Salon, service: RentalBusiness, lot: RentalLot, active: () => boolean, leave: () => void,
  host: { mount(root: HTMLElement, bar: HTMLElement): void; settings(button: HTMLButtonElement): void; busy(): boolean; report?(trigger: HTMLButtonElement): void }) {
  const perfume = service === 'perfume'
  const perfumeShop = () => {
    const shop = game.state.perfume
    return shop && 'orders' in shop ? shop as Perfume : null
  }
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
        <div class="spa-computer-panel" hidden></div>
        <div class="spa-result" role="status"></div>
      </div>
    </div>
    <div class="spa-work" hidden></div>`
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!
  const floor = find('.spa-floor'), work = find('.spa-work'), scene = find('.spa-scene')
  scene.tabIndex = -1
  const result = find('.spa-result')
  const next = find('.spa-next'), actions = find('.spa-actions')
  const computerHost = find('.spa-computer-panel')
  const coins = (n: number) => t('{n} coins', { n })
  find('#spa-name').textContent = t(perfume ? 'Perfume Shop' : 'Massage & Spa')
  let menu: 'shop' | 'computer' | 'consult' | 'menu' = 'shop'
  const desk = find('.spa-desk')
  const hud = storeHud(floor, { settings: button => { room.stop(); host.settings(button) }, menu: () => show('menu') })
  let workSession: { resume(): void; cleanup?: () => void } | undefined
  let closeComputer: (() => void) | undefined
  let consultation: number | undefined
  let last = ''
  let disposed = false
  const walking = () => !disposed && menu === 'shop' && !workSession && panel.open && active() && !host.busy()
  const focusScene = () => { if (walking()) scene.focus({ preventScroll: true }) }
  const room = shopFloor(scene,game,service,walking,interact)
  function guestWithId(id: number | undefined) {
    if (perfume) return perfumeShop()?.orders.find(order => order.id === id)
    const guest = game.state.spa?.guest
    return guest?.id === id ? guest : undefined
  }
  function act(action: () => boolean, success = '') {
    if (disposed || !active()) return false
    const saved = action()
    result.textContent = saved ? success : t('Could not save. Check the shop and try again.')
    update()
    if (menu === 'shop' && result.textContent) hud.task.textContent = result.textContent
    return saved
  }
  function workshop(mount: (resume: () => void) => () => void) {
    if (!walking()) return
    room.stop()
    floor.hidden = true
    work.hidden = false
    const session: NonNullable<typeof workSession> = {
      resume() {
        if (workSession !== session || disposed) return
        workSession = undefined
        session.cleanup?.()
        work.hidden = true
        floor.hidden = false
        update()
        focusScene()
      },
    }
    workSession = session
    const cleanup = mount(session.resume)
    if (workSession === session) session.cleanup = cleanup
    else cleanup()
  }
  function serve(id: number,station: Station) {
    if (!perfume) {
      if (guestWithId(id)?.stage !== 'treatment') return
      workshop(resume => startTreatment(work,score => { if (guestWithId(id)) act(() => game.finishSpa(score)); resume() },resume,id))
      return
    }
    const order = perfumeShop()?.orders.find(candidate => candidate.id === id)
    if (!order || order.technician !== null) return
    function complete(action: () => boolean, resume: () => void, message = '') {
      if (!active() || disposed || !guestWithId(id) || !action()) return false
      resume()
      if (message) { result.textContent = message; hud.task.textContent = message }
      return true
    }
    if (station === 'wrap') {
      if (!order.formula || perfumeShop()?.wrapQueue[0] !== id) return
      const formula = order.formula
      workshop(resume => {
        const options: MixWrapOptions = {
          formula, requested:packagingFor(id), cancel:resume,
          finish:blend => complete(() => game.wrapPerfume(id,blend.paper,blend.decoration),resume),
        }
        return startMixWrap(work,options)
      })
    } else if (order.stage === 'mixing' && order.desk !== null && mixingStations[order.desk] === station) {
      workshop(resume => startMix(work, {
        recipe:order.recipe, pours:order.pours, held:order.held, cancel:resume,
        stock:ingredient => {
          const shop = perfumeShop()
          const current = shop?.orders.find(candidate => candidate.id === id)
          return (shop?.units[ingredient] ?? 0)+(current?.prepaid?.[ingredient] ?? 0)
        },
        pick:ingredient => active() && game.pickPerfumeDrop(id,ingredient),
        dispense:() => active() && game.dispensePerfume(id),
        discard:() => active() && game.discardPerfumePickup(id),
        restart:() => active() && game.discardPerfumeMix(id),
        finish:() => complete(() => game.queuePerfumeWrap(id),resume,t('Blend saved. Take it to the wrapping table.')),
      }))
    }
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
    return b
  }
  function show(nextMenu: typeof menu) {
    room.stop()
    closeComputer?.()
    closeComputer = undefined
    menu = nextMenu
    if (nextMenu !== 'consult') consultation = undefined
    desk.classList.toggle('computer',menu === 'computer')
    desk.classList.toggle('consult',menu === 'consult')
    desk.hidden = menu === 'shop'
    scene.inert = hud.hud.inert = menu !== 'shop'
    const customComputer = perfume && menu === 'computer'
    computerHost.hidden = !customComputer
    next.hidden = actions.hidden = customComputer
    result.textContent = ''
    update()
    if (customComputer) closeComputer = perfumeComputer(game,computerHost,() => show('shop'),active)
    else if (menu === 'shop') focusScene()
    else actions.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true })
  }
  function interact(station: Station, guestId?: number) {
    if (!walking()) return
    result.textContent = ''
    if (station === 'door') return leave()
    if (station === 'computer') return show('computer')
    if (perfume && (station.startsWith('dirt') || isPot(station))) {
      if (room.target(station)?.ready) room.care(station, () => {
        const shop = perfumeShop()
        const pending = shop && (isPot(station) ? shop.dry.includes(station) : shop.dirt.includes(Number(station.slice(4))))
        if (!pending) return
        if (act(() => game.carePerfume(station as CareTarget))) {
          const value = perfumeShop()?.cleanliness ?? 100
          const message = isPot(station) ? t('Plants watered') : t('Floor swept · {n}% clean',{n:value})
          result.textContent = hud.task.textContent = message
        }
      })
      return
    }
    const shop = game.state[service]!
    const guest = guestWithId(guestId)
    const target = room.target(station)
    if (!guest || !target || target.guestId !== guest.id) {
      result.textContent = t(shop.team.manager ? 'Your team is serving guests.' :
        guest?.stage === 'waiting' ? (shop.stock ? 'Meet your guest first.' : 'Out of stock') : 'No order here yet.')
      hud.task.textContent = result.textContent
      return
    }
    if (!target.ready) {
      result.textContent = t('Waiting for {name}', { name: guest.name })
      hud.task.textContent = result.textContent
      return
    }
    if (greetingStations.some(key=>key === station)) {
      consultation = guest.id
      return show('consult')
    }
    if (station === 'till') {
      const bill = perfume ? perfumeShop()?.orders.find(order => order.id === guest.id)?.bill : undefined
      const payment = t('Paid by {name}', { name: guest.name })
      const message = bill ? `${payment} · ${coins(bill.total)} · ${perfumeFeedback(bill)}` : payment
      act(() => perfume ? game.collectPerfume(guest.id) : game.collectSpa(),message)
      return
    }
    serve(guest.id,station)
  }
  function update() {
    if (disposed) return
    room.update(menu !== 'shop' || !!workSession || host.busy())
    const s = game.state, shop = s[service]
    if (!shop || workSession) return
    const { team, stock, level, reputation, receipts } = shop
    const perfumeStore = perfumeShop()
    const target = room.current && room.target(room.current)
    const guest = menu === 'consult' ? guestWithId(consultation) : perfume
      ? guestWithId(target?.guestId) ?? perfumeStore?.orders[0] : shop.guest
    const now = clockText(clockMinutes(s))
    const phase = shopPhase(s,service)
    const cleanup = phase === 'closing' && !!perfumeStore && !perfumeStore.orders.length && !perfumeStore.queue?.length
    hud.update(t('Day {n}', { n: s.day }), now, t(phase === 'morning' ? 'Opens at 09:00' : phase === 'open' ? 'Open until 17:00' : phase === 'closing' ? (cleanup ? 'Finishing cleanup' : 'Finishing visits') : 'After hours'), t('Level {level} · {reputation} reputation', { level, reputation }), coins(s.cash))
    if (perfume && menu === 'computer') return
    const key = [guest?.id, guest?.stage, shop.nextArrival, stock, level, reputation, receipts.length,
      team.manager, team.greeter, team.cashier, team.technicians.length, menu, phase, cleanup, s.cash, shop.finish, shop.cabinet, !!guest?.formula,
      room.ready, room.current, room.current && room.near(room.current), room.near('door'), room.near('computer')].join('/')
    if (last === key) return
    last = key
    const focused = actions.contains(document.activeElement)
    actions.replaceChildren()
    next.replaceChildren()
    const title = document.createElement('h3')
    const detail = document.createElement('div')
    next.append(title, detail)
    const stockText = perfume ? `${t('Cleanliness')} · ${perfumeStore?.cleanliness ?? 100}%` :
      stock === 1 ? t('Oil for 1 treatment') : t('{n} treatments in stock', { n: stock })
    if (menu === 'menu') {
      title.textContent = t('Salon menu and pause')
      detail.textContent = storeMovementHint()
      button(t('Resume'), () => show('shop'))
      button(t('Computer'), () => { show('shop'); room.use('computer') })
      if (host.report) {
        const report = button(t('Bills & report'), () => { show('shop'); host.report?.(report) })
      }
      button(t('Walk outside'), () => { show('shop'); room.use('door') })
    } else if (menu === 'computer') {
      title.textContent = t('Supplies & team')
      detail.textContent = stockText + ' · ' + (level < 4 ? t('Hiring unlocks at shop level 4.') : t('Team'))
      button(t('Buy oils for {n} treatments', { n: packSize(shop) }) + ' · ' + coins(prices.stock),
        () => act(() => game.stockSpa()), s.cash < prices.stock)
      const roles: [SpaRole, string, boolean][] = [
        ['technician', 'Technician', !!team.technicians.length], ['greeter', 'Greeter', team.greeter],
        ['cashier', 'Cashier', team.cashier],
      ]
      if (level >= 4) for (const [role, label, hired] of roles) {
        button(t(label) + (hired ? ' ✓' : ' · ' + coins(prices[role])), () => act(() => game.hireSpa(role)),
          hired || s.cash < prices[role])
      }
      if (team.manager) detail.textContent += ' · ' + t('Manager mode') + ' ✓'
      else if (canManage(team) && guest?.stage !== 'treatment') {
        button(t('Enable Manager mode'), () => {
          confirmDialog({ title: t('Enable Manager mode'), message: t('Let this team serve guests and restock supplies automatically?'), cancel: t('Back'), confirm: t('Enable Manager mode'), accept: () => act(() => game.manageSpa()) })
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
    } else if (menu === 'consult') {
      if (guest?.stage === 'waiting') {
        title.textContent = t('Order for {name}', { name: guest.name })
        if (perfume) {
          const order = perfumeStore?.orders.find(order => order.id === guest.id)
          if (order) detail.textContent = `${mixSummary(order.recipe)} · ${packagingSummary(packagingFor(guest.id))}`
        } else {
          const request = createTreatment(guest.id).request
          detail.textContent = [request.area,request.pressure,...request.strokes].map(key=>t(key)).join(' · ')
        }
        button(t('Take order'), () => {
          if (guestWithId(guest.id)?.stage !== 'waiting') return
          if (act(() => perfume ? game.beginPerfume(guest.id) : game.beginSpa())) show('shop')
        }, !perfume && !stock)
      } else title.textContent = t('No order here yet.')
      button(t('Back'), () => show('shop'))
    } else {
      const waiting = guest?.stage === 'waiting'
      const request = guest && t('Order for {name}', {name: guest.name})
      title.textContent = cleanup ? t('Finishing cleanup') : phase === 'closed' && !guest ? t('No more appointments today') :
        team.manager ? t('Manager mode') + (guest ? ' · ' + guest.name : '') :
        !guest ? (shop.nextArrival !== null ? t('Next guest at {time}', { time: clockText(shop.nextArrival) }) :
          t('No more appointments today')) :
        waiting ? (room.ready ? t('Meet {name}', {name:guest.name}) :
          t(perfume ? '{name} is browsing' : '{name} is coming in', {name:guest.name})) :
          request + (guest.bill ? ' · ' + '★'.repeat(guest.bill.stars) : '')
      const perfumeBill = perfume && guest ? perfumeStore?.orders.find(order=>order.id === guest.id)?.bill : null
      detail.textContent = stockText + ' · ' + (perfume && perfumeBill
        ? 'mix' in perfumeBill ? mixBlendSummary(perfumeBill.mix) : blendSummary(perfumeBill.blend) :
        t('Walk or tap a label, then tap again or press E.'))
      hud.task.textContent = title.textContent
    }
    if (focused) actions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
  }
  panel.oncancel = event => {
    event.preventDefault()
    if (host.busy()) return
    if (workSession) workSession.resume()
    else if (menu !== 'shop') show('shop')
    else show('menu')
  }
  document.body.append(panel)
  panel.showModal()
  panel.focus({ preventScroll: true })
  host.mount(panel, hud.needs)
  update()
  return {
    lot, update, stop: () => room.stop(), focusScene,
    get paused() { return menu !== 'shop' || !!workSession },
    dispose() {
      disposed = true
      workSession?.cleanup?.()
      workSession = undefined
      closeComputer?.()
      panel.close()
      panel.remove()
      room.dispose()
    },
  }
}
