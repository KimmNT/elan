import { WebGLRenderer } from 'three'
import type { Salon } from '../game/salon.ts'
import { clockMinutes, clockText } from '../game/clock.ts'
import { canManage } from '../game/team.ts'
import { servicePrices, spaStockPack, type SpaRole } from '../game/spa.ts'
import { t } from '../i18n/index.ts'
import { createSpaRoom } from '../spa/art.ts'
import { startTreatment } from '../spa/treatment.ts'
import { createPerfumeRoom } from '../perfume/art.ts'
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
        <h2 id="spa-name"></h2><span class="spa-time"></span><strong class="spa-wallet"></strong>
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
  outside.onclick = leave
  const room = (perfume ? createPerfumeRoom : createSpaRoom)(game.state.look ?? undefined)
  const renderer = new WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  scene.append(renderer.domElement)
  function draw() {
    const w = scene.clientWidth, h = scene.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    room.resize(w, h)
    renderer.render(room.scene, room.camera)
  }
  const observer = new ResizeObserver(draw)
  observer.observe(scene)
  let managing = false
  let treatment: (() => void) | undefined
  let last = ''
  let disposed = false
  function act(action: () => boolean, success = '') {
    if (disposed || !active()) return false
    const saved = action()
    result.textContent = saved ? success : t('Could not save. Check the shop and try again.')
    update()
    return saved
  }
  function serve(id: number) {
    const guest = game.state[service]?.guest
    if (!active() || guest?.id !== id || treatment) return
    if (guest.stage === 'waiting' && !act(() => perfume ? game.beginPerfume() : game.beginSpa())) return
    if (game.state[service]?.guest?.stage !== 'treatment') return
    floor.hidden = true
    work.hidden = false
    function resume() {
      treatment = undefined
      work.hidden = true
      floor.hidden = false
      update()
      actions.querySelector('button')?.focus()
    }
    function finish(action: () => boolean) {
      if (game.state[service]?.guest?.id === id) act(action)
      resume()
    }
    treatment = perfume
      ? startBlend(work, blend => finish(() => game.finishPerfume(blend)), resume, id)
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
  function toggle() {
    managing = !managing
    result.textContent = ''
    update()
    actions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
  }
  function update() {
    const s = game.state, shop = s[service]
    if (!shop || disposed) return
    const { guest, team, stock, level, reputation, receipts } = shop
    const now = clockText(clockMinutes(s))
    if (time.textContent !== now) time.textContent = now
    if (wallet.textContent !== coins(s.cash)) wallet.textContent = coins(s.cash)
    const key = [guest?.id, guest?.stage, shop.nextArrival, stock, level, reputation, receipts.length,
      team.manager, team.greeter, team.cashier, team.technicians.length, managing, s.phase, s.cash].join('/')
    if (last === key) return
    last = key
    const focused = actions.contains(document.activeElement)
    room.setStage(guest?.stage === 'treatment' ? 'service' : guest?.stage ?? 'idle', team.technicians.length > 0, guest?.name)
    draw()
    actions.replaceChildren()
    next.replaceChildren()
    const title = document.createElement('h3')
    const detail = document.createElement('div')
    next.append(title, detail)
    const progress = t('Level {level} · {reputation} reputation', { level, reputation })
    if (managing) {
      title.textContent = progress
      detail.textContent = t(perfume ? '{n} fragrance kits in stock' : '{n} treatments in stock', { n: stock }) + ' · ' +
        (level < 4 ? t('Hiring unlocks at shop level 4.') : t('Team'))
      button(t(perfume ? 'Buy {n} fragrance kits' : 'Buy oils for {n} treatments', { n: spaStockPack }) + ' · ' + coins(prices.stock),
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
      button(t('Back to shop'), toggle)
    } else {
      title.textContent = guest?.name ?? ''
      detail.textContent = progress + ' · ' + t(perfume ? '{n} fragrance kits in stock' : '{n} treatments in stock', { n: stock })
      if (guest?.bill && 'blend' in guest.bill) detail.textContent += ' · ' + blendSummary(guest.bill.blend)
      if (team.manager) {
        title.textContent = t('Manager mode') + (guest ? ' · ' + guest.name : '')
      } else if (guest?.bill) {
        title.textContent += ' · ' + '★'.repeat(guest.bill.stars)
        button(t('Collect payment') + ' · ' + coins(guest.bill.total),
          () => act(() => perfume ? game.collectPerfume() : game.collectSpa(), t('Paid by {name}', { name: guest.name })))
      } else if (guest) {
        const waiting = guest.stage === 'waiting'
        button(t(perfume ? (waiting ? 'Blend perfume' : 'Resume blend') : (waiting ? 'Start treatment' : 'Resume treatment')), () => serve(guest.id), waiting && !stock)
        if (waiting && !stock) title.textContent += ' · ' + t(perfume ? 'Buy fragrance kits to begin.' : 'Buy oils to begin.')
      } else {
        title.textContent = shop.nextArrival !== null ? t('Next guest at {time}', { time: clockText(shop.nextArrival) })
          : t('No more appointments today')
      }
      button(t('Supplies & team'), toggle)
    }
    if (focused) actions.querySelector<HTMLButtonElement>('button:enabled')?.focus()
  }
  panel.oncancel = event => {
    event.preventDefault()
    if (managing) toggle()
    else if (!treatment) leave()
  }
  document.body.append(panel)
  panel.showModal()
  update()
  return {
    lot, update,
    get paused() { return managing },
    dispose() {
      disposed = true
      observer.disconnect()
      treatment?.()
      panel.close()
      panel.remove()
      room.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
