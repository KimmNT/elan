/** import { Salon, shop } from './game/salon.ts'
 *  const game = new Salon() // loads localStorage, auto-saves actions + clock
 *  game.tick(deltaSeconds, workdayMinutes); const s = game.state // read only, re-read after actions
 *  import type { Guest, Offer, Design, Item } from './game/api.ts'
 *  No travel callbacks. Greet -> station (or wait -> station), finish -> till.
 *  Animate toward the current location. Remove the guest on checkout.
 */
import type { DirtSpot, Pet, PlantStyle, Pot } from '../content/home.ts'
import type { Studio } from './studio.ts'
import type { ShiftLength } from './shift-preference.ts'
import type { Look } from '../content/wardrobe.ts'
import type { UniformPair } from '../content/uniform.ts'
import type { Lesson } from '../content/study.ts'
import type { Perfume, PerfumeBill, ServiceShopId, ShopFinish, Spa, SpaBill, SpaRole } from './spa.ts'
import type { PerfumeIngredient, PerfumeRole } from './perfume.ts'
import type { Blend, Decoration, Formula, Paper, PerfumeLesson } from '../content/perfume.ts'
import type { RentalLot } from '../town/layout.ts'
export type Item = 'decor' | 'lamp' | 'speed' | 'desk' | 'wing' | 'fourth' | 'tech' | 'senior' | Exclude<PlantStyle, 'sage'>
export type CareTarget = Pot | Pet | DirtSpot
export type Rank = 'junior' | 'senior'
export type Helper = 'greeter' | 'cashier' | 'cleaner'
export type Role = Rank | Helper
export interface Team {
  technicians: Rank[]
  greeter: boolean
  cashier: boolean
  cleaner: boolean
  manager: boolean
}
export type Service = 'classic' | 'gel'
/** One item's reorder rule. Items without a stored rule use the default: on, under 2 sets, one bottle or pack. */
export interface RestockRule {
  on: boolean
  under: number // reorder when fewer than this many sets are left, 1-5
  amount: 'single' | 'case' // one bottle or pack, or a case of five
}
export interface Restock {
  on: boolean // the master Auto-restock switch, off until the player turns it on
  limit: number // most coins automatic orders may spend in a day
  rules: Record<string, RestockRule>
  spent: number // coins spent on automatic orders today
  orders: number // automatic orders today
}
export interface Design {
  id: string
  name: string
  color: string // CSS hex
  shade: string // color label
  accent: string // Plain, Glitter, Daisies, Hearts or seasonal art
  tags: string[]
  event?: string // event that enables the seasonal premium
}
export interface Offer {
  kind: 'Direct' | 'Favorite' | 'Wild card' | 'Seasonal'
  service: Service
  design: Design
  price: number // includes art + seasonal, excludes tip + room bonus
  tip: number // potential
  bonus: number // potential room bonus
  base: number
  art: number
  seasonal: number
}
export interface Bill extends Offer {
  guestId: number
  name: string
  quality: number
  fit: number
  score: number
  stars: number // review, 1-5
  reputation: number // earned at checkout
  comment: string
  staff: boolean
  technician?: number // index in the roster, retained through checkout for payroll
  total: number // price + actual tip + bonus
}
export interface Guest {
  id: number
  name: string
  favorites: string[]
  location: 'entrance' | 'wait' | 'station' | 'till'
  station: 0 | 1 | 2 | 3 | null
  patience: number // seconds remaining, -1 for tutorial
  offers: Offer[] // one direct or three recommendations
  originalDesign?: Design // before a manual polish change
  order: Offer | null // confirmed, resume painting after reload
  staff: boolean
  technician?: number // index in the roster, retained through checkout for payroll
  remaining: number // staff seconds
  bill: Bill | null
}
/** A day's closing report, kept so it can be read after the day has ended (at waking, in town). */
export interface DayReport {
  day: number
  receipts: Bill[]
  missed: number
  declined: number
  substitutes: State['substitutes']
  spent: number
  restockSpent: number
  restockOrders: number
  cleanliness: number
  display: string | null
  billsDue: number
  billsPaid: number // set when the day is settled at bedtime
  loan: number // taken at bedtime to pay the bills
  debt: number
  level: number
  reputation: number
  unread: boolean
  loanUnread: boolean
  spa?: SpaDayReport | null
  perfume?: PerfumeDayReport | null
}
export interface SpaDayReport<B extends SpaBill = SpaBill> {
  receipts: B[]
  missed: number
  spent: number
  earned: number
  restockSpent: number
  restockOrders: number
  rent: number
  wages: number
  billsDue: number
  billsPaid: number
  level: number
  reputation: number
}
export type PerfumeDayReport = SpaDayReport<PerfumeBill>
export interface State {
  ownerName: string // empty before setup
  look: Look | null // null until the owner is created, including on older saves
  wardrobe: string[] // purchased IDs only, starter options are always available
  day: number // 1-based
  elapsed: number // seconds
  duration: number
  phase: 'morning' | 'open' | 'closing' | 'closed' // morning: 07:00–09:00, before the first guest
  morning: number // simulation seconds since waking at 07:00, while the phase is morning
  stoppedAt: number // clock minute arrivals stopped (17:00, or earlier after Close early)
  afterHours: number // simulation seconds since arrivals stopped, capped at midnight
  bedtime: number // clock minute the owner went to bed the night before
  report: DayReport | null // the closing report, kept until it has been read, through the night
  dry: Pot[] // wilting plants, longest dry first
  watered: Pot[] // plants that wilted today and were watered: fresh until tomorrow
  plants: PlantStyle
  petNames: Partial<Record<Pet, string>>
  cuddled: Pet[]
  dirt: number[] // occupied dirt spots (floorSpots), oldest first
  cleanliness: number // below 80 costs one guest tomorrow
  expected: number
  arrivalGroup: number // fixed at opening so buying a desk never moves today's arrivals
  arrived: number
  roster?: number[] // the day's guest order as profile indexes, read by `arrived`; see src/game/roster.ts
  rosterFrom?: number // guests who came in the old fixed order before the day had a roster; 0 for days that began with one
  missed: number
  declined: number // guests whose request the owner turned down today
  guests: Guest[]
  till: number[] // guest ids in checkout order
  receipts: Bill[] // paid today
  spent: number
  cash: number
  reputation: number
  level: number
  owned: Item[] // 'tech' and 'senior' mirror roster presence for older shop controls
  team: Team
  helperTime: Record<Helper, number> // seconds spent on each current task
  lampOn: boolean // brass lamp equipped
  decorOn: boolean // floral arrangement equipped
  studio: Studio
  supplies: string[] // every priced supply ever bought; free supplies are implicit
  units: Record<string, number> // units left of bought polish (bottles of 50) and art (packs of 25)
  substitutes: { name: string; wanted: string; got: string }[] // today's guests whose set staff swapped for lack of stock
  restock: Restock // Manager mode reorders; the rules stay, spent and orders reset each day
  handles: string[] // purchased brush handle IDs; the monogram is always available
  handle: string // brush handle in use
  lookbook: Design[]
  history: Record<string, Bill[]> // last four paid visits per guest
  forecast: number // next shift guest count
  trend: string // featured room collection
  season: string // current UTC season, e.g. Christmas
  display: string | null // indoor display; null = everyday, non-null unequal to season = expired
  hunger: number // 0–100, falls with the shift clock; below 25 the owner walks slower
  thirst: number // 0–100, as hunger
  bag: string[] // food ids, one per slot, at most 12
  stamina: number // 0 to staminaMax(strength); walking and gym games drain it, sleep and energy drinks restore it; below 25 the owner walks slower
  strength: number // whole level, 1 to 10; sets the stamina tank (the gym raises it)
  strengthProgress: number // 0–1 toward the next Strength level
  musicBox: boolean // bought once at the Décor store: manual or automatic music season (version 16)
  // Version 17. The owner-wide staff uniform unlock (bought once at the Décor store, good in every store) and each store's
  // chosen pair, as palette ids from src/content/uniform.ts (never colours). A store with no pair wears the default pair.
  uniformUnlock: boolean
  uniforms: Record<string, UniformPair>
  spaLessons: Lesson[] // permanent passes from Library lessons
  spaPermit: boolean // issued once by City Hall after all three lessons
  spa: Spa | null
  perfumeLessons: PerfumeLesson[]
  perfumePermit: boolean
  perfume: Perfume | null
}
export interface ShopItem { id: Item; name: string; price: number; level: number; description: string }
// export const shop: ShopItem[] from salon.ts
export interface SalonGame {
  readonly state: State
  setLook(look: Look, name?: string): boolean // gender is fixed after first confirmation
  buyFashion(id: string): boolean
  /** Pass the workday length for real frames. Omit it for simulation time, including Skip wait. */
  tick(seconds: number, workdayMinutes?: ShiftLength): void
  setPlants(style: PlantStyle): boolean
  adopt(id: Pet): boolean
  namePet(id: Pet, name: string): boolean
  care(target: CareTarget): boolean // available through closing, except while painting
  greet(id: number): boolean
  chooseStyle(guestId: number, recipeId: string): boolean // change an unconfirmed direct request, then call start
  // Direct requests go to an idle technician automatically. Manager mode automatically selects the favorite.
  delegateAdvice(id: number, index: number): boolean
  // Use guest.offers[index]. Optional lookbook design id to reuse. Refused while a named set lacks supplies.
  start(id: number, index?: number, designId?: string): boolean
  decline(id: number): boolean // seated or waiting guest before painting; no penalty, counted in state.declined
  setShade(id: number, color: string): boolean
  finish(id: number, quality: number): Bill | null
  saveDesign(id: number): boolean // guest id, accepts pending or paid bills today
  checkout(id: number): Bill | null // only front id can pay
  buy(item: Item): boolean
  hire(role: Role): boolean
  promote(index: number): boolean
  setManager(on: boolean): boolean
  // A bottle or pack, or a case of five for the price of four. At the Nail supply store in town: 15% off, rounded.
  buySupply(id: string, wholeCase?: boolean, atStore?: boolean): boolean
  setRestock(change: { on?: boolean; limit?: number }): boolean // Manager mode only
  setRestockRule(id: string, change: Partial<RestockRule>): boolean // a bought polish or art only
  buyHandle(id: string, atStore?: boolean): boolean
  useHandle(id: string): boolean // owned or free handles only
  equip(item: 'decor' | 'lamp', active: boolean): boolean
  applyFinish(kind: 'wall' | 'floor', id: string, hex?: string): boolean
  borrow(): boolean
  repay(amount: number): boolean
  setDisplay(seasonal: boolean): boolean // after buying decor, free switch: true = current season, false = everyday
  // Phase 4. Each saves at once, so a town trip before Manager mode keeps it. buyFood refuses without coins or a free
  // slot; the town menu is its only caller.
  buyFood(id: string): boolean
  useItem(slot: number): boolean // eat or drink: raises hunger and thirst up to 100, stamina up to staminaMax(strength) when provided
  dropItem(slot: number): boolean
  // The owner walked `metres` (salon floor, street or a room): Stamina falls by staminaPerMetre each, never below 0.
  // Kept by the next autosave, not written at once.
  walk(metres: number): void
  // A finished gym game (src/content/gym.ts): costs Stamina, fills the Strength ring, levels up with carry-over. One
  // write; refused when tired or at level 10; on a failed write nothing changes. Show a reward only for 'trained'.
  train(result: 'ok' | 'good' | 'great'): 'trained' | 'tired' | 'top' | 'unsaved'
  // Call on lesson completion. Invalid lesson/score input is 'failed' without a Stamina charge.
  studySpa(lesson: Lesson, score: number): 'passed' | 'failed' | 'tired' | 'done' | 'unsaved'
  buySpaPermit(): 'issued' | 'untrained' | 'poor' | 'done' | 'unsaved'
  openSpa(lot?: RentalLot): boolean
  beginSpa(): boolean
  finishSpa(score: number): boolean
  collectSpa(): boolean
  stockSpa(): boolean
  hireSpa(role: SpaRole): boolean
  manageSpa(): boolean
  studyPerfume(lesson: PerfumeLesson, score: number): 'passed' | 'failed' | 'tired' | 'done' | 'unsaved'
  buyPerfumePermit(): 'issued' | 'untrained' | 'poor' | 'done' | 'unsaved'
  openPerfume(lot: RentalLot): boolean
  beginPerfume(id?: number): boolean
  measurePerfume(formula: Formula, id?: number): boolean
  finishPerfume(blend: Blend, id?: number): boolean
  pickPerfumeDrop(id: number, ingredient: PerfumeIngredient): boolean
  dispensePerfume(id: number): boolean
  discardPerfumePickup(id: number): boolean
  discardPerfumeMix(id: number): boolean
  queuePerfumeWrap(id: number): boolean
  wrapPerfume(id: number, paper: Paper, decoration: Decoration): boolean
  collectPerfume(id?: number): boolean
  buyPerfumeDesk(): boolean
  buyPerfumeSupply(ingredient: PerfumeIngredient, bulk?: boolean): boolean
  setPerfumeRestock(on: boolean): boolean
  carePerfume(target: CareTarget): boolean
  stockPerfume(): boolean
  hirePerfume(role: PerfumeRole): boolean
  managePerfume(): boolean
  furnishShop(id: ServiceShopId, item: ShopFinish | 'cabinet'): boolean
  // Charges once and saves coins, spent and the box in one write; a failed write puts all three back.
  buyMusicBox(): 'bought' | 'owned' | 'coins' | 'unsaved'
  // The staff uniform unlock (owner-wide): charges once and saves coins, spent and the unlock in one write; a failed write
  // puts all three back. No pair is stored: every store starts on the default pair until setUniform.
  buyUniform(): 'bought' | 'owned' | 'coins' | 'unsaved'
  // A store's uniform and apron colours. 'locked' before the unlock, 'invalid' for an unknown store or a pair that is not
  // a known, readable uniform and apron, 'same' when nothing changes. One write; a failed write restores the previous
  // pair exactly (including "no pair stored").
  setUniform(store: string, pair: UniformPair): 'set' | 'same' | 'locked' | 'invalid' | 'unsaved'
  // The pair a store's staff wear (a fresh copy), or null without the unlock or for an unknown store.
  uniformFor(store: string): UniformPair | null
  closeEarly(): boolean // stop arrivals and finish welcomed guests
  stepOut(): boolean // the owner walks out: day one's first guest gets ordinary patience (once); saves if changed
  nextDay(): boolean // only when closed
  canSleep(): 'ok' | 'morning' | 'open' // the bed works only once élan has closed
  readonly bedtimeDue: boolean // midnight: the day must end now
  readonly unsaved: boolean // the last save failed
  sleep(): 'slept' | 'refused' | 'unsaved' // end the day at the bed or at midnight; one write, nothing changes on failure
  readReport(): void // the stored closing report has been read
  save(): boolean // explicit flush, e.g. pagehide
  reset(): void
}
