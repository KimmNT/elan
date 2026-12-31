import { balance, people, polish, recommendations, season, services, shop, trending } from '../content/salon.ts'
import { dayOrder, settleRoster } from './roster.ts'
import { asDesign, canPaint, recolor, hasRecipe, recipes, supplies, uses, usedUp, fill, perSet, caseSize, casePrice,
  deliveryPrice, freshRestock, restockLimits, restockSets, ruleFor, storePrice, type Recipe } from '../content/recipes.ts'
import type { Design } from './api.ts'
import { handle } from '../content/handles.ts'
import { fashionItem, ownerName, validLook, type Look } from '../content/wardrobe.ts'
import type { CareTarget, DayReport, Guest, Item, Offer, RestockRule, Role, SalonGame, State } from './api.ts'
import { collection, invoice, quote } from './orders.ts'
import { applyFinish, bills, borrow, freshStudio, petPrice, repay, resetDaily, settleDay } from './studio.ts'
import { browserStore, load, persist, sharedStore, type Store } from '../storage/progress.ts'
import { cleanerSpares, floorSpots, isPet, isPot, potIds, visiblePot, pets, validName, wiltShare, type Pet, type PlantStyle, type Pot } from '../content/home.ts'
import { canManage, greetingSeconds, helperSeconds, hirePrices, initialTeam, managersReady, nextArrival, stationCount } from './team.ts'
import * as spa from './spa.ts'
import * as perfume from './perfume.ts'
import { bagSize, foodById, hungerRate, thirstRate } from '../content/food.ts'
import { staminaMax, staminaPerMetre } from '../content/body.ts'
import { canTrain, trained, type Result } from '../content/gym.ts'
import { lessons, lessonCost, passScore, permitCost, type Lesson } from '../content/study.ts'
import { perfumeLessons, type Blend, type Decoration, type Formula, type Paper, type PerfumeLesson } from '../content/perfume.ts'
import { rentalLots, type RentalLot } from '../town/layout.ts'
import { musicBoxPrice } from '../content/sound.ts'
import { apronReadable, defaultUniform, isKnownStore, perfumeStore, spaStore, uniformPrice, type UniformPair } from '../content/uniform.ts'
import { atMidnight, clockMinutes, eveningSeconds, midnight, morningSeconds, offRate, opens, shiftEnd } from './clock.ts'
import { activity, reportOf } from './report.ts'
import { simulationSeconds } from './pace.ts'
import type { ShiftLength } from './shift-preference.ts'

export { shop, stationCount, hirePrices }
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
  private advancing = false
  private night = false // sleep() is closing élan for the night: nobody new is seated
  private lastSave = true // the last write to the save went through

  constructor(storage: Store | null = sharedStore(browserStore()), now = Date.now) {
    this.now = now
    this.store = storage
    this.state = load(storage, this.fresh())
    // Saves from before daily rosters, or with a damaged one, get a roster that never books today's guests twice.
    // settleRoster returns the saved roster itself when it fits, so compare by identity.
    const { roster, from } = settleRoster(this.state)
    if (roster !== this.state.roster || from !== this.state.rosterFrom) {
      this.state.roster = roster
      this.state.rosterFrom = from
      this.save()
    }
    // Keep a saved shift untouched until its owner has finished the creator.
    if (this.state.look || !this.state.arrived) this.resumeShift()
  }

  private resumeShift() {
    this.state.level = balance.thresholds.filter(n => n <= this.state.reputation).length
    this.calendar()
    this.forecast()
    // A morning has no guests until élan opens at 09:00 (see open()).
    if (this.state.phase === 'open' && !this.state.arrived) this.arrive()
    this.seatWaiting()
  }

  private fresh(): State {
    const now = this.now()
    return {
      ownerName: '', look: null, wardrobe: [],
      day: 1, elapsed: 0, duration: balance.duration, phase: 'open', expected: 4, arrivalGroup: 1, arrived: 0, roster: dayOrder(1), rosterFrom: 0, missed: 0, declined: 0,
      handles: [], handle: 'monogram', dry: [], watered: [], plants: 'sage', petNames: { cat: pets.cat.name }, cuddled: [], dirt: [], cleanliness: 100,
      lampOn: false, decorOn: false, studio: freshStudio(), supplies: [], units: {}, substitutes: [], restock: freshRestock(),
      guests: [], till: [], receipts: [], spent: 0, cash: balance.startingCash, reputation: 0,
      team: initialTeam([]), helperTime: { greeter: 0, cashier: 0, cleaner: 0 },
      level: 1, owned: [], lookbook: [], history: {}, forecast: 6, trend: collection(now), season: season(now), display: null,
      hunger: 100, thirst: 100, bag: [], stamina: staminaMax(1), strength: 1, strengthProgress: 0, musicBox: false, uniformUnlock: false, uniforms: {},
      morning: 0, stoppedAt: shiftEnd, afterHours: 0, bedtime: 1320, report: null,
      spaLessons: [], spaPermit: false, spa: null,
      perfumeLessons: [], perfumePermit: false, perfume: null,
    }
  }

  save() {
    // A simultaneous set of completions must never persist another job with zero time left.
    if (this.advancing) {
      this.autosave = 1
      return true
    }
    this.autosave = 0
    return (this.lastSave = persist(this.store, this.state))
  }

  reset() {
    this.state = this.fresh()
    this.arrive()
    this.save()
  }

  private arrive() {
    const s = this.state
    const index = s.arrived++
    const profile = people[s.roster![index]]
    // Older saves retain their existing IDs. Reserve enough space for all 15 later bookings.
    const firstId = s.day === 1 ? 1 : 11 + (s.day - 2) * 16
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
      id: firstId + index, name: profile.name, favorites: profile.favorites, location: 'entrance', station: null,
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
    const { day, trend } = this.state
    // Stock is checked at arrival; a set can still run out before the guest is seated, which the consultation handles.
    const held = this.state
    if (day === 1) return
    const roll = mix(day * 31 + index * 7) % 10
    if (roll >= 8) return
    const wanted = roll < 3 ? trending[trend] ?? styles : styles
    const turn = mix(day * 13 + index) % wanted.length
    const rotated = [...wanted.slice(turn), ...wanted.slice(0, turn)]
    const dream = index === dreamSlot(day) ? rotated.find(id => !hasRecipe(id, held)) : undefined
    const id = dream ?? [...rotated, ...styles].find(id => hasRecipe(id, held))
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

  hire(role: Role) {
    const s = this.state
    if (!s.look || s.level < 4 || !Object.hasOwn(hirePrices, role) || s.cash < hirePrices[role]) return false
    if (role === 'junior' || role === 'senior') {
      if (s.team.technicians.length >= stationCount(s)) return false
      s.team.technicians.push(role)
      if (!s.owned.includes('tech')) s.owned.push('tech')
      if (role === 'senior' && !s.owned.includes('senior')) s.owned.push('senior')
    } else {
      if (s.team[role]) return false
      s.team[role] = true
    }
    this.calendar()
    s.cash -= hirePrices[role]
    s.spent += hirePrices[role]
    this.seatWaiting()
    this.save()
    return true
  }

  promote(index: number) {
    const s = this.state
    const price = hirePrices.senior - hirePrices.junior
    if (!s.look || !Number.isInteger(index) || s.team.technicians[index] !== 'junior' ||
        s.level < 4 || s.cash < price || this.busy(index)) return false
    s.cash -= price
    s.spent += price
    s.team.technicians[index] = 'senior'
    if (!s.owned.includes('senior')) s.owned.push('senior')
    this.save()
    return true
  }

  setManager(on: boolean) {
    const s = this.state
    // Manager mode stays on once the owner confirms.
    if (!s.look || on !== true || s.team.manager || !canManage(s.team)) return false
    s.team.manager = on
    this.calendar()
    this.seatWaiting()
    this.save()
    return true
  }

  setRestock(change: { on?: boolean; limit?: number }) {
    const s = this.state
    if (!s.team.manager || !change || (change.on !== undefined && typeof change.on !== 'boolean')
      || (change.limit !== undefined && !restockLimits.includes(change.limit))) return false
    if (change.on !== undefined) s.restock.on = change.on
    if (change.limit !== undefined) s.restock.limit = change.limit
    this.reorder()
    this.save()
    return true
  }

  setRestockRule(id: string, change: Partial<RestockRule>) {
    const s = this.state
    // Ownership first: usedUp() throws for an unknown id.
    if (!s.team.manager || !s.supplies.includes(id) || !usedUp(id) || !change || typeof change !== 'object') return false
    // Copy only the fields given, then check the whole rule, so a missing value can't reach the save.
    const old = ruleFor(id, s.restock)
    const rule: RestockRule = {
      on: change.on ?? old.on,
      under: change.under ?? old.under,
      amount: change.amount ?? old.amount,
    }
    if (typeof rule.on !== 'boolean' || !restockSets.includes(rule.under)
      || (rule.amount !== 'single' && rule.amount !== 'case')) return false
    s.restock.rules[id] = rule
    this.reorder()
    this.save()
    return true
  }

  /**
   * Manager mode's automatic orders, run whenever a set takes its units and before staff pick a set, so a reorder
   * arrives before the next set starts. One order per item covers the largest rule (5 sets): a pack holds 5.
   * Callers save.
   */
  private reorder() {
    const s = this.state, r = s.restock
    if (!s.team.manager || !r.on) return
    for (const id of s.supplies) {
      const rule = ruleFor(id, r)
      if (!usedUp(id) || !rule.on || (s.units[id] ?? 0) >= rule.under * perSet) continue
      const price = deliveryPrice(id, rule.amount)
      if (r.spent + price > r.limit || price > s.cash) continue
      s.cash -= price
      s.spent += price
      r.spent += price
      r.orders++
      s.units[id] = (s.units[id] ?? 0) + fill(id) * (rule.amount === 'case' ? caseSize : 1)
    }
  }

  buy(item: Item) {
    const s = this.state
    // Preserve the original single-hire shortcuts. Additional hires use the roster.
    if (item === 'tech') return !s.team.technicians.length && this.hire('junior')
    if (item === 'senior') return s.team.technicians.length ? this.promote(0) : this.hire('senior')
    const entry = shop.find(e => e.id === item)
    if (!entry || s.owned.includes(item) || entry.level > s.level || entry.price > s.cash ||
        (item === 'wing' && !s.owned.includes('desk')) || (item === 'fourth' && !s.owned.includes('wing'))) return false
    this.calendar()
    s.cash -= entry.price
    s.spent += entry.price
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

  buySupply(id: string, wholeCase = false, atStore = false) {
    const s = this.state
    const supply = supplies.find(item => item.id === id)
    if (!supply || supply.price <= 0) return false
    // Tools are bought once. Polish and art can be restocked at any time, one bottle or pack or a whole case.
    const runsOut = usedUp(id)
    if (!runsOut && (wholeCase || s.supplies.includes(id))) return false
    const listed = wholeCase ? casePrice(id) : supply.price
    const price = atStore ? storePrice(listed) : listed
    if (price > s.cash) return false
    s.cash -= price
    s.spent += price
    if (!s.supplies.includes(id)) s.supplies.push(id)
    if (runsOut) s.units[id] = (s.units[id] ?? 0) + fill(id) * (wholeCase ? caseSize : 1)
    this.save()
    return true
  }

  /** A confirmed set takes its units straight away, in the same save as the order, so a reload never takes them twice. */
  private take(design: Design) {
    // Callers check canPaint first. Never go below zero: a negative count fails validation and would discard the save.
    for (const id of uses(design)) this.state.units[id] = Math.max(0, (this.state.units[id] ?? 0) - perSet)
    this.reorder()
  }

  /** The closest stocked set: same style group first, then anything. The free Minimalist kit always qualifies. */
  private substitute(wanted: Design): Recipe {
    const s = this.state
    const group = recipes.find(r => 'recipe-' + r.id === wanted.id.split('@')[0])?.group
    return recipes.find(r => r.group === group && hasRecipe(r.id, s)) ?? recipes.find(r => hasRecipe(r.id, s))!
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
    // Putting the display away can take the cleaner's last chore with it.
    this.checkClosed()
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
    const guest = this.guest(id)
    if (!this.state.look || guest?.location !== 'entrance') return false
    this.calendar()
    if (guest === this.state.guests.find(g => g.location === 'entrance')) this.state.helperTime.greeter = 0
    guest.location = 'wait'
    this.seatWaiting()
    this.save()
    return true
  }

  private seatWaiting() {
    if (this.night) return
    const s = this.state
    const desks = ([0, 1, 2, 3] as const).slice(0, stationCount(s))
    const assign = (guest: Guest) => {
      const tech = this.idleTechnician()
      if (tech >= 0) this.reorder()
      const offer = guest.offers[0]
      const direct = offer.kind === 'Direct'
      const stocked = canPaint(offer.design, s)
      const automatic = tech >= 0 && (s.team.manager || (direct && stocked))
      if (guest.location === 'wait') {
        const free = desks.filter(desk => !s.guests.some(g => g.station === desk))
        if (!free.length) return false
        // Leave the first desk near the owner free when possible.
        guest.station = automatic ? free.find(desk => desk !== 0) ?? free[0] : free[0]
        guest.location = 'station'
      }
      if (automatic) {
        let order = offer
        if (!stocked) {
          // Staff make do with the closest stocked set and the report names the swap. A recommended specialty can also
          // run short after it was offered, so this covers advice too. The guest's request stays in offers[0], so the
          // bill compares the swap with what she asked for: a direct request loses the art fee, premium and tip.
          const fallback = this.substitute(offer.design)
          s.substitutes.push({ name: guest.name, wanted: offer.design.name, got: fallback.name })
          order = quote(offer.service, asDesign(fallback, s.trend), this.featured(), s.season, offer.kind, s.trend)
        }
        this.delegate(guest, order, tech)
      }
      return true
    }
    for (const guest of s.guests) {
      if (guest.location === 'station' && !guest.order) assign(guest)
    }
    for (const guest of s.guests) {
      if (guest.location === 'wait' && !assign(guest)) break
    }
  }

  private busy(index: number) {
    return this.state.guests.some(g => g.location === 'station' && g.technician === index)
  }

  private idleTechnician() {
    return this.state.team.technicians.findIndex((_, i) => !this.busy(i))
  }

  private delegate(g: Guest, order: Offer, technician: number) {
    g.order = order
    this.take(g.order.design)
    g.staff = true
    g.technician = technician
    const speed = this.state.owned.includes('speed') ? balance.speed : 1
    const service = services[g.order.service]
    const seconds = this.state.team.technicians[technician] === 'senior' ? service.seniorSeconds : service.seconds
    g.remaining = Math.ceil(seconds * speed)
  }

  delegateAdvice(id: number, index: number) {
    const guest = this.guest(id)
    const tech = this.idleTechnician()
    if (guest?.location !== 'station' || guest.order || guest.offers.length !== 3 ||
        !Number.isInteger(index) || !guest.offers[index] || tech < 0 || !canPaint(guest.offers[index].design, this.state)) return false
    this.calendar()
    this.delegate(guest, guest.offers[index], tech)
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
    if (!recipe || !hasRecipe(recipeId, this.state)) return false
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
    if (!canPaint(design, this.state)) return false
    guest.order = { ...offer, design }
    this.take(design)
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

  buyHandle(id: string, atStore = false) {
    const s = this.state
    const item = handle(id)
    if (!item || !item.price) return false
    const price = atStore ? storePrice(item.price) : item.price
    if (s.handles.includes(id) || s.level < item.level || s.cash < price) return false
    s.cash -= price
    s.spent += price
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
    // Taking away the cleaner's current chore starts their next one from the beginning.
    if (target === this.chore()) s.helperTime.cleaner = 0
    if (isPot(target)) {
      // Only a wilting plant takes water; once watered it stays fresh until tomorrow.
      if (!visiblePot(target, stationCount(s), s.decorOn) || !s.dry.includes(target)) return false
      s.dry = s.dry.filter(id => id !== target)
      if (!s.watered.includes(target)) s.watered.push(target)
    } else if (isPet(target)) {
      if (!s.petNames[target] || s.cuddled.includes(target)) return false
      s.cuddled.push(target)
    } else {
      const index = s.dirt.findIndex(spot => target === 'dirt' + spot)
      if (index < 0) return false
      s.dirt.splice(index, 1)
    }
    this.forecast()
    this.checkClosed()
    this.save()
    return true
  }

  tick(seconds: number, workdayMinutes?: ShiftLength) {
    const s = this.state
    if (!s.look) return
    this.calendar()
    if (!Number.isFinite(seconds) || seconds <= 0 || this.painting() ||
        (!s.team.greeter && s.guests.some(g => g.location === 'entrance' && g.patience < 0))) return
    this.advancing = true
    try {
      // Autosave follows active real time even on the longest day. Skip wait supplies simulation time directly.
      if (!atMidnight(s)) this.autosave += seconds
      this.advance(workdayMinutes === undefined ? seconds : simulationSeconds(s, seconds, workdayMinutes))
    } finally {
      this.advancing = false
    }
    if (this.autosave >= 1) this.save()
  }

  /** Hunger and thirst fall over `seconds` of the shift clock (half the time is passed in outside the shift). */
  private drain(seconds: number) {
    const s = this.state
    s.hunger = Math.max(0, s.hunger - hungerRate * seconds)
    s.thirst = Math.max(0, s.thirst - thirstRate * seconds)
  }

  private advance(seconds: number) {
    const s = this.state
    const time = s.helperTime
    const greeting = greetingSeconds(s)
    // Split long frames at every deadline. Only work already in progress ages during a step. The whole frame is used:
    // a long one runs on from the morning through the shift into the evening, and stops only at midnight.
    while (seconds > 0) {
      if (s.phase === 'morning') {
        const dt = Math.min(seconds, morningSeconds - s.morning)
        seconds -= dt
        this.drain(dt / 2)
        if (dt >= morningSeconds - s.morning) {
          s.morning = morningSeconds
          this.open()
        } else s.morning += dt
        continue
      }
      if (atMidnight(s)) break
      const open = s.phase === 'open'
      // A plant that came into view after its time (a new desk, the display) wilts before any work ages, so the
      // result never depends on how long the frame is.
      if (open) this.wiltDue()
      const evening = !open // closing or closed: the evening clock runs, staff or not
      const staff = s.guests.filter(g => g.staff && g.location === 'station')
      const welcome = s.team.greeter && s.guests.find(g => g.location === 'entrance')
      const payment = s.team.cashier && s.till[0]
      const chore = s.team.cleaner && this.chore()
      const toMidnight = evening ? eveningSeconds(s.stoppedAt) - s.afterHours : Infinity
      const boundary = nextArrival(s)
      const clockRate = open ? (shiftEnd - opens) / s.duration : offRate
      const toService = Math.max(0, (spa.nextServiceEvent(s) - clockMinutes(s)) / clockRate)
      const dt = Math.min(seconds, toMidnight, toService,
        open ? boundary - s.elapsed : Infinity,
        open ? this.nextWilt() - s.elapsed : Infinity,
        welcome ? greeting - time.greeter : Infinity,
        payment ? helperSeconds.cashier - time.cashier : Infinity,
        chore ? helperSeconds.cleaner - time.cleaner : Infinity,
        ...staff.map(g => g.remaining))
      seconds -= dt
      if (welcome) time.greeter += dt
      if (payment) time.cashier += dt
      if (chore) time.cleaner += dt
      for (const guest of staff) guest.remaining -= dt
      if (evening) {
        // Hunger and thirst fall at half rate outside the shift.
        this.drain(dt / 2)
        if (dt < toMidnight) s.afterHours += dt
        // Midnight, read with the same rounding as atMidnight (a step can land a hair short): the clock stops here
        // until the owner goes to bed. Save the cutoff at once.
        if (dt >= toMidnight || atMidnight(s)) {
          s.afterHours = eveningSeconds(s.stoppedAt)
          this.autosave = 1
        }
      }
      if (open) {
        s.elapsed += dt
        this.drain(dt)
        s.guests = s.guests.filter(g => {
          if ((g.location !== 'wait' && g.location !== 'entrance') || g.patience < 0) return true
          g.patience -= dt
          if (g.patience > 0) return true
          if (g === welcome) time.greeter = 0
          s.missed++
          this.autosave = 1
          return false
        })
        this.wiltDue()
        if (s.elapsed >= boundary) {
          if (s.elapsed >= s.duration) this.stopArrivals()
          else this.arrive()
          this.autosave = 1
        }
      }
      for (const guest of staff) {
        if (guest.remaining <= 0) {
          const senior = s.team.technicians[guest.technician!] === 'senior'
          this.complete(guest, senior ? balance.seniorQuality : balance.staffQuality)
        }
      }
      if (welcome && time.greeter >= greeting) this.greet(welcome.id)
      if (payment && time.cashier >= helperSeconds.cashier) this.checkout(payment)
      if (chore && time.cleaner >= helperSeconds.cleaner) {
        time.cleaner = 0
        this.care(chore as CareTarget)
      }
      if (spa.advanceServiceShops(s)) {
        if (s.phase === 'closed' && s.report?.day === s.day) s.report = this.snapshot()
        this.autosave = 1
      }
    }
  }

  buyFood(id: string) {
    const s = this.state
    const food = foodById(id)
    if (!food || food.price > s.cash || s.bag.length >= bagSize) return false
    return this.keepOrUndo(() => {
      s.cash -= food.price
      s.spent += food.price
      s.bag.push(food.id)
    })
  }

  useItem(slot: number) {
    const s = this.state
    const food = Number.isInteger(slot) ? foodById(s.bag[slot]) : undefined
    if (!food) return false
    return this.keepOrUndo(() => {
      s.hunger = Math.min(100, s.hunger + food.hunger)
      s.thirst = Math.min(100, s.thirst + food.thirst)
      if (food.stamina) s.stamina = Math.min(staminaMax(s.strength), s.stamina + food.stamina)
      s.bag.splice(slot, 1)
    })
  }

  dropItem(slot: number) {
    const s = this.state
    if (!Number.isInteger(slot) || slot < 0 || slot >= s.bag.length) return false
    return this.keepOrUndo(() => s.bag.splice(slot, 1))
  }

  /** The owner walked: Stamina falls by the metre (never below 0). The next autosave keeps it. */
  walk(metres: number) {
    if (!Number.isFinite(metres) || metres <= 0) return
    const s = this.state
    s.stamina = Math.max(0, s.stamina - metres * staminaPerMetre)
  }

  /**
   * A finished gym game: pay its Stamina, fill the Strength ring and level up, in one write. Refused when tired or at
   * level 10. A failed write puts all three body fields back, so no level can reach a later autosave.
   */
  train(result: Result): 'trained' | 'tired' | 'top' | 'unsaved' {
    const s = this.state
    const refusal = canTrain(s)
    if (refusal !== 'ok') return refusal
    const before = { stamina: s.stamina, strength: s.strength, strengthProgress: s.strengthProgress }
    Object.assign(s, trained(s, result))
    if (this.save()) return 'trained'
    Object.assign(s, before)
    return 'unsaved'
  }

  /** Pay Stamina when a valid lesson finishes; a passed lesson is permanent. */
  studySpa(lesson: Lesson, score: number) {
    const s = this.state
    return this.studyService(lesson, score, lessons, s.spaLessons, next => { s.spaLessons = next })
  }

  studyPerfume(lesson: PerfumeLesson, score: number) {
    const s = this.state
    return this.studyService(lesson, score, perfumeLessons, s.perfumeLessons, next => { s.perfumeLessons = next })
  }

  private studyService<L extends string>(lesson: L, score: number, required: readonly L[], current: L[],
    update: (passed: L[]) => void): 'passed' | 'failed' | 'tired' | 'done' | 'unsaved' {
    if (!required.includes(lesson) || !Number.isFinite(score) || score < 0 || score > 100) return 'failed'
    const s = this.state
    if (current.includes(lesson)) return 'done'
    if (s.stamina < lessonCost) return 'tired'
    const stamina = s.stamina
    const passed = score >= passScore
    s.stamina -= lessonCost
    if (passed) update([...current, lesson])
    if (this.save()) return passed ? 'passed' : 'failed'
    s.stamina = stamina
    update(current)
    return 'unsaved'
  }

  /** The City Hall permit uses the wallet and today's purchases, in the same write as the unlock. */
  buySpaPermit() {
    return this.buyServicePermit('spaPermit', lessons.every(lesson => this.state.spaLessons.includes(lesson)))
  }

  buyPerfumePermit() {
    return this.buyServicePermit('perfumePermit', perfumeLessons.every(lesson => this.state.perfumeLessons.includes(lesson)))
  }

  private buyServicePermit(key: 'spaPermit' | 'perfumePermit', trained: boolean): 'issued' | 'untrained' | 'poor' | 'done' | 'unsaved' {
    const s = this.state
    if (s[key]) return 'done'
    if (!trained) return 'untrained'
    if (s.cash < permitCost) return 'poor'
    const before = { cash: s.cash, spent: s.spent }
    s.cash -= permitCost
    s.spent += permitCost
    s[key] = true
    if (this.save()) return 'issued'
    Object.assign(s, before)
    s[key] = false
    return 'unsaved'
  }

  openSpa(lot: RentalLot = 'shop') {
    const s = this.state
    return this.openServiceShop('spa', lot, s.spaPermit && lessons.every(lesson => s.spaLessons.includes(lesson)))
  }

  openPerfume(lot: RentalLot) {
    const s = this.state
    return this.openServiceShop('perfume', lot, s.perfumePermit && perfumeLessons.every(lesson => s.perfumeLessons.includes(lesson)))
  }

  private openServiceShop(id: spa.ServiceShopId, lot: RentalLot, qualified: boolean) {
    const s = this.state
    const shops = [s.spa, s.perfume].filter(shop => shop !== null)
    const price = spa.servicePrices[id].lease
    if (!s.look || !qualified || s[id] || !rentalLots.includes(lot) || shops.some(shop => shop.lot === lot) ||
        !managersReady([s, ...shops]) || s.cash < price) return false
    return this.saveShopAction(id, draft => {
      const now = clockMinutes(draft)
      if (id === 'spa') draft.spa = spa.freshShop(id, lot, now, draft.day)
      else draft.perfume = perfume.freshPerfume(lot, now, draft.day)
      draft.cash -= price
      return true
    })
  }

  beginSpa() { return this.beginServiceShop('spa') }
  finishSpa(score: number) { return this.saveShopAction('spa', s => spa.finishSpa(s, score)) }
  collectSpa() { return this.saveShopAction('spa', s => spa.collectShop(s, s.spa)) }
  stockSpa() { return this.stockServiceShop('spa') }
  hireSpa(role: spa.SpaRole) { return this.hireServiceShop('spa', role) }
  manageSpa() { return this.manageServiceShop('spa') }

  beginPerfume(id?: number) { return this.saveShopAction('perfume', s => perfume.beginPerfume(s, s.perfume, id)) }
  measurePerfume(formula: Formula, id?: number) { return this.saveShopAction('perfume', s => perfume.measurePerfumeFormula(s, s.perfume, formula, id)) }
  finishPerfume(blend: Blend, id?: number) { return this.saveShopAction('perfume', s => perfume.finishPerfumeBlend(s, s.perfume, blend, id)) }
  pickPerfumeDrop(id: number, ingredient: perfume.PerfumeIngredient) {
    return this.saveShopAction('perfume', s => perfume.pickPerfumeDrop(s, s.perfume, id, ingredient))
  }
  dispensePerfume(id: number) { return this.saveShopAction('perfume', s => perfume.dispensePerfume(s, s.perfume, id)) }
  discardPerfumePickup(id: number) { return this.saveShopAction('perfume', s => perfume.discardPerfumePickup(s.perfume, id)) }
  discardPerfumeMix(id: number) { return this.saveShopAction('perfume', s => perfume.discardPerfumeMix(s.perfume, id)) }
  queuePerfumeWrap(id: number) { return this.saveShopAction('perfume', s => perfume.queuePerfumeWrap(s, s.perfume, id)) }
  wrapPerfume(id: number, paper: Paper, decoration: Decoration) {
    return this.saveShopAction('perfume', s => perfume.wrapPerfume(s, s.perfume, id, paper, decoration))
  }
  collectPerfume(id?: number) { return this.saveShopAction('perfume', s => perfume.collectPerfume(s, s.perfume, id)) }
  buyPerfumeDesk() { return this.saveShopAction('perfume', s => perfume.buyPerfumeDesk(s, s.perfume)) }
  buyPerfumeSupply(ingredient: perfume.PerfumeIngredient, bulk = false) {
    return this.saveShopAction('perfume', s => perfume.buyPerfumeSupply(s, s.perfume, ingredient, bulk))
  }
  stockPerfume() {
    return this.saveShopAction('perfume', s => !!s.perfume && perfume.perfumeIngredients.every(id =>
      perfume.buyPerfumeSupply(s, s.perfume, id)))
  }
  setPerfumeRestock(on: boolean) {
    return this.saveShopAction('perfume', s => {
      if (!s.perfume?.team.manager || typeof on !== 'boolean' || s.perfume.restockOn === on) return false
      s.perfume.restockOn = on
      return true
    })
  }
  carePerfume(target: CareTarget) { return this.saveShopAction('perfume', s => perfume.carePerfume(s, s.perfume, target)) }
  hirePerfume(role: perfume.PerfumeRole) { return this.saveShopAction('perfume', s => perfume.hirePerfume(s, s.perfume, role)) }
  managePerfume() { return this.saveShopAction('perfume', s => perfume.managePerfume(s, s.perfume)) }
  furnishShop(id: spa.ServiceShopId, item: spa.ShopFinish | 'cabinet') {
    return (id === 'spa' || id === 'perfume') && this.saveShopAction(id, s => spa.furnishShop(s, s[id], item))
  }

  private beginServiceShop(id: spa.ServiceShopId) { return this.saveShopAction(id, s => spa.beginShop(s, s[id])) }
  private stockServiceShop(id: spa.ServiceShopId) { return this.saveShopAction(id, s => spa.stockShop(s, s[id])) }
  private hireServiceShop(id: spa.ServiceShopId, role: spa.SpaRole) { return this.saveShopAction(id, s => spa.hireShop(s, s[id], role)) }
  private manageServiceShop(id: spa.ServiceShopId) { return this.saveShopAction(id, s => spa.manageShop(s, s[id])) }

  private saveShopAction(id: spa.ServiceShopId, change: (draft: State) => boolean) {
    const live = this.state
    const draft: State = { ...live, [id]: structuredClone(live[id]) }
    if (!change(draft)) return false
    this.state = draft
    try {
      if (draft.phase === 'closed' && draft.report?.day === draft.day) draft.report = this.snapshot()
      if (!this.save()) return false
      Object.assign(live, draft)
      return true
    } finally {
      this.state = live
    }
  }

  /** The Décor store's music box. Only the store offers it (src/ui/music-box.ts); the unlock is the owner's, for good. */
  buyMusicBox(): 'bought' | 'owned' | 'coins' | 'unsaved' {
    const s = this.state
    if (s.musicBox) return 'owned'
    if (s.cash < musicBoxPrice) return 'coins'
    const before = { cash: s.cash, spent: s.spent, musicBox: s.musicBox }
    s.cash -= musicBoxPrice
    s.spent += musicBoxPrice
    s.musicBox = true
    if (this.save()) return 'bought'
    Object.assign(s, before)
    return 'unsaved'
  }

  /**
   * The Décor store's staff uniform unlock: the owner's, for good, and valid in every store. Only the store offers it
   * (src/ui/uniform.ts). It stores no pair: each store wears the default pair until setUniform.
   */
  buyUniform(): 'bought' | 'owned' | 'coins' | 'unsaved' {
    const s = this.state
    if (s.uniformUnlock) return 'owned'
    if (s.cash < uniformPrice) return 'coins'
    const before = { cash: s.cash, spent: s.spent, uniformUnlock: s.uniformUnlock }
    s.cash -= uniformPrice
    s.spent += uniformPrice
    s.uniformUnlock = true
    if (this.save()) return 'bought'
    Object.assign(s, before)
    return 'unsaved'
  }

  /** A store's uniform and apron colours (palette ids); one write, and a failed write puts the previous pair back exactly. */
  setUniform(store: string, pair: UniformPair): 'set' | 'same' | 'locked' | 'invalid' | 'unsaved' {
    const s = this.state
    if (!s.uniformUnlock) return 'locked'
    const value = pair as Partial<UniformPair> | null
    if (!isKnownStore(store) || (store === spaStore && !s.spa) || (store === perfumeStore && !s.perfume) ||
        !value || typeof value !== 'object' || !apronReadable(value.uniform, value.apron)) return 'invalid'
    const next = { uniform: value.uniform!, apron: value.apron! }
    const current = this.uniformFor(store)!
    if (current.uniform === next.uniform && current.apron === next.apron) return 'same'
    const had = Object.hasOwn(s.uniforms, store), previous = s.uniforms[store]
    s.uniforms[store] = next
    if (this.save()) return 'set'
    if (had) s.uniforms[store] = previous
    else delete s.uniforms[store]
    return 'unsaved'
  }

  uniformFor(store: string): UniformPair | null {
    const s = this.state
    if (!s.uniformUnlock || !isKnownStore(store) || (store === spaStore && !s.spa) || (store === perfumeStore && !s.perfume)) return null
    return { ...(Object.hasOwn(s.uniforms, store) ? s.uniforms[store] : defaultUniform) }
  }

  /** Food changes save at once; when the save fails (storage full, a newer save elsewhere) the change is undone. */
  private keepOrUndo(change: () => void) {
    const s = this.state
    const before = { cash: s.cash, spent: s.spent, hunger: s.hunger, thirst: s.thirst, stamina: s.stamina, bag: [...s.bag] }
    change()
    if (this.save()) return true
    Object.assign(s, before)
    return false
  }

  /**
   * The owner walks out of the salon. Day one's first guest waits at the door without limit only while the owner is
   * there to welcome her; once the owner leaves she gets an ordinary guest's patience, so the clock runs on and she
   * leaves if nobody greets her. Her patience is set once, so coming back and walking out again does not renew it.
   */
  stepOut() {
    let changed = false
    for (const guest of this.state.guests) if (guest.location === 'entrance' && guest.patience < 0) {
      guest.patience = balance.patience
      changed = true
    }
    if (changed) this.save()
    return changed
  }

  closeEarly() {
    if (this.state.phase !== 'open' || this.painting()) return false
    this.stopArrivals()
    this.save()
    return true
  }

  private stopArrivals() {
    const s = this.state
    // The evening clock runs from here: 17:00, or the minute the owner closed early.
    s.stoppedAt = s.spa || s.perfume ? clockMinutes(s) : Math.floor(clockMinutes(s))
    s.afterHours = 0
    s.phase = 'closing'
    s.helperTime.greeter = 0
    s.missed += s.guests.filter(g => g.location === 'entrance').length
    s.guests = s.guests.filter(g => g.location !== 'entrance')
    this.checkClosed()
  }

  /** The cleaner's next chore: the plant that has been dry longest, else the oldest dirty spot. */
  private chore(): CareTarget | null {
    const s = this.state
    return s.dry[0] ?? (s.dirt.length ? `dirt${s.dirt[0]}` : null)
  }

  /** Wilt every shown plant whose time has come. */
  private wiltDue() {
    const s = this.state
    const wilting = this.thirsty().filter(id => this.wiltAt(id) <= s.elapsed + 1e-9)
    if (!wilting.length) return
    const before = this.chore()
    s.dry.push(...wilting)
    // A plant comes before a dirty spot: a cleaner who was sweeping turns to the plant from the start.
    if (this.chore() !== before) s.helperTime.cleaner = 0
    this.forecast()
    this.autosave = 1
  }

  /** When a plant wilts today, in shift seconds. */
  private wiltAt(id: Pot) {
    return wiltShare(this.state.day, id) * this.state.duration
  }

  /** Plants that are shown and still scheduled to wilt today. */
  private thirsty() {
    const s = this.state
    // Use the full pot list so adding a desk or showing the display never shifts the spared slots.
    return potIds.filter((id, ordinal) => visiblePot(id, stationCount(s), s.decorOn)
      && !s.dry.includes(id) && !s.watered.includes(id) && !(s.team.cleaner && cleanerSpares(s.day, ordinal)))
  }

  private nextWilt() {
    return Math.min(Infinity, ...this.thirsty().map(id => this.wiltAt(id)).filter(at => at > this.state.elapsed))
  }

  private checkClosed() {
    const s = this.state
    if (!s.guests.length && s.phase === 'closing' && !(s.team.cleaner && (s.dry.length || s.dirt.length))) {
      s.phase = 'closed'
      s.report = this.snapshot()
    }
  }

  private forecast() {
    const s = this.state
    const average = s.receipts.length ? s.receipts.reduce((total, b) => total + b.stars, 0) / s.receipts.length : 3
    const baseline = 6 + 2 * (stationCount(s) - 1)
    const display = s.display === null ? 0 : s.display === s.season ? 1 : -1
    // A plant put away with its décor no longer wilts on the floor. If the cleaner was on it, her next chore starts
    // from the beginning.
    const chore = this.chore()
    s.dry = s.dry.filter(id => visiblePot(id, stationCount(s), s.decorOn))
    if (this.chore() !== chore) s.helperTime.cleaner = 0
    s.cleanliness = Math.max(0, 100 - 15 * s.dirt.length - 25 * s.dry.length)
    const penalty = s.cleanliness < 80 ? 1 : 0
    s.forecast = Math.min(baseline + 3, Math.max(2, baseline + Math.round(average) - 3 + display - penalty))
  }

  /** Start the closing report's day over at 07:00: no guest, no bills (endDay settled them). */
  private resetDay() {
    const s = this.state
    this.calendar()
    this.forecast()
    Object.assign(s, { day: s.day + 1, elapsed: 0, phase: 'morning', morning: 0, afterHours: 0, expected: s.forecast,
      arrivalGroup: stationCount(s), arrived: 0, roster: dayOrder(s.day + 1), rosterFrom: 0,
      missed: 0, declined: 0, receipts: [], substitutes: [], spent: 0, cuddled: [], watered: [], trend: collection(this.now()) })
    Object.assign(s.restock, { spent: 0, orders: 0 })
    spa.resetServiceDay(s.spa)
    perfume.resetPerfumeDay(s.perfume, s.day)
    resetDaily(s)
    this.forecast()
  }

  /** 09:00: élan opens and the first guest of the day arrives, once. */
  private open() {
    const s = this.state
    s.phase = 'open'
    s.elapsed = 0
    this.arrive()
    spa.advanceServiceShops(s)
    this.autosave = 1
  }

  /**
   * Settle the day's bills, the only place they are paid. With `loans`, borrow first while short (bedtime);
   * without, a shortfall refuses. Finalizes the report with what was paid and borrowed.
   */
  private endDay(loans: boolean) {
    const s = this.state
    if (s.phase !== 'closed') return false
    const debt = s.studio.debt
    if (loans) while (bills(s).shortfall && borrow(s)) { /* one loan at a time until the bills are covered */ }
    const due = bills(s).total
    if (!settleDay(s)) return false
    const report = this.snapshot()
    const loan = s.studio.debt - debt
    s.report = { ...report, billsDue: due, billsPaid: due, loan, debt: s.studio.debt, loanUnread: loan > 0 || report.loanUnread,
      spa: report.spa ? { ...report.spa, billsPaid: report.spa.billsDue } : null,
      perfume: report.perfume ? { ...report.perfume, billsPaid: report.perfume.billsDue } : null }
    return true
  }

  /** Whether the bed can end the day: only once élan has closed, and not straight after waking. */
  canSleep(): 'ok' | 'morning' | 'open' {
    const phase = this.state.phase
    return phase === 'closed' && spa.spaPhase(this.state) === 'closed' ? 'ok' : phase === 'morning' ? 'morning' : 'open'
  }

  /** Midnight has come and the owner has not gone to bed: the day must end now, staff and guests or not. */
  get bedtimeDue() {
    return atMidnight(this.state)
  }

  /** The last write to the save failed (the save on disk is older than the game in memory). */
  get unsaved() {
    return !this.lastSave
  }

  /**
   * Go to bed: close for the night if midnight forced it, pay the bills (borrowing if short), and wake at 07:00 the
   * next day. Runs on a staged copy and publishes it only after its one storage write succeeds: a failure leaves the
   * game and the save as they were.
   */
  sleep(): 'slept' | 'refused' | 'unsaved' {
    if (this.canSleep() !== 'ok' && !this.bedtimeDue) return 'refused'
    const live = this.state
    this.state = structuredClone(live)
    this.advancing = true // save() only flags the autosave while advancing: the one write is below
    this.night = true // nobody is seated during the night close
    let saved = false
    try {
      if (this.bedtimeDue && this.state.phase !== 'closed') this.closeForNight()
      if (this.bedtimeDue) spa.closeServiceShopsForNight(this.state)
      this.state.bedtime = Math.min(midnight, Math.floor(clockMinutes(this.state)))
      if (!this.endDay(true)) return 'refused'
      this.resetDay()
      // A night's sleep: Stamina back to the full tank, in the same one write.
      this.state.stamina = staminaMax(this.state.strength)
      saved = persist(this.store, this.state)
      this.lastSave = saved
      return saved ? 'slept' : 'unsaved'
    } finally {
      this.advancing = false
      this.night = false
      if (saved) this.autosave = 0
      else this.state = live
    }
  }

  /**
   * Midnight with élan still finishing up: staff finish their sets, the till pays in order, everyone else is missed
   * and the chores wait for tomorrow.
   */
  private closeForNight() {
    const s = this.state
    for (const guest of s.guests.filter(g => g.staff && g.location === 'station')) {
      const senior = s.team.technicians[guest.technician!] === 'senior'
      this.complete(guest, senior ? balance.seniorQuality : balance.staffQuality)
    }
    while (s.till.length) if (!this.checkout(s.till[0])) break
    s.missed += s.guests.length
    s.guests = []
    s.till = []
    s.helperTime.greeter = 0
    s.phase = 'closed'
    s.report = this.snapshot()
  }

  /** Today's report, keeping its read status while nothing the player saw in it has changed since. */
  private snapshot(): DayReport {
    const s = this.state
    const now = reportOf(s)
    const old = s.report
    return old && activity(old) === activity(now) ? { ...now, unread: old.unread, loanUnread: old.loanUnread } : now
  }

  /** The closing report has been read (in the salon, or at waking). */
  readReport() {
    // Closed for the night, the panel shows the report live (evening purchases included): mark that one read, not
    // the copy taken at closing, so bedtime does not count what the player just read as news.
    if (this.state.phase === 'closed' && this.state.report?.day === this.state.day) this.state.report = this.snapshot()
    const r = this.state.report
    if (!r || (!r.unread && !r.loanUnread)) return
    r.unread = false
    r.loanUnread = false
    this.save()
  }

  nextDay() {
    if (this.canSleep() !== 'ok') return false
    const live = this.state
    this.state = structuredClone(live)
    try {
      if (!this.endDay(false)) return false
      this.resetDay()
      this.open()
      if (!this.save() && this.store) return false
      Object.assign(live, this.state)
      return true
    } finally {
      this.state = live
    }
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
    s.helperTime.cashier = 0
    s.guests = s.guests.filter(g => g !== guest)
    s.receipts.push(guest.bill)
    const paid = s.receipts.length
    const mark = Math.floor((paid - 1) / 2)
    if (paid % 2 === 1 && !(s.team.cleaner && cleanerSpares(s.day, mark))) {
      // Each opportunity advances through the day's order of spots, skipping spots that are still dirty.
      const order = floorSpots(stationCount(s)).sort((a, b) => mix(s.day * 53 + a) - mix(s.day * 53 + b))
      const spot = order.map((_, i) => order[(mark + i) % order.length]).find(index => !s.dirt.includes(index))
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
