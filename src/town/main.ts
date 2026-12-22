import {
  createElement, BookOpen, Brush, Coffee, KeyRound, Flower2, Landmark, Shirt, Sofa, Trees, Moon, Sun, Sparkles,
  UtensilsCrossed,
} from 'lucide'
import { defaultLook } from '../content/wardrobe.ts'
import { World } from '../world/scene.ts'
import { t, translatePage } from '../i18n/index.ts'
import { places, type Place } from './street.ts'
import { createMap } from './map.ts'
import { browserStore, savedLook, sharedStore } from '../storage/progress.ts'
import { Salon } from '../game/salon.ts'
import type { Store } from '../ui/shop.ts'
import { outing, type StoreVisit } from './visit.ts'
import { playHere } from '../ui/elsewhere.ts'
import { createInterior, type Interior, type Spot } from './interior.ts'
import { createTalk } from './talk.ts'
import { shopkeepers } from '../content/shopkeepers.ts'
import './town.css'

const find = <E extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<E>(selector)!
translatePage()
// Walking out of the game: the saved owner walks the street, shops in the stores and élan's door leads back in.
const params = new URLSearchParams(location.search)
const owner = params.get('from') === 'salon' ? savedLook(browserStore()) : null
// The town writes the salon's save too. Its writes are refused when another page saved since, and the town then
// reloads the save instead of writing its older copy over it.
const tracked = sharedStore(browserStore())
const stale = () => !!tracked?.stale
let game = owner ? new Salon(tracked) : null
let trip = game ? outing(game, params.has('report')) : null
// Another tab or window that opens élan's salon or town takes the salon over; this page then stops and waits.
let away = false
if (game)
  playHere(() => {
    away = true
    tracked?.close()
    closeStore()
    talk.hide()
    map?.room?.stop()
  })
/** Rewrite the town's own URL from `params`, so a reload keeps what it says (a report due, the store the owner is in). */
function writeParams() {
  const query = params.toString()
  history.replaceState(null, '', location.pathname + (query ? '?' + query : ''))
}
function refresh() {
  if (!game || away || !stale()) return
  // A store open on the old copy reopens on the new one, so a purchase the newer save refused is not shown as made.
  const store = shopping
  closeStore()
  game = new Salon(tracked)
  trip = outing(game, params.has('report'))
  if (store) openStore(store)
}
function showStatus() {
  if (!trip) return
  const [text, values] = trip.status()
  const line = t(text, values)
  const label = find('header span')
  if (label.textContent !== line) label.textContent = line
  find('header').classList.toggle('shift', game!.state.team.manager)
  // Keep a report that came due out here in the URL, so a reload of the town still opens it back in élan.
  if (trip.reportDue && !params.has('report')) {
    params.set('report', '')
    writeParams()
  }
  // Same return as élan's door, so a closing report already seen does not open again.
  const home = trip.home()
  if (find<HTMLAnchorElement>('header a').getAttribute('href') !== home) find<HTMLAnchorElement>('header a').href = home
}
// Clothes and hair bought and worn in the Fashion store change the saved look; the street and every store room
// then redraw the owner in it.
let shownLook = JSON.stringify(game?.state.look ?? null)
function dress() {
  const look = game?.state.look
  if (!look || !map) return
  const key = JSON.stringify(look)
  if (key === shownLook) return
  shownLook = key
  map.walk.dress(look)
  for (const room of Object.values(rooms)) room?.dress(look)
}
/** Save the shift the staff ran out here (Manager mode only). A newer save from another page refuses the write. */
function keep() {
  if (game?.state.team.manager && !away) game.save()
}
if (trip) {
  showStatus()
  // In Manager mode the staff keep working while the owner is out, at the same pace as inside.
  let last = performance.now()
  const run = (now: number) => {
    refresh()
    dress()
    // Talking to a shopkeeper or browsing their catalog pauses the shift; walking about the store does not.
    if (!away) trip!.tick(Math.max(0, Math.min(0.2, (now - last) / 1000)), talk.open || !!document.querySelector('iframe.store'))
    last = now
    showStatus()
    requestAnimationFrame(run)
  }
  requestAnimationFrame(run)
  addEventListener('pagehide', keep)
  // Back from the salon can restore this page from the browser's cache with an old copy of the save: start afresh.
  addEventListener('pageshow', e => {
    if (e.persisted) location.reload()
  })
}
const stores: Place[] = ['supply', 'fashion', 'decor']
let closeStore = () => false
let shopping: Store | null = null
function openStore(store: Store) {
  // One store at a time: the frame reads the single visit the town hands over.
  if (away || document.querySelector('iframe.store')) return
  refresh()
  shopping = store
  map.walk.stop()
  map.room?.stop()
  const frame = document.createElement('iframe')
  frame.className = 'store'
  frame.title = t(places[store].name)
  // Purchases save themselves, so closing the catalog only removes the frame. The town closes it silently when
  // the save changes or another tab takes over; the owner's own Back or Escape returns to the shopkeeper.
  const teardown = () => {
    if (!frame.isConnected) return false
    shopping = null
    frame.remove()
    ;(window as Window & { elanStore?: StoreVisit }).elanStore = undefined
    return true
  }
  const leave = () => {
    if (!teardown() || away) return
    if (inStore) talk.resume()
    else use.focus({ preventScroll: true })
  }
  closeStore = teardown
  ;(window as Window & { elanStore?: StoreVisit }).elanStore = { game: game!, store, leave }
  frame.src = './store.html'
  frame.onload = () => frame.contentWindow?.focus()
  document.body.append(frame)
}
// Inside a store: its room replaces the street, the owner walks up to the shopkeeper and talks before shopping.
let inStore: Store | null = null
const rooms: Partial<Record<Store, Interior>> = {}
const talk = createTalk(
  () => {
    talk.hide()
    if (inStore) openStore(inStore)
    roomPrompt(null)
  },
  () => {
    if (!inStore) return
    roomPrompt(map.room?.near ?? null)
    use.focus({ preventScroll: true })
  },
)
function enterStore(store: Store) {
  if (away || inStore) return
  refresh()
  inStore = store
  map.walk.stop()
  const room = (rooms[store] ??= createInterior(store, game?.state.look ?? owner ?? undefined, roomPrompt))
  map.enterRoom(room, roomAct, () => talk.open || !!shopping)
  // The map views, place pins and fast travel are for the street; a store visit is on foot.
  find('nav').hidden = true
  find('#pins').hidden = true
  hint.textContent = t(walkHint)
  params.set('at', store)
  writeParams()
  roomPrompt(room.near)
}
function leaveStore() {
  if (!inStore) return
  const store = inStore
  talk.hide()
  closeStore()
  inStore = null
  map.leaveRoom()
  map.walk.arrive(store)
  find('nav').hidden = false
  params.delete('at')
  writeParams()
  changeStyle('walk')
  use.focus({ preventScroll: true })
}
function roomAct(spot: Spot) {
  if (!inStore || away || talk.open || shopping) return
  if (spot === 'door') return leaveStore()
  map.room?.stop()
  talk.start(inStore, game!.state.trend)
  roomPrompt(null)
}
function roomPrompt(spot: Spot | null) {
  if (!inStore) return
  use.hidden = !spot || talk.open || !!shopping
  if (spot)
    find('#use span').textContent =
      spot === 'keeper' ? t('Talk to {name}', { name: shopkeepers[inStore].name }) : t('Back to the street')
}
const pins = {} as Record<Place, HTMLButtonElement>
const icons = {
  cityhall: Landmark, library: BookOpen, rentWest: KeyRound, restaurant: UtensilsCrossed, cafe: Coffee,
  salon: Flower2, shop: KeyRound, supply: Brush, fashion: Shirt, decor: Sofa, rentEast: KeyRound, park: Trees,
}
const card = find('section'),
  dialog = find<HTMLDialogElement>('dialog')
const time = find('button#time')
let current: Place | null = null,
  night = false,
  open = false
for (const key of Object.keys(places) as Place[]) {
  const pin = document.createElement('button')
  pin.id = key
  pin.append(createElement(icons[key]), key === 'salon' ? 'élan' : t(places[key].name))
  pin.onclick = () => travel(key)
  pins[key] = pin
  find('#pins').append(pin)
}

function action(text: string, run: () => void) {
  const button = document.createElement('button')
  button.textContent = t(text)
  button.onclick = run
  find('#actions').append(button)
}

function describe(title: string, copy: string) {
  find('h1').textContent = title === 'Lily' ? title : t(title)
  find('p').textContent = t(copy)
  find('#actions').replaceChildren()
}

type Mode = 'walk' | 'model' | 'paper'
let mode: Mode = 'walk'
const use = find<HTMLButtonElement>('#use')
const hint = find('#hint')
const controls = find('footer')
const walkHint = matchMedia('(pointer: coarse)').matches ? 'Tap the street to walk' : 'WASD or right-click to walk'
const actionLabels: Record<Place, string> = {
  cityhall: 'Visit City Hall',
  library: 'Visit the library',
  rentWest: 'View shop',
  restaurant: 'Look at the menu',
  salon: 'Enter élan',
  cafe: 'Talk to Lily',
  shop: 'View shop',
  supply: 'Visit the nail supply store',
  fashion: 'Visit the fashion store',
  decor: 'Visit the décor store',
  rentEast: 'View shop',
  park: 'Rest at the park',
}
// Buildings whose inside arrives later: what each is for, shown on its card for now.
const comingSoon: Partial<Record<Place, [string, string]>> = {
  cityhall: ['City Hall', 'Permits, leases and town news. Its doors open with élan’s story.'],
  library: ['Library', 'Quiet shelves and old town records. It opens with élan’s story.'],
  restaurant: ['Restaurant', 'Lunch and dinner for busy owners. Meals arrive when your owner gets hungry.'],
  // Seen only in the demo town: with a salon walked out of, these three open their store instead.
  supply: ['Nail supply', 'Polish, nail art and tools, 15% less than the salon computer. Walk out of your salon in élan to shop here.'],
  fashion: ['Fashion', 'Clothes, shoes and accessories from the wardrobe catalog. Walk out of your salon in élan to shop here.'],
  decor: ['Décor', 'Furniture, plants, pets and finishes for the salon. Walk out of your salon in élan to shop here.'],
  rentWest: ['Shop for rent', 'The shutters are down. One day its owner may move out, and élan could take the lease.'],
  rentEast: ['Shop for rent', 'The shutters are down. One day its owner may move out, and élan could take the lease.'],
}

function promptFor(key: Place | null) {
  if (inStore) return
  use.hidden = !key || mode !== 'walk'
  if (key) find('#use span').textContent = t(key === 'shop' && open ? 'Pedicure spa' : actionLabels[key])
}
function travel(key: Place) {
  map.walk.arrive(key)
  changeStyle('walk')
  use.focus({ preventScroll: true })
}

let room: World | undefined
function enterSalon() {
  map.interior(true)
  dialog.showModal()
  // A separate tour using the actual salon scene, with no shift or save attached.
  if (!room) {
    room = new World(find<HTMLCanvasElement>('#room'), () => {})
    room.sync({
      guests: [],
      stationCount: 1,
      technicians: [],
      greeter: false,
      cashier: false,
      cleaner: false,
      rightClick: true,
      decor: false,
      pets: ['cat'],
      look: defaultLook('female'),
    })
  }
  const hour = night ? 0.98 : 0.1
  let previous = performance.now()
  const draw = (now: number) => {
    if (!dialog.open) return
    room!.update(Math.min(0.08, (now - previous) / 1000), false, hour, false)
    previous = now
    frame = requestAnimationFrame(draw)
  }
  let frame = requestAnimationFrame(draw)
  dialog.onclose = () => {
    cancelAnimationFrame(frame)
    room!.update(0, true, hour, false)
    map.interior(false)
    use.focus({ preventScroll: true })
  }
}

function visit(key: Place | null) {
  if (key === 'salon') {
    if (!trip) return enterSalon()
    refresh()
    keep()
    return location.assign(trip!.home())
  }
  if (key && trip && stores.includes(key)) return enterStore(key as Store)
  current = key
  map.select(key)
  card.hidden = !key
  // Keep the card off the building: places right of the view's centre get it on the left.
  card.classList.toggle('opposite', !!key && key !== 'park' && places[key].x > map.focus)
  controls.hidden = !!key
  if (!key) {
    promptFor(map.walk.near)
    if (!use.hidden) use.focus({ preventScroll: true })
    return
  }
  const soon = comingSoon[key]
  if (soon) {
    describe(soon[0], soon[1])
  } else if (key === 'shop') {
    describe(
      open ? 'Pedicure spa' : 'Shop for rent',
      open
        ? 'A second élan on the river. This is a preview only.'
        : 'What if you opened a pedicure spa here? Try the storefront for free. Your save stays as it is.',
    )
    action(open ? 'Undo preview' : 'Preview spa', () => {
      open = !open
      map.preview(open)
      pins.shop.replaceChildren(createElement(open ? Sparkles : KeyRound), t(open ? 'Spa' : 'For rent'))
      visit('shop')
    })
  } else if (key === 'cafe') {
    describe('Lily at the café', '“My sister’s coming home tomorrow. Could you squeeze us both in before opening?”')
    const answer = (reply: string) => {
      describe('Lily', reply)
      action('Try another reply', () => visit('cafe'))
      find('#back').focus()
    }
    action('I’ll open early.', () => answer('“You’d do that for us? I’ll bring the coffee.”'))
    action('How about noon?', () => answer('“Her train leaves at one. Let me check if she can stay a little longer.”'))
  } else {
    describe('Riverside park', 'Lily left a note on the bench. “Look across the water when the lanterns come on.”')
    action(night ? 'See the morning' : 'Wait for dusk', toggleTime)
  }
  find('#back').focus({ preventScroll: true })
}
function toggleTime() {
  night = !night
  map.lighting(night)
  time.replaceChildren(createElement(night ? Sun : Moon), t(night ? 'Morning' : 'Dusk'))
  if (current === 'park') visit('park')
}
function changeStyle(next: Mode) {
  if (current) visit(null)
  mode = next
  map.style(next)
  for (const button of document.querySelectorAll('nav button'))
    button.setAttribute('aria-pressed', String(button.id === next))
  find('#pins').hidden = mode === 'walk'
  // Tall screens see only part of the street on the map, which pans with a sideways drag.
  const mapHint = innerWidth < innerHeight ? 'Drag along the street, then choose a place' : 'Choose a place to fast travel'
  hint.textContent = t(mode === 'walk' ? walkHint : mapHint)
  promptFor(map.walk.near)
}
const canvas = find<HTMLCanvasElement>('#street')
let map: ReturnType<typeof createMap>
if (!canvas.getContext('webgl2', { antialias: true })) {
  hint.textContent = t('This town preview needs WebGL 2.')
  find('#pins').hidden = true
  find('nav').hidden = true
  time.hidden = true
} else {
  await document.fonts.load('600 28px Fraunces').catch(() => {})
  setup()
}

function setup() {
  map = createMap(canvas, pins, visit, travel, promptFor, owner ?? undefined)
  // A reload while in a store starts on the pavement outside it.
  const at = params.get('at') as Store | null
  if (at && trip && stores.includes(at)) map.walk.arrive(at)
  if (params.has('at')) {
    params.delete('at')
    writeParams()
  }
  hint.textContent = t(walkHint)
  time.append(createElement(Moon), t('Dusk'))
  time.onclick = toggleTime
  find('#back').onclick = () => visit(null)
  for (const name of ['walk', 'model', 'paper'] as const) find('#' + name).onclick = () => changeStyle(name)
  use.onclick = () => {
    if (inStore) {
      const spot = map.room?.near
      if (spot) roomAct(spot)
    } else visit(map.walk.near)
  }
  window.addEventListener('blur', () => {
    map.walk.stop()
    map.room?.stop()
  })
  document.addEventListener('keyup', (e) => {
    map.walk.key(e.code, false)
    map.room?.key(e.code, false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    // In a store the keys walk the room; while talking or shopping they belong to the talk box or the catalog.
    if (inStore) {
      if (shopping || away) return
      // Escape ends a conversation even when focus has moved off the talk box (to Dusk, say).
      if (talk.open) {
        if (e.code === 'Escape') talk.close()
        return
      }
      if (e.code === 'Escape') return map.room?.stop()
      if (e.repeat) return
      const spot = map.room?.near
      if (e.code === 'KeyE' && spot) return roomAct(spot)
      if (map.room?.key(e.code, true)) e.preventDefault()
      return
    }
    if (dialog.open) {
      if (e.code === 'KeyE' && !e.repeat) dialog.close()
      return
    }
    if (e.code === 'Escape') {
      if (current) visit(null)
      else if (mode !== 'walk') changeStyle('walk')
      else map.walk.stop()
      return
    }
    if (current || e.repeat) return
    if (e.code === 'KeyM') return changeStyle(mode === 'walk' ? 'model' : 'walk')
    if (mode !== 'walk') return
    if (e.code === 'KeyE' && map.walk.near) return visit(map.walk.near)
    if (map.walk.key(e.code, true)) e.preventDefault()
  })
}
