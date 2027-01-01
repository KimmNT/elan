import {
  createElement, BookOpen, Brush, Coffee, Dumbbell, KeyRound, Flower2, House, Landmark, Shirt, Sofa, Trees, Moon, Sun,
  Sparkles, Sunrise, UtensilsCrossed, X, Coins, Settings, Receipt,
} from 'lucide'
import { bindSettings, movementKey, settingsBody, type SettingsHost } from '../ui/settings.ts'
import { hours, isOpen, opensAt, type HoursPlace } from '../content/hours.ts'
import { clockMinutes, clockText, warning } from '../game/clock.ts'
import { shiftPreference } from '../game/shift-preference.ts'
import { reportBody } from '../ui/report.ts'
import { allStoresClosed } from '../game/spa.ts'
import { cutoff, showRetry, sleeper, type BedtimeCheck } from '../ui/bedtime.ts'
import { defaultLook } from '../content/wardrobe.ts'
import type { Pet } from '../content/home.ts'
import { World } from '../world/scene.ts'
import { t, translatePage } from '../i18n/index.ts'
import { places, type Place } from './street.ts'
import { createMap } from './map.ts'
import { townDecorations } from './events/settings.ts'
import { browserStore, savedLook, sharedStore } from '../storage/progress.ts'
import { Salon } from '../game/salon.ts'
import type { Store } from '../ui/shop.ts'
import { outing, wakingLoan, type HomeVisit, type StoreVisit } from './visit.ts'
import { playHere } from '../ui/elsewhere.ts'
import { createPlayer } from '../audio/player.ts'
import { spotLevel, spots } from '../content/sound.ts'
import { stops, isRentalLot, rentalLots, type RentalLot, type RentalBusiness } from './layout.ts'
import { createInterior, type Interior, type Room, type Spot } from './interior.ts'
import { createTalk, hostOf } from './talk.ts'
import { createMenu } from './menu.ts'
import { lilyInSalon, lily } from '../content/food-hosts.ts'
import { unhappy, walkFactor, type FoodPlace } from '../content/food.ts'
import { createBag } from '../ui/bag.ts'
import { createWorkout } from '../ui/workout.ts'
import { createStudy } from './study.ts'
import { showLease } from './lease.ts'
import { visitBusiness } from './rental-visit.ts'
import { canTrain, coach, stations, topStrength, type Station } from '../content/gym.ts'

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
let trip = game ? outing(game) : null
// Waking (`at=home&wake`): from the first frame until the morning card clears, the clock stands at 07:00 and the
// owner cannot move, open the bag or use anything. Set here, before the street is built and the URL is cleaned.
let dawn = !!trip && params.get('at') === 'home' && params.has('wake')
/**
 * While a card covers the page, nothing under it takes focus or a click (Tab then Enter would otherwise still follow
 * the header link or press the bed button): every part of the page but the cards is inert.
 */
function holdPage(on: boolean) {
  for (const part of document.body.children) if (part.id !== 'bedtime') (part as HTMLElement).inert = on
}
if (dawn) holdPage(true)
// Another tab or window that opens élan's salon or town takes the salon over; this page then stops and waits.
let away = false
let lease: (() => void) | null = null
let business: ReturnType<typeof visitBusiness> | null = null
// Phase 4's stats bar and bag (only when the owner walked out of a salon). It reads `game` afresh on every use.
let bag: ReturnType<typeof createBag> | null = null
/** Another page took the salon: stop everything here (its notice comes with the storage event). */
function lose() {
  away = true
  closeShop()
  bag?.close()
  tracked?.close()
  study.close()
  closeStore()
  menu.hide()
  talk.hide()
  workout.cancel()
  if (settingsPanel.open) settingsPanel.close()
  map?.room?.stop()
  sound?.stop()
}
const claim = game && playHere(lose)
// One station for the whole trip, with separate room sounds. The standalone demo is silent.
// It starts on the street; a reload inside a room switches it there as the room opens (enterStore).
const sound = game ? createPlayer('street', {
  owns: () => !away && !!claim?.stillHere(),
  season: () => game?.state.season ?? '',
  musicBox: () => !!game?.state.musicBox,
}) : null
/** The park, City Hall and the Library grow louder as the owner walks near them on the street. */
let heard = 0
function listen(now: number) {
  // The frame loop starts before setup() builds the map (it waits for the fonts).
  if (!sound || !map || inStore || now - heard < 200) return
  heard = now
  const at = map.walk.position
  sound.setSpots(Object.fromEntries(spots.map(s => [s, spotLevel(Math.hypot(at.x - stops[s].x, at.z - stops[s].z))])))
}
/** Rewrite the town's own URL from `params`, so a reload keeps what it says (a report due, the store the owner is in). */
function writeParams() {
  const query = params.toString()
  history.replaceState(null, '', location.pathname + (query ? '?' + query : ''))
}
function refresh() {
  if (!game || away || !stale()) return
  // Another page saved during the walk home, the fade or Retry: that sequence belongs to the old copy. Start over from
  // the save (a page that loads at midnight goes to bed again), never carry the walk onto the new copy.
  if (bedtime) {
    // A changed save can come with another page's claim whose storage event has not arrived yet: that page owns the
    // day now, so stop here without navigating (a reload would claim the salon back from it).
    if (!check.stillHere()) return lose()
    // Same claim: reload once, and let nothing tick or save while it loads.
    bedtime = 'sleeping'
    return location.reload()
  }
  // A workout belongs to the old copy: end it before the game is swapped, so its result can never reach the new one.
  const training = workout.open || study.open
  closeShop()
  study.close()
  workout.cancel()
  if (settingsPanel.open && settingsPanel.querySelector('.day-money')) settingsPanel.close()
  // A store open on the old copy reopens on the new one, so a purchase the newer save refused is not shown as made.
  const store = shopping
  closeStore()
  // The bag and a menu showed the old copy's items and coins: close them, so nothing chosen there acts on the newer
  // save. A menu returns the owner to the host, who can open it again on the new copy.
  bag?.close()
  const browsing = menu.open
  menu.hide()
  game = new Salon(tracked)
  trip = outing(game)
  if (map) updateShop()
  sound?.refresh() // the music box comes from the new copy
  // A store reopens on the new copy; the home frame (wardrobe, last night's report) just closes.
  if (store && store !== 'home') openStore(store)
  else if (browsing && inStore) talk.resume()
  else if (training) {
    // The cancelled panel held focus: give it back to the prompt, as closing the panel does.
    roomPrompt(map?.room?.near ?? null)
    use.focus({ preventScroll: true })
  }
}
// The town header is a second way back to the salon. Only pass sound to this tab.
if (trip) find<HTMLAnchorElement>('header a').addEventListener('click', event => {
  if (bedLocked() || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  sound?.prepareTravel()
})
function showStatus() {
  if (!trip) return
  const [text, values] = trip.status()
  const line = t(text, values)
  const label = find('header span')
  if (label.textContent !== line) label.textContent = line
  // The shift runs on while the owner is out, so its line always shows (as a pill below the header on narrow screens).
  find('header').classList.add('shift')
  // At 00:00 the wordmark must not skip the walk home to sleep in the salon: with no href it takes no click or Enter
  // and leaves the tab order.
  const link = find<HTMLAnchorElement>('header a')
  const home = bedLocked() ? null : trip.home()
  if (link.getAttribute('href') !== home) {
    if (home) link.href = home
    else link.removeAttribute('href')
    link.toggleAttribute('aria-disabled', !home)
  }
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
// Every pet the owner has follows them on the street and into each room, Ginger first (the demo street keeps its
// cat). A pet bought in the Décor store joins the line straight away.
const ownedPets = (): Pet[] => (game ? (Object.keys(game.state.petNames) as Pet[]) : ['cat'])
let shownPets = ''
function petLine() {
  if (!map) return
  const pets = ownedPets()
  if (pets.join() === shownPets) return
  shownPets = pets.join()
  map.walk.setPets(pets)
  for (const room of Object.values(rooms)) room?.setPets(pets)
}
/**
 * Walking costs Stamina: charge what the owner walked on the street and in the rooms since the last frame. Then,
 * hungry, thirsty or tired, the owner walks slower and frowns on the street and in every room (cheap to repeat).
 */
function needs() {
  if (!game || !map) return
  let metres = map.walk.takeWalked()
  for (const room of Object.values(rooms)) metres += room?.takeWalked() ?? 0
  // A page that lost the salon to another tab changes nothing in it.
  if (!away) game.walk(metres)
  const pace = walkFactor(game.state), sad = unhappy(game.state)
  map.walk.needs(pace, sad)
  for (const room of Object.values(rooms)) room?.needs(pace, sad)
}
/** Save the shift that ran on while the owner was out. A newer save from another page refuses the write. */
function keep() {
  if (game && !away) game.save()
}
/** A short note in the footer (a closed door, the bed refusing, the 23:30 warning), read out by screen readers. */
let sayTimer = 0
function say(text: string) {
  const hintLine = find('#hint')
  const before = hintLine.textContent
  hintLine.setAttribute('aria-live', 'polite')
  hintLine.textContent = text
  clearTimeout(sayTimer)
  sayTimer = window.setTimeout(() => {
    if (hintLine.textContent === text) hintLine.textContent = before
  }, 4000)
}

// Bedtime: the bed at home ends the day once élan has closed; at 00:00 the owner goes home to bed from anywhere.
// `bedtime` is set from the first step until the page leaves for the waking URL, and freezes every other action.
let bedtime: 'bed' | 'cutoff' | 'walking' | 'fading' | 'sleeping' | null = null
/** 00:00 locks play at once, even while the street is still being built and the walk home has not started. */
const bedLocked = () => dawn || !!bedtime || !!game?.bedtimeDue
let walkStarted = 0
const check: BedtimeCheck = { stillHere: () => claim?.stillHere() ?? false, day: 0, stale }
// The 23:30 warning shows once a day; a page loaded past it does not repeat it.
let warned = game && clockMinutes(game.state) >= warning ? game.state.day : 0
function bedClock() {
  // At 00:00 nothing in the bag may be used or dropped, even before the walk can start (the bag is bound before the
  // fonts load, the street after).
  if (game!.bedtimeDue && !bedtime) bag?.close()
  // The frame loop starts while fonts load and before setup() builds the street: wait for it, so a midnight save
  // still walks home (street keys and clicks are bound by setup). Without WebGL 2 no street comes.
  if (!map && !noStreet) return
  const s = game!.state
  if (!bedtime && clockMinutes(s) >= warning && warned !== s.day && !game!.bedtimeDue) {
    warned = s.day
    // A place card hides the footer that carries the warning.
    if (current) visit(null)
    say(t('It’s getting late. Head home before midnight.'))
  }
  if (game!.bedtimeDue && !bedtime) goToBed()
  // The walk ends at the townhouse door; a walk held up for 40 s (blocked, or a hidden tab) goes to bed anyway.
  if (bedtime === 'walking' && (map.walk.near === 'home' || performance.now() - walkStarted > 40000)) fade()
}
/** 00:00: save the cutoff, then walk home (on the street), fade (in a store or the restaurant or café) or sleep (at home). */
function goToBed() {
  bedtime = 'cutoff'
  check.day = game!.state.day
  const gate = cutoff(game!, check)
  // Another page took the salon: its notice shows, and this page stays behind it.
  if (gate === 'lost') return
  // The save moved on with the claim still here: read it again, and start over next frame if it is still midnight.
  if (gate === 'stale') {
    bedtime = null
    refresh()
    return
  }
  if (gate === 'unsaved') return showRetry(goToBed)
  const fromBusiness = !!business
  closeShop()
  bag?.close()
  closeStore()
  menu.hide()
  talk.hide()
  workout.cancel()
  if (dialog.open) dialog.close()
  study.close()
  if (settingsPanel.open) settingsPanel.close()
  use.hidden = true
  // Without WebGL 2 there is no street to walk: fade to bed at once (bedClock waits for the street otherwise).
  if (!map) return fade()
  map.lock(true)
  if (inStore || fromBusiness) return fade()
  // visit() is refused from here on, so close a place card directly.
  current = null
  card.hidden = true
  controls.hidden = false
  changeStyle('walk')
  map.select(null)
  map.walk.stop()
  if (map.walk.near === 'home') return fade()
  bedtime = 'walking'
  walkStarted = performance.now()
  say(t('Time for bed'))
  map.walk.approach('home')
}
/** A full-screen card over the town: the night one as the owner goes to sleep, the morning one as they wake. */
function dayCard(morning: boolean, icon: typeof Moon, title: string, note: string) {
  const overlay = document.createElement('div')
  overlay.id = 'bedtime'
  overlay.classList.toggle('morning', morning)
  overlay.setAttribute('role', 'status')
  const sub = document.createElement('small')
  sub.textContent = note
  overlay.append(createElement(icon), title, sub)
  document.body.append(overlay)
  return overlay
}
/**
 * Every way into bed ends here: the night card fades in ("Good night" from the bed, "Time for bed" at midnight), then
 * the owner sleeps. The waking page starts on the same dark card, so the two pages read as one animation.
 */
function fade(title = t('Time for bed'), note = t('Midnight · élan is closed')) {
  bedtime = 'fading'
  // The page leaves for the waking URL next; a Retry box (a failed save) is added after this, so it stays usable.
  holdPage(true)
  const overlay = dayCard(false, Moon, title, note)
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 160 : 1350
  overlay.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], duration).onfinish = sleepNow
}
/**
 * Waking: last night's dark card gives way to "Day N · Good morning", which fades into the bedroom. A loan élan took
 * at bedtime is the only news (there is no morning summary; the bills were on the closing report in the salon).
 */
function wakeUp() {
  map?.lock(true)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const morning = dayCard(true, Sunrise, t('Day {n}', { n: game!.state.day }), t('Good morning'))
  const night = dayCard(false, Moon, '', '')
  night.replaceChildren()
  night.animate([{ opacity: 1 }, { opacity: 0 }], reduce ? 120 : 700).onfinish = () => night.remove()
  const shown = morning.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], reduce ? 400 : 2600)
  shown.onfinish = () => {
    morning.remove()
    dawn = false
    holdPage(false)
    map?.lock(false)
    loanNote()
  }
}
/**
 * A bedtime loan élan has not told the owner about yet: a note above the footer that wraps on a phone and stays at
 * short heights (where the footer hint is hidden), until it is closed. It comes from the save, not the waking URL,
 * so a reload during the morning card still shows it. It counts as seen only once it is on screen, in a visible tab,
 * on this page's own, current copy of the same day.
 */
function loanNote() {
  if (!game || away || bedtime || dawn || find('#loan-note')) return
  const loan = wakingLoan(game.state)
  if (!loan) return
  const day = game.state.day
  const note = document.createElement('aside')
  note.id = 'loan-note'
  note.setAttribute('role', 'status')
  const text = document.createElement('p')
  text.textContent = t('élan borrowed {n} coins last night to pay the bills. Repay it from Bills in the salon.', { n: loan })
  const close = document.createElement('button')
  close.type = 'button'
  close.setAttribute('aria-label', t('Close'))
  close.append(createElement(X))
  note.append(text, close)
  document.body.append(note)
  // Always just above the footer, whose height changes with the width (it wraps on a phone) and with its button.
  const footer = find('footer')
  const place = () => { note.style.bottom = `${Math.max(12, innerHeight - footer.getBoundingClientRect().top + 10)}px` }
  const watch = new ResizeObserver(place)
  watch.observe(footer)
  addEventListener('resize', place)
  place()
  close.onclick = () => {
    watch.disconnect()
    removeEventListener('resize', place)
    note.remove()
  }
  const seen = () => {
    if (document.hidden) return
    document.removeEventListener('visibilitychange', seen)
    if (!note.isConnected || !game || away || bedtime || stale() || !claim?.stillHere()) return
    if (game.state.day !== day || wakingLoan(game.state) !== loan) return
    game.readReport()
  }
  document.addEventListener('visibilitychange', seen)
  // Two frames: the note has been laid out and painted before it is marked as read.
  requestAnimationFrame(() => requestAnimationFrame(seen))
}
/**
 * End the day (bills, loans, report) in one write, then wake at home on the next morning. From here on `bedtime` is
 * 'sleeping': the frame loop stops, and the runner commits once (a failed write waits for the player's Retry).
 */
const sleep = sleeper(() => game!, check, {
  wake: () => {
    sound?.prepareTravel()
    location.assign('./town.html?from=salon&at=home&wake')
  },
  retry: showRetry,
  reload: () => location.reload(),
})
function sleepNow() {
  if (away) return
  bedtime = 'sleeping'
  sleep()
}
/** The bed: works once élan has closed for the night. */
function bed() {
  const can = game!.canSleep()
  if (can === 'open') return say(t(game!.state.phase === 'closed' ? 'Another shop is still open' : 'élan is still open'))
  if (can === 'morning') return say(t('You’ve just woken up'))
  bedtime = 'bed'
  check.day = game!.state.day
  map.lock(true)
  map.room?.stop()
  use.hidden = true
  fade(t('Good night'), t('élan is closed for the night'))
}
function openReport(trigger: HTMLButtonElement) {
  if (!game || !canOpenPanel() || stale() || !claim?.stillHere()) return
  const s = game.state
  const closed = allStoresClosed(s)
  if (closed) game.readReport()
  openPanel(trigger, t('Day {n}', { n: s.day }),
    t(closed ? 'Closing report' : 'Today so far'), reportBody(s))
}

if (trip) {
  showStatus()
  // In Manager mode the staff keep working while the owner is out, at the same pace as inside.
  let last = performance.now()
  let doorNote = ''
  const needsBar = document.createElement('div')
  needsBar.id = 'needs'
  find('header').after(needsBar)
  bag = createBag({
    bar: needsBar,
    game: () => (away ? null : game),
    // Going to bed (the walk home included): no bag, so nothing in it can stop the walk or be used at 00:00.
    allowed: () => !away && !dawn && !bedLocked() && !roomBusy() && (business ? !business.paused : !current && !dialog.open && mode === 'walk'),
    release: () => {
      map?.walk.stop()
      map?.room?.stop()
      business?.stop()
    },
  })
  // élan's coins, beside the bag: the salon keeps earning (and the owner spends) while out, so the number follows the
  // save every frame. A coin icon and a number on the bar; the words are in the label.
  const purse = document.createElement('span')
  purse.className = 'purse'
  purse.setAttribute('role', 'img')
  const purseN = document.createElement('span')
  const purseGain = document.createElement('span')
  purseGain.className = 'purse-gain'
  purseGain.setAttribute('aria-hidden', 'true')
  purse.append(createElement(Coins), purseN, purseGain)
  const reportButton = document.createElement('button')
  reportButton.type = 'button'
  reportButton.className = 'town-bills'
  reportButton.setAttribute('aria-haspopup', 'dialog')
  reportButton.append(createElement(Receipt), t('Bills & report'))
  reportButton.onclick = () => openReport(reportButton)
  needsBar.querySelector('.needs')!.append(purse, reportButton)
  let purseShown: number | null = null
  let purseGame = game
  let gainTimer = 0
  function drawPurse() {
    const cash = !game || away ? null : game.state.cash
    const sameCopy = game === purseGame
    purseGame = game
    if (cash === purseShown) return
    // A rise on the same copy is business (a guest paid at the register): show it for a moment beside the number.
    // A newer save read from another page just shows its number.
    if (sameCopy && cash !== null && purseShown !== null && cash > purseShown) {
      purseGain.textContent = `+${cash - purseShown}`
      purse.classList.remove('gained')
      void purse.offsetWidth
      purse.classList.add('gained')
      clearTimeout(gainTimer)
      gainTimer = window.setTimeout(() => purse.classList.remove('gained'), 1600)
    }
    purseShown = cash
    purse.hidden = cash === null
    if (cash === null) return
    purseN.textContent = String(cash)
    const label = t('{n} coins', { n: cash })
    purse.setAttribute('aria-label', label)
    purse.title = label
  }
  // Time in a hidden tab is not shift time, as in the salon: start counting afresh when the tab comes back.
  document.addEventListener('visibilitychange', () => { last = performance.now() })
  const run = (now: number) => {
    // Asleep (the write is done and the waking page is loading, or Retry is up): nothing more ticks or saves here.
    if (bedtime === 'sleeping') return
    refresh()
    // A rental has its own scene and HUD. Catch the covered town up when the owner returns.
    if (!business) {
      dress()
      petLine()
      syncLight()
      needs()
      seatLily()
      listen(now)
    }
    bag?.update()
    // Talking to a host, studying, applying for a permit, shopping or doing a gym workout pauses the
    // shift; walking about the room does not. A frame delivered while the tab is hidden is not shift time either.
    // Nor are the night card (the owner sleeps at the minute they lay down) and the morning card (07:00 holds).
    const carded = dawn || bedtime === 'bed' || bedtime === 'fading'
    if (!away && !document.hidden && !carded) {
      const paused = roomBusy() || business?.paused || !!document.querySelector('iframe.store')
      trip!.tick(Math.max(0, Math.min(0.2, (now - last) / 1000)), paused, shiftPreference.get())
    }
    last = now
    if (business) business.update()
    else {
      drawPurse()
      showStatus()
      // A door that opens or closes while the owner stands at it changes its button.
      const note = map?.walk.near ? closedNote(map.walk.near) : ''
      if (note !== doorNote) {
        doorNote = note
        promptFor(map.walk.near)
      }
    }
    if (game && !away) bedClock()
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
let shopping: Store | 'home' | null = null
/** At home: the wardrobe, in a frame like a store's catalog. */
function openHome() {
  if (away || bedtime || !game || document.querySelector('iframe.store')) return
  refresh()
  shopping = 'home'
  map.room?.stop()
  const frame = document.createElement('iframe')
  frame.className = 'store'
  frame.title = t('Wardrobe')
  const teardown = () => {
    if (!frame.isConnected) return false
    shopping = null
    frame.remove()
    ;(window as Window & { elanHome?: HomeVisit }).elanHome = undefined
    return true
  }
  closeStore = teardown
  ;(window as Window & { elanHome?: HomeVisit }).elanHome = {
    game,
    leave: () => {
      if (!teardown() || away) return
      dress()
      roomPrompt(map.room?.near ?? null)
      use.focus({ preventScroll: true })
    },
  }
  frame.src = './wardrobe.html'
  frame.onload = () => frame.contentWindow?.focus()
  document.body.append(frame)
}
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
  ;(window as Window & { elanStore?: StoreVisit }).elanStore = { game: game!, store, leave, check: { stillHere: check.stillHere, stale, bought: () => sound?.refresh() } }
  frame.src = './store.html'
  frame.onload = () => frame.contentWindow?.focus()
  document.body.append(frame)
}
// Inside a room: it replaces the street, the owner walks up to the host and talks before shopping. The restaurant and
// the café open in the demo town too (their menu read-only there); the three stores need a salon walked out of.
const foodRooms: Place[] = ['restaurant', 'cafe']
const isCivic = (key: Place): key is 'library' | 'cityhall' => key === 'library' || key === 'cityhall'
function canEnter(key: Place): key is Room {
  return isCivic(key) || foodRooms.includes(key) || (!!trip && (stores.includes(key) || key === 'home' || key === 'gym'))
}
const study = createStudy()
const roomBusy = () => talk.open || menu.open || workout.open || study.open || settingsPanel.open || !!shopping || !!lease
const isFoodRoom = (room: Room): room is FoodPlace => room === 'restaurant' || room === 'cafe'
let inStore: Room | null = null
const rooms: Partial<Record<Room, Interior>> = {}
const talk = createTalk(
  () => {
    talk.hide()
    if (inStore && isFoodRoom(inStore)) menu.show(inStore)
    else if (inStore && !isCivic(inStore) && inStore !== 'home' && inStore !== 'gym') openStore(inStore)
    roomPrompt(null)
  },
  () => {
    if (!inStore) return
    roomPrompt(map.room?.near ?? null)
    use.focus({ preventScroll: true })
  },
)
// Back from a menu (the owner's own Back or Escape) the host speaks again.
const menu = createMenu(
  () => (away ? null : game),
  () => {
    if (inStore) talk.resume()
  },
)
/**
 * The gym's workout panel. A game belongs to the salon copy and day it started on: a refreshed game, another tab's
 * claim, a newer save or midnight means its result is not this page's to save (`train` returns null).
 */
let attempt: { game: Salon; day: number } | null = null
const workout = createWorkout({
  check: () => {
    if (!game || away || bedLocked() || inStore !== 'gym') return 'late'
    // Charge the metres walked since the last frame first, so a 25 shown on the ring is the 25 the rule reads.
    needs()
    const can = canTrain(game.state)
    return can === 'ok' ? null : can
  },
  begun: () => {
    attempt = game ? { game, day: game.state.day } : null
  },
  train: result => {
    const mine = attempt
    attempt = null
    if (!game || !mine || away || bedLocked() || mine.game !== game || mine.day !== game.state.day) return null
    if (!check.stillHere() || stale()) return null
    const before = game.state.strength
    const status = game.train(result)
    const strength = game.state.strength
    return { status, strength, levelled: status === 'trained' && strength > before, top: strength >= topStrength && strength > before }
  },
  strength: () => game?.state.strength ?? 1,
  onClose: () => {
    attempt = null
    if (!inStore) return
    roomPrompt(map.room?.near ?? null)
    use.focus({ preventScroll: true })
  },
})
/** Lily sits in the café unless she is one of the salon's current guests; she leaves a talk if she is called away. */
function seatLily() {
  const here = !lilyInSalon(game?.state.guests ?? [])
  rooms.cafe?.guest(here)
  if (!here && talk.withLily) talk.close()
}
function enterStore(store: Room, at: 'door' | 'bed' = 'door') {
  if (away || inStore || bedtime) return
  refresh()
  inStore = store
  sound?.setPlace(store)
  map.walk.stop()
  const room = (rooms[store] ??=createInterior(store, game?.state.look ?? owner ?? undefined, roomPrompt))
  room.setPets(ownedPets())
  seatLily()
  map.enterRoom(room, roomAct, () => roomBusy() || !!bedtime, at)
  // The map views, place pins and fast travel are for the street; a store visit is on foot.
  find('nav').hidden = true
  find('#pins').hidden = true
  hint.textContent = t(roomHint)
  params.set('at', store)
  writeParams()
  roomPrompt(room.near)
}
function leaveStore() {
  if (!inStore) return
  const store = inStore
  talk.hide()
  menu.hide()
  workout.cancel()
  study.close()
  closeStore()
  inStore = null
  sound?.setPlace('street')
  map.leaveRoom()
  map.walk.arrive(store)
  find('nav').hidden = false
  params.delete('at')
  writeParams()
  changeStyle('walk')
  use.focus({ preventScroll: true })
}
function roomAct(spot: Spot) {
  if (!inStore || away || roomBusy() || bedtime) return
  if (spot === 'door') return leaveStore()
  if (isCivic(inStore)) {
    if (spot !== 'keeper') return
    map.room?.stop()
    const place = inStore
    if (!game) {
      const copy = place === 'library'
        ? t('Walk outside from your salon to study perfumery or massage at the Library.')
        : t('Pass three Library lessons for each business, then apply for its permit.')
      return openPanel(use, 'élan', t(places[place].name), '<p>' + copy + '</p><a href="./game.html">' + t('Enter élan') + '</a>')
    }
    needs()
    const ownerGame = game, day = game.state.day
    study.show(place, game, () => game === ownerGame && game.state.day === day && inStore === place &&
      !away && !bedLocked() && check.stillHere() && !stale())
    return
  }
  // The gym: a station opens its game's card (the owner stands at it); the coach only greets. No host, no catalog.
  if (inStore === 'gym') {
    if (isStation(spot)) {
      // Only an owner standing at the station opens its card: `train` puts them on it, or refuses when they are not near.
      if (map.room?.train(spot)) workout.start(spot)
    } else if (spot === 'keeper') {
      map.room?.stop()
      talk.coach()
    }
    return roomPrompt(null)
  }
  // Home: the bed, the sofa and the wardrobe; there is no host to talk to.
  if (spot === 'bed') return bed()
  if (spot === 'sofa') {
    if (map.room?.sit()) use.hidden = true
    return
  }
  if (spot === 'wardrobe') {
    map.room?.stop()
    roomPrompt(null)
    return openHome()
  }
  if (inStore === 'home') return
  map.room?.stop()
  // The demo town has no salon, so the hosts' talk uses no salon state there.
  if (spot === 'lily') talk.lily()
  else talk.start(inStore, game?.state.trend ?? '')
  roomPrompt(null)
}
const spotLabels: Partial<Record<Spot, string>> = {
  door: 'Back to the street',
  bed: 'Go to bed',
  sofa: 'Sit on the sofa',
  wardrobe: 'Open the wardrobe',
  bench: 'Use the weight bench',
  rope: 'Use the jump rope',
  bag: 'Use the punching bag',
}
const isStation = (spot: Spot): spot is Station => (stations as Spot[]).includes(spot)
function roomPrompt(spot: Spot | null) {
  if (!inStore) return
  use.hidden = !spot || away || roomBusy() || !!bedtime
  if (!spot) return
  if (spot === 'keeper' && isCivic(inStore)) {
    find('#use span').textContent = inStore === 'library' ? t('Study a service') : t('Business permits')
    return
  }
  const label = spotLabels[spot]
  const host = () => (spot === 'lily' ? lily.name : inStore === 'gym' ? coach.name : hostOf(inStore as Exclude<Room, 'home' | 'gym'>).name)
  find('#use span').textContent = label ? t(label) : t('Talk to {name}', { name: t(host()) })
}
const pins = {} as Record<Place, HTMLButtonElement>
const icons = {
  cityhall: Landmark, library: BookOpen, rentBack: KeyRound, rentNorth: KeyRound, restaurant: UtensilsCrossed,
  cafe: Coffee, salon: Flower2, shop: KeyRound, supply: Brush, fashion: Shirt, decor: Sofa, rentEast: KeyRound,
  park: Trees, home: House, gym: Dumbbell, rentLaneWest: KeyRound,
} satisfies Record<Place, unknown>
const card = find('section'),
  dialog = find<HTMLDialogElement>('dialog')
const time = find('button#time')
// The game's settings, from the gear in the same top-right corner as the salon's.
const settingsButton = find<HTMLButtonElement>('button#settings'),
  settingsPanel = find<HTMLDialogElement>('#settings-panel')
settingsButton.append(createElement(Settings))
const decorations = townDecorations(look => map?.setLook(look))
const settingsHost: SettingsHost = {
  townDecorations: decorations.control,
  radio: sound?.radio,
  season: () => game?.state.season ?? '',
  musicBox: () => !!game?.state.musicBox,
  movement(mouse) {
    try {
      if (mouse !== undefined) localStorage.setItem(movementKey, mouse ? 'mouse' : 'keys')
      return localStorage.getItem(movementKey) === 'mouse'
    } catch {
      return !!mouse
    }
  },
  touch: matchMedia('(pointer: coarse)').matches,
  town: true,
  // Never in the middle of going to bed (the cutoff saved already, the panel is closed then anyway).
  save: () => {
    if (!away && !bedtime) game?.save()
  },
}
// Both panels pause the clock and release movement inputs until dismissed.
let panelTrigger = settingsButton
function openPanel(trigger: HTMLButtonElement, label: string, title: string, body: string, settings = trigger === settingsButton) {
  panelTrigger = trigger
  map?.walk.stop()
  map?.room?.stop()
  settingsPanel.innerHTML = '<div class="label">' + label + '</div><h1 id="settings-title">' + title + '</h1>' +
    body + '<div class="settings-actions"><button class="primary" type="button">' + t('Resume') + '</button></div>'
  if (settings) bindSettings(settingsPanel, settingsHost)
  settingsPanel.querySelector<HTMLButtonElement>('.settings-actions button')!.onclick = () => settingsPanel.close()
  settingsPanel.showModal()
  settingsPanel.scrollTop = 0
}
// Not while going to bed or on the morning card (they hold the screen), nor over a talk, a store menu, a workout or a
// catalog: those keep their own focus, so finish or close them first.
const canOpenPanel = () => !bedLocked() && !away && !roomBusy()
settingsButton.onclick = () => {
  if (canOpenPanel()) openPanel(settingsButton, 'élan', t('Settings'), settingsBody(settingsHost))
}
settingsPanel.onclose = () => {
  if (business) business.focusScene()
  else panelTrigger.focus()
  // The E prompt was hidden while the panel showed; show it again for whatever the owner stands at.
  if (inStore) roomPrompt(map?.room?.near ?? null)
}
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
  find('h1').textContent = t(title)
  find('p').textContent = t(copy)
  find('#actions').replaceChildren()
}

type Mode = 'walk' | 'model' | 'paper'
let mode: Mode = 'walk'
const use = find<HTMLButtonElement>('#use')
const hint = find('#hint')
const controls = find('footer')
const coarse = matchMedia('(pointer: coarse)').matches
const walkHint = coarse ? 'Tap the street to walk' : 'WASD or right-click to walk'
// Inside a room there is no street: a finger taps the floor.
const roomHint = coarse ? 'Tap the floor to walk' : walkHint
const actionLabels: Record<Place, string> = {
  cityhall: 'Visit City Hall',
  library: 'Visit the library',
  rentBack: 'View shop',
  rentNorth: 'View shop',
  rentLaneWest: 'View shop',
  gym: 'Visit the gym',
  restaurant: 'Enter the restaurant',
  salon: 'Enter élan',
  cafe: 'Enter the café',
  shop: 'View shop',
  supply: 'Visit the nail supply store',
  fashion: 'Visit the fashion store',
  decor: 'Visit the décor store',
  rentEast: 'View shop',
  park: 'Rest at the park',
  home: 'Go home (townhouse)',
}
// Buildings whose inside arrives later: what each is for, shown on its card for now.
const vacantShop: [string, string] = ['Shop for rent', 'Walk outside from your salon to lease a shop here.']
const comingSoon: Partial<Record<Place, [string, string]>> = {
  // Seen only in the demo town: with a salon walked out of, these open their room instead.
  home: ['Home (townhouse)', 'The owner’s townhouse: a bed, a sofa and a wardrobe. Walk out of your salon in élan to go home.'],
  supply: ['Nail supply', 'Polish, nail art and tools, 15% less than the salon computer. Walk out of your salon in élan to shop here.'],
  fashion: ['Fashion', 'Clothes, shoes and accessories from the wardrobe catalog. Walk out of your salon in élan to shop here.'],
  decor: ['Décor', 'Furniture, plants, pets and finishes for the salon. Walk out of your salon in élan to shop here.'],
  // Seen only in the demo town too: there is no Strength to train without a salon day.
  gym: ['Gym', 'A weight bench, a jump rope and a punching bag, with Coach Marcus at the desk. Each short game costs Stamina and builds Strength. Walk out of your salon in élan to train here.'],
  rentBack: vacantShop,
  rentNorth: vacantShop,
  rentEast: vacantShop,
  rentLaneWest: vacantShop,
}

/** On a trip, a store, the restaurant or the café past its hours: "Closed · opens at {time}". */
function closedNote(key: Place) {
  if (!trip || !game || !(key in hours)) return ''
  const place = key as HoursPlace
  if (isOpen(place, clockMinutes(game.state))) return ''
  return t('Closed · opens at {time}', { time: clockText(opensAt(place)!) })
}
function promptFor(key: Place | null) {
  if (inStore) return
  use.hidden = !key || mode !== 'walk' || !!bedtime
  if (!key) return
  const tenant = isRentalLot(key) && tenantAt(key)
  find('#use span').textContent = closedNote(key) || t(tenant === 'perfume' ? 'Enter Perfume Shop'
    : tenant === 'spa' ? 'Enter Massage & Spa' : key === 'shop' && open ? 'Pedicure spa' : actionLabels[key])
}

function tenantAt(lot: RentalLot): RentalBusiness | undefined {
  if (game?.state.perfume?.lot === lot) return 'perfume'
  if (game?.state.spa?.lot === lot) return 'spa'
}

function updateShop() {
  for (const lot of rentalLots) {
    const tenant = tenantAt(lot)
    map.setShop(lot, tenant)
    pins[lot].replaceChildren(createElement(tenant ? Sparkles : KeyRound),
      t(tenant === 'perfume' ? 'Perfume' : tenant === 'spa' ? 'Spa' : 'For rent'))
    pins[lot].classList.toggle('owned', !!tenant)
  }
  promptFor(map.walk.near)
}

function closeShop() {
  if (!business && !lease) return
  lease?.()
  lease = null
  map.interior(false)
  if (business) {
    const { lot } = business
    bag?.mount(document.body, find('#needs'))
    business.dispose()
    business = null
    sound?.setPlace('street')
    params.delete('at')
    writeParams()
    map.walk.arrive(lot)
  }
  promptFor(map.walk.near)
  if (!away && !bedtime) use.focus({ preventScroll: true })
}

function visitShop(lot: RentalLot) {
  if (business || lease || away || bedLocked()) return
  refresh()
  const ownerGame = game
  if (!ownerGame) return
  map.walk.stop()
  needs()
  const day = ownerGame.state.day
  const active = () => game === ownerGame && game.state.day === day && !away && !bedLocked() &&
    check.stillHere() && !stale()
  function enter() {
    const tenant = tenantAt(lot)
    if (!ownerGame || !active() || !tenant) return
    map.interior(true)
    params.set('at', lot)
    writeParams()
    sound?.setPlace('salon')
    business = visitBusiness(ownerGame, tenant, lot, active, closeShop, {
      mount: (root, bar) => bag?.mount(root, bar),
      busy: () => !!bag?.open || roomBusy(),
      settings: trigger => {
        if (!bag?.open && canOpenPanel() && active()) openPanel(trigger, 'élan', t('Settings'), settingsBody(settingsHost), true)
      },
      report: trigger => {
        if (!bag?.open && active()) openReport(trigger)
      },
    })
  }
  if (tenantAt(lot)) return enter()
  map.interior(true)
  lease = showLease(document.body, {
    lot, state: ownerGame.state, close: closeShop,
    confirm(service) {
      if (!lease || !active() || tenantAt(lot)) return false
      if (!(service === 'spa' ? ownerGame.openSpa(lot) : ownerGame.openPerfume(lot))) return false
      lease = null
      updateShop()
      queueMicrotask(enter)
      return true
    },
  })
}
function travel(key: Place) {
  if (bedtime) return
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
  // The demo picks a clock minute: 18:00 at night, 13:00 by day.
  const hour = night ? 1080 : 780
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
  if (bedtime || business || lease) return
  if (key && game && isRentalLot(key)) return visitShop(key)
  if (key === 'salon') {
    if (!trip) return enterSalon()
    refresh()
    keep()
    sound?.prepareTravel()
    return location.assign(trip!.home())
  }
  if (key && canEnter(key)) {
    // A closed door does not open; someone already inside when it closes finishes what is open, then steps out.
    const closed = closedNote(key)
    if (closed) return say(closed)
    return enterStore(key)
  }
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
      map.setShop('shop', open ? 'spa' : undefined)
      pins.shop.replaceChildren(createElement(open ? Sparkles : KeyRound), t(open ? 'Spa' : 'For rent'))
      visit('shop')
    })
  } else {
    describe('Riverside park', 'Take a seat by the river. At dusk, the lanterns light up the water.')
    // On a trip the salon's clock sets the time of day, so only the demo can skip to dusk.
    if (!trip) action(night ? 'See the morning' : 'Wait for dusk', toggleTime)
  }
  find('#back').focus({ preventScroll: true })
}
/**
 * On a trip, light the town by the salon's clock: day until mid-afternoon, the evening fade towards 17:00, night
 * once the shift is over, as inside the salon. In 1/32 steps, so the shadow map is redrawn only when the light moves.
 */
let shownDusk = -1
function syncLight() {
  if (!trip || !map) return
  const dusk = Math.round(trip.dusk() * 32) / 32
  if (dusk === shownDusk) return
  shownDusk = dusk
  night = dusk >= 0.5
  map.lighting(dusk)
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
// Unset until setup(): the trip loop and bedClock run before it (see bedClock).
let map: ReturnType<typeof createMap>
// No WebGL 2, so setup() never runs and there is no street (bedClock then sleeps at once).
let noStreet = false
if (!canvas.getContext('webgl2', { antialias: true })) {
  noStreet = true
  hint.textContent = t('This town preview needs WebGL 2.')
  find('#pins').hidden = true
  find('nav').hidden = true
  time.hidden = true
  // No bedroom to wake in, so no morning card: the clock runs from 07:00 at once.
  dawn = false
  holdPage(false)
  loanNote()
} else {
  await document.fonts.load('600 28px Fraunces', 'élan Tết 2027').catch(() => {})
  setup()
}

function setup() {
  map = createMap(canvas, pins, visit, travel, promptFor, owner ?? undefined)
  if (game) updateShop()
  decorations.refresh()
  // A reload while in a store starts on the pavement outside it.
  const at = params.get('at') as Room | RentalLot | null
  // The gym too: a reload during a workout starts outside its door, with no game in progress and nothing counted.
  if (at && (isRentalLot(at) || canEnter(at))) map.walk.arrive(at)
  // Waking (`at=home&wake`, from the bed or midnight): start inside the townhouse, beside the bed.
  const waking = !!trip && at === 'home' && params.has('wake')
  if (params.has('at') || params.has('wake')) {
    params.delete('at')
    params.delete('wake')
    writeParams()
  }
  hint.textContent = t(walkHint)
  // On a trip from the salon the light follows the salon's clock (see syncLight), so there is no Dusk button.
  if (trip) {
    time.hidden = true
    syncLight()
  } else {
    time.append(createElement(Moon), t('Dusk'))
    time.onclick = toggleTime
  }
  find('#back').onclick = () => visit(null)
  // A view change stops the walk, so the views are locked while the owner goes to bed.
  for (const name of ['walk', 'model', 'paper'] as const) find('#' + name).onclick = () => {
    if (!bedtime) changeStyle(name)
  }
  use.onclick = () => {
    if (inStore) {
      const spot = map.room?.near
      if (spot) roomAct(spot)
    } else visit(map.walk.near)
  }
  window.addEventListener('blur', () => {
    // The midnight walk home carries on while the window is in the background.
    if (bedtime) return
    map.walk.stop()
    map.room?.stop()
  })
  document.addEventListener('keyup', (e) => {
    map.walk.key(e.code, false)
    map.room?.key(e.code, false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    // The settings panel holds the keys (Escape closes it); nothing walks behind it.
    if (settingsPanel.open || study.open || lease || business) return
    // Going to bed (or walking home at midnight), or the morning card: the keys do nothing until the bedroom shows.
    if (bedtime || dawn) return
    // In a store the keys walk the room; while talking or shopping they belong to the talk box or the catalog.
    if (inStore) {
      // Escape closes a menu even when focus has moved off it (to Dusk, say); its own handler stops the key otherwise.
      if (menu.open) {
        if (e.code === 'Escape') menu.close()
        return
      }
      if (shopping || away) return
      // A workout holds every key: its own handler takes them; one that reached the page goes back to the panel.
      if (workout.open) {
        workout.focus()
        return
      }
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
  if (waking) {
    enterStore('home', 'bed')
    wakeUp()
  } else {
    // A bedtime loan not yet seen (the page reloaded during the morning card, say) is told here instead.
    loanNote()
    if (at && isRentalLot(at) && tenantAt(at)) visitShop(at)
  }
}
