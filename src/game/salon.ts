import { balance, people, polish, recommendations, season, services, shop, trending } from '../content/salon.ts'
import { asDesign, canPaint, recolor, hasRecipe, recipes, supplies } from '../content/recipes.ts'
import { handle } from '../content/handles.ts'
import { fashionItem, ownerName, validLook, type Look } from '../content/wardrobe.ts'
import type { CareTarget, Guest, Item, SalonGame, State } from './api.ts'
import { collection, invoice, quote } from './orders.ts'
import { applyFinish, borrow, freshStudio, petPrice, repay, resetDaily, settleDay } from './studio.ts'
import { browserStore, load, persist, type Store } from '../storage/progress.ts'

import { isPet, isPot, visiblePot, pets, validName, type Pet, type PlantStyle } from '../content/home.ts'

export { shop }
const spots = [0, 1, 2]
// A small integer hash, so each day's requests are varied but repeatable after a reload.
const mix = (n: number) => {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}
// The second or third arrival, which every shift reaches, may ask for a set the salon cannot make yet.
const dreamSlot = (day: number) => 1 + (day % 2)

export class Salon implements SalonGame {
  state: State
  private now: () => number
  private store: Store | null
  private autosave = 0

  constructor(storage: Store | null = browserStore(), now = Date.now) {
    this.now = now
    this.store = storage
    this.state = load(storage, this.fresh())
    // Keep a saved shift untouched until its owner has finished the creator.
    if (this.state.look || !this.state.arrived) this.resumeShift()
  }

  private resumeShift() {
    this.state.level = balance.thresholds.filter(n => n <= this.state.reputation).length
    this.calendar()
    this.forecast()
    if (!this.state.arrived) this.arrive()
    this.seatWaiting()
  }

  private fresh(): State {
    const now = this.now()
    return {
      ownerName: '', look: null, wardrobe: [],
      day: 1, elapsed: 0, duration: balance.duration, phase: 'open', expected: 4, arrived: 0, missed: 0, declined: 0,
      handles: [], handle: 'monogram', dry: false, watered: [], plants: 'sage', petNames: { cat: pets.cat.name }, cuddled: [], dirt: [], cleanliness: 100,
      lampOn: false, decorOn: false, studio: freshStudio(), supplies: [],
      guests: [], till: [], receipts: [], spent: 0, cash: balance.startingCash, reputation: 0,
      level: 1, owned: [], lookbook: [], history: {}, forecast: 4, trend: collection(now), season: season(now), display: null
    }
  }

  save() {
    this.autosave = 0
    return persist(this.store, this.state)
  }

  reset() {
    this.state = this.fresh()
    this.arrive()
    this.save()
  }

  private arrive() {
    const s = this.state
    const index = s.arrived++
    const profile = people[index]
    const advice = s.day === 1 ? index === 3 : (index + s.day - 2) % 3 === 0
    const featured = this.featured()
    const service = s.level >= 3 && (index % 2 === 1 || s.day % 2 === 1) ? 'gel' : 'classic'
    const accent = s.level >= 3 && index % 4 === 2 ? (s.day % 2 ? 2 : 3) : s.level >= 2 && index % 3 === 2 ? 1 : 0
    const kinds = ['Favorite', 'Wild card', 'Seasonal'] as const
    const offers = advice
      ? recommendations(profile.favorites, s.season).map((d, i) => quote(service, d, featured, s.season, kinds[i], s.trend))
      : [quote(service, this.request(index, profile.styles) ?? polish(s.day === 1 ? index % 6 : (index + s.day) % 6, accent),
        featured, s.season, 'Direct', s.trend)]
    s.guests.push({
      id: (s.day - 1) * 10 + index + 1, name: profile.name, favorites: profile.favorites, location: 'entrance', station: null,
      patience: s.day === 1 && index === 0 ? -1 : balance.patience,
      offers,
      order: null, staff: false, remaining: 0, bill: null
    })
  }

  /**
   * After the tutorial day, most guests ask for a named set: a trending one about 3 times in 10, one of their
   * own taste styles about 5 times in 10, and plain polish otherwise. Requests use stocked sets, except for one
   * "dream" request a day that may need supplies the salon has not bought yet. Undefined means plain polish.
   */
  private request(index: number, styles: string[]) {
    const { day, supplies, trend } = this.state
    if (day === 1) return
    const roll = mix(day * 31 + index * 7) % 10
    if (roll >= 8) return
    const wanted = roll < 3 ? trending[trend] ?? styles : styles
    const turn = mix(day * 13 + index) % wanted.length
    const rotated = [...wanted.slice(turn), ...wanted.slice(0, turn)]
    const dream = index === dreamSlot(day) ? rotated.find(id => !hasRecipe(id, supplies)) : undefined
    const id = dream ?? [...rotated, ...styles].find(id => hasRecipe(id, supplies))
    const recipe = recipes.find(r => r.id === id)
    return recipe && asDesign(recipe, trend)
  }

  private guest(id: number) { return this.state.guests.find(g => g.id === id) }

  private featured() {
    const s = this.state
    return s.trend === 'Opening Day' && !s.lampOn && !s.decorOn
  }

  private refreshOffers() {
    for (const g of this.state.guests) {
      if (g.order) continue
      g.offers = g.offers.map(o => quote(o.service, o.design, this.featured(), this.state.season, o.kind, this.state.trend))
    }
  }

  private calendar() {
    const s = this.state
    const time = this.now()
    const trend = collection(time)
    const event = season(time)
    if (trend === s.trend && event === s.season) return
    s.trend = trend
    s.season = event
    this.refreshOffers()
    this.forecast()
  }

  buy(item: Item) {
    const s = this.state
    const entry = shop.find(e => e.id === item)
    if (!entry || s.owned.includes(item) || entry.level > s.level) return false
    const promoting = item === 'senior' && s.owned.includes('tech')
    if (promoting && !this.technicianIdle()) return false
    const price = entry.price - (promoting ? balance.juniorPrice : 0)
    if (price > s.cash) return false
    this.calendar()
    s.cash -= price
    s.spent += price
    if (item === 'senior' && !promoting) s.owned.push('tech')
    s.owned.push(item)
    if (item === 'blush' || item === 'silver') s.plants = item
    if (item === 'decor') {
      s.decorOn = true
      s.display = s.season
    }
    if (item === 'lamp') s.lampOn = true
    this.refreshOffers()
    this.forecast()
    this.seatWaiting()
    this.save()
    return true
  }

  setLook(look: Look, name?: string) {
    const s = this.state
    const nextName = name === undefined ? s.ownerName || 'Alex' : ownerName(name)
    if (!nextName || !validLook(look, s.wardrobe) || (s.look && s.look.gender !== look.gender)) return false
    const creating = !s.look
    s.ownerName = nextName
    s.look = { ...look, wrist: [...look.wrist] }
    if (creating) this.resumeShift()
    this.save()
    return true
  }

  buyFashion(id: string) {
    const s = this.state
    const item = fashionItem(id)
    if (!item || !item.price || s.wardrobe.includes(id) || s.level < item.level || s.cash < item.price) return false
    s.cash -= item.price
    s.spent += item.price
    s.wardrobe.push(id)
    this.save()
    return true
  }

  buySupply(id: string) {
    const s = this.state
    const supply = supplies.find(item => item.id === id)
    if (!supply || supply.price <= 0 || supply.price > s.cash || s.supplies.includes(id)) return false
    s.cash -= supply.price
    s.spent += supply.price
    s.supplies.push(id)
    this.save()
    return true
  }

  equip(item: 'decor' | 'lamp', active: boolean) {
    const s = this.state
    if (!s.owned.includes(item) || typeof active !== 'boolean') return false
    if (item === 'lamp') s.lampOn = active
    else if (item === 'decor') {
      s.decorOn = active
      if (!active) s.display = null
    } else return false
    this.calendar()
    this.refreshOffers()
    this.forecast()
    this.save()
    return true
  }

  applyFinish(kind: 'wall' | 'floor', id: string, hex?: string) {
    if (!applyFinish(this.state, kind, id, hex)) return false
    this.save()
    return true
  }

  borrow() {
    if (!borrow(this.state)) return false
    this.save()
    return true
  }

  repay(amount: number) {
    if (!repay(this.state, amount)) return false
    this.save()
    return true
  }

  setDisplay(seasonal: boolean) {
    const s = this.state
    if (!s.owned.includes('decor')) return false
    this.calendar()
    if (seasonal) s.decorOn = true
    s.display = seasonal ? s.season : null
    this.refreshOffers()
    this.forecast()
    this.save()
    return true
  }

  greet(id: number) {
    this.calendar()
    const guest = this.guest(id)
    if (guest?.location !== 'entrance') return false
    guest.location = 'wait'
    this.seatWaiting()
    this.save()
    return true
  }

  private seatWaiting() {
    const { guests, owned } = this.state
    const free = (station: number) => !guests.some(g => g.station === station)
    // Give seated guests priority, preserving any order the owner has already started.
    // A technician only takes requests the salon has supplies for; the owner handles the rest.
    const ready = (g: Guest) => g.offers[0].kind === 'Direct' && canPaint(g.offers[0].design, this.state.supplies)
    const seated = guests.find(g => g.location === 'station' && !g.order && ready(g))
    if (seated && this.technicianIdle()) this.delegate(seated, 0)
    for (const guest of guests) {
      if (guest.location !== 'wait') continue
      const second = owned.includes('desk') && free(1)
      if (!second && !free(0)) break
      const automatic = ready(guest) && this.technicianIdle()
      guest.station = second && (!free(0) || automatic) ? 1 : 0
      guest.location = 'station'
      if (automatic) this.delegate(guest, 0)
    }
  }

  private technicianIdle() {
    const s = this.state
    return s.owned.includes('tech') && !s.guests.some(other => other.staff && other.location === 'station')
  }

  private delegate(g: Guest, index: number) {
    g.order = g.offers[index]
    g.staff = true
    const speed = this.state.owned.includes('speed') ? balance.speed : 1
    const service = services[g.order.service]
    const seconds = this.state.owned.includes('senior') ? service.seniorSeconds : service.seconds
    g.remaining = Math.ceil(seconds * speed)
  }

  delegateAdvice(id: number, index: number) {
    const guest = this.guest(id)
    if (guest?.location !== 'station' || guest.order || guest.offers.length !== 3 ||
        !Number.isInteger(index) || !guest.offers[index] || !this.technicianIdle()) return false
    this.calendar()
    this.delegate(guest, index)
    this.save()
    return true
  }

  saveDesign(id: number) {
    const s = this.state
    const bill = this.guest(id)?.bill ?? s.receipts.find(r => r.guestId === id)
    if (!bill || s.lookbook.some(d => d.id === bill.design.id)) return false
    s.lookbook.unshift(bill.design)
    this.save()
    return true
  }

  chooseStyle(guestId: number, recipeId: string) {
    const guest = this.guest(guestId)
    if (guest?.location !== 'station' || guest.order || guest.offers[0].kind !== 'Direct') return false
    const recipe = recipes.find(r => r.id === recipeId)
    if (!recipe || !hasRecipe(recipeId, this.state.supplies)) return false
    this.calendar()
    guest.offers = [quote(guest.offers[0].service, asDesign(recipe, this.state.trend), this.featured(), this.state.season,
      'Direct', this.state.trend)]
    this.save()
    return true
  }

  start(id: number, index = 0, designId?: string) {
    this.calendar()
    const guest = this.guest(id)
    if (guest?.location !== 'station' || guest.order || !Number.isInteger(index) || this.painting()) return false
    const offer = guest.offers[index]
    if (!offer) return false
    const design = designId === undefined ? offer.design : this.state.lookbook.find(d => d.id === designId)
    if (!design || (offer.kind !== 'Direct' && design.id !== offer.design.id)) return false
    if (!canPaint(design, this.state.supplies)) return false
    guest.order = { ...offer, design }
    this.save()
    return true
  }

  decline(id: number) {
    const s = this.state
    const guest = this.guest(id)
    if (!guest || guest.order || guest.staff || (guest.location !== 'station' && guest.location !== 'wait')) return false
    this.calendar()
    s.guests = s.guests.filter(g => g !== guest)
    s.declined++
    this.seatWaiting()
    this.checkClosed()
    this.save()
    return true
  }

  buyHandle(id: string) {
    const s = this.state
    const item = handle(id)
    if (!item || !item.price || s.handles.includes(id) || s.level < item.level || s.cash < item.price) return false
    s.cash -= item.price
    s.spent += item.price
    s.handles.push(id)
    s.handle = id
    this.save()
    return true
  }

  useHandle(id: string) {
    const s = this.state
    const item = handle(id)
    if (!item || (item.price && !s.handles.includes(id))) return false
    s.handle = id
    this.save()
    return true
  }

  private painting() {
    return this.state.guests.some(g => g.location === 'station' && g.order && !g.staff)
  }

  setPlants(style: PlantStyle) {
    if (style !== 'sage' && !((style === 'blush' || style === 'silver') && this.state.owned.includes(style))) return false
    this.state.plants = style
    this.save()
    return true
  }

  adopt(id: Pet) {
    const s = this.state
    if (!Object.hasOwn(pets, id) || s.petNames[id] || s.cash < petPrice[id]) return false
    s.cash -= petPrice[id]
    s.spent += petPrice[id]
    s.petNames[id] = pets[id].name
    this.save()
    return true
  }

  namePet(id: Pet, name: string) {
    if (!Object.hasOwn(this.state.petNames, id) || !validName(name)) return false
    this.state.petNames[id] = name.trim()
    this.save()
    return true
  }

  care(target: CareTarget) {
    const s = this.state
    if (this.painting()) return false
    if (isPot(target)) {
      if (!visiblePot(target, s.owned.includes('desk'), s.decorOn)) return false
      if (target === 'plant') {
        if (!s.dry) return false
        s.dry = false
      } else {
        if (s.watered.includes(target)) return false
        s.watered.push(target)
      }
    } else if (isPet(target)) {
      if (!s.petNames[target] || s.cuddled.includes(target)) return false
      s.cuddled.push(target)
    } else {
      const index = s.dirt.findIndex(spot => target === 'dirt' + spot)
      if (index < 0) return false
      s.dirt.splice(index, 1)
    }
    this.forecast()
    this.save()
    return true
  }

  tick(seconds: number) {
    const s = this.state
    if (!s.look) return
    this.calendar()
    if (!Number.isFinite(seconds) || seconds <= 0 || this.painting() ||
      s.guests.some(g => g.location === 'entrance' && g.patience < 0)) return
    // Split long frames at arrivals so brand-new guests only age after entering.
    const previousCount = s.arrived + s.missed
    const wasOpen = s.phase === 'open'
    let crossedNoon = false
    while (seconds > 0 && s.phase !== 'closed') {
      const staff = s.guests.find(g => g.staff && g.location === 'station')
      if (s.phase === 'closing' && !staff) break
      const boundary = s.duration * s.arrived / s.expected
      const dt = Math.min(seconds, s.phase === 'open' ? boundary - s.elapsed : Infinity, staff?.remaining ?? Infinity)
      seconds -= dt
      this.autosave += dt
      if (s.phase === 'open') {
        const beforeNoon = s.elapsed < balance.noon
        s.elapsed += dt
        if (beforeNoon && s.elapsed >= balance.noon) {
          crossedNoon = true
          s.dry = true
          this.forecast()
        }
        s.guests = s.guests.filter(g => {
          if (g.location !== 'wait' && g.location !== 'entrance') return true
          g.patience -= dt
          if (g.patience > 0) return true
          s.missed++
          return false
        })
        if (s.elapsed >= s.duration) this.stopArrivals()
        else if (s.elapsed >= boundary) this.arrive()
      }
      if (staff) {
        staff.remaining -= dt
        if (staff.remaining <= 0) this.complete(staff, s.owned.includes('senior') ? balance.seniorQuality : balance.staffQuality)
      }
    }
    if (crossedNoon || this.autosave >= 1 || previousCount !== s.arrived + s.missed ||
        (wasOpen && s.phase !== 'open')) this.save()
  }

  closeEarly() {
    if (this.state.phase !== 'open' || this.painting()) return false
    this.stopArrivals()
    this.save()
    return true
  }

  private stopArrivals() {
    const s = this.state
    s.phase = 'closing'
    s.missed += s.guests.filter(g => g.location === 'entrance').length
    s.guests = s.guests.filter(g => g.location !== 'entrance')
    this.checkClosed()
  }

  private checkClosed() {
    const s = this.state
    if (!s.guests.length && s.phase === 'closing') s.phase = 'closed'
  }

  private forecast() {
    const s = this.state
    const average = s.receipts.length ? s.receipts.reduce((total, b) => total + b.stars, 0) / s.receipts.length : 3
    const baseline = s.owned.includes('tech') && s.owned.includes('desk') ? 6 : 4
    const display = s.display === null ? 0 : s.display === s.season ? 1 : -1
    s.cleanliness = 100 - 15 * s.dirt.length - (s.dry ? 25 : 0)
    const penalty = s.cleanliness < 80 ? 1 : 0
    s.forecast = Math.min(baseline + 3, Math.max(2, baseline + Math.round(average) - 3 + display - penalty))
  }

  nextDay() {
    const s = this.state
    if (s.phase !== 'closed' || !settleDay(s)) return false
    this.calendar()
    this.forecast()
    Object.assign(s, { day: s.day + 1, elapsed: 0, phase: 'open', expected: s.forecast, arrived: 0,
      missed: 0, declined: 0, receipts: [], spent: 0, cuddled: [], watered: [], trend: collection(this.now()) })
    resetDaily(s)
    this.forecast()
    this.arrive()
    this.save()
    return true
  }

  setShade(id: number, color: string) {
    const guest = this.guest(id)
    if (guest?.location !== 'station' || !guest.order || guest.staff || !/^#[0-9a-f]{6}$/i.test(color)) return false
    guest.originalDesign ??= guest.order.design
    guest.order = { ...guest.order, design: recolor(guest.originalDesign, color.toLowerCase()) }
    this.save()
    return true
  }

  finish(id: number, quality: number) {
    const guest = this.guest(id)
    if (guest?.location !== 'station' || !guest.order || guest.staff || !Number.isFinite(quality)) return null
    return this.complete(guest, quality)
  }

  private complete(guest: Guest, quality: number) {
    guest.bill = invoice(guest, Math.max(0, Math.min(100, Math.round(quality))))
    guest.station = null
    guest.location = 'till'
    this.state.till.push(guest.id)
    this.seatWaiting()
    this.save()
    return guest.bill
  }

  checkout(id: number) {
    const s = this.state
    const guest = this.guest(id)
    if (s.till[0] !== id || !guest?.bill) return null
    s.till.shift()
    s.guests = s.guests.filter(g => g !== guest)
    s.receipts.push(guest.bill)
    if (s.receipts.length % 2 === 1) {
      const spot = spots.find(index => !s.dirt.includes(index))
      if (spot !== undefined) s.dirt.push(spot)
    }
    s.history[guest.name] = [guest.bill, ...(s.history[guest.name] ?? [])].slice(0, 4)
    s.cash += guest.bill.total
    s.reputation += guest.bill.reputation
    s.level = balance.thresholds.filter(n => n <= s.reputation).length
    this.forecast()
    this.checkClosed()
    this.save()
    return guest.bill
  }
}
