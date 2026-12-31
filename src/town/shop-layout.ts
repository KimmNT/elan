import { roomPaths } from './room-paths.ts'
import type { Point } from './paths.ts'
import type { RentalBusiness } from './layout.ts'
import type { IndoorFrame } from '../world/indoor-view.ts'
import type { Pot } from '../content/home.ts'
import { perfumeMaxGuests } from '../game/perfume.ts'
import { scentBarSize } from '../perfume/fixtures.ts'

export const point = (x: number, z: number) => ({ x, z })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const mixingStations = ['bench', 'bench1', 'bench2', 'bench3'] as const
export const greetingStations = ['guest', 'guest1', 'guest2', 'guest3'] as const
export type MixingStation = typeof mixingStations[number]
export type GreetingStation = typeof greetingStations[number]
type CoreStation = 'guest' | 'bench' | 'computer' | 'till' | 'door'
export type ShopCare = Pot | `dirt${number}`
export type Station = CoreStation | MixingStation | GreetingStation | 'wrap' | ShopCare
export type Spot = { stand: Point; at: Point; height: number; label: string; icon: string }
export type ShopTarget = { guestId?: number; label?: string; ready: boolean }
export type MixingDesk = {
  key: MixingStation; greeting: GreetingStation; centre: Point; guest: Point; technician: Point; spot: Spot; greet: Spot
}
type OrderStep = 'waiting' | 'treatment' | 'checkout'
export type PromptBox = Pick<DOMRectReadOnly,'left'|'right'|'top'|'bottom'>
type ScreenPoint = { x: number; y: number }
type ScreenSize = { width: number; height: number }

/** Pin coordinates are at the bottom centre of the label, as in the salon. */
export function fitShopPrompt(anchor: ScreenPoint, size: ScreenSize, viewport: ScreenSize, covered: readonly PromptBox[]) {
  const gap = 6
  const half = size.width / 2
  const anchorBox = { left:anchor.x-half, right:anchor.x+half, top:anchor.y-size.height, bottom:anchor.y }
  if (anchorBox.left >= gap && anchorBox.right <= viewport.width-gap && anchorBox.top >= gap &&
    anchorBox.bottom <= viewport.height-gap && covered.every(area => area.right <= anchorBox.left ||
      area.left >= anchorBox.right || area.bottom <= anchorBox.top || area.top >= anchorBox.bottom)) {
    return { left:anchor.x, top:anchor.y, box:anchorBox, overlap:0, drift:0 }
  }
  const xs = [anchor.x]
  const ys = [anchor.y]
  for (const box of covered) {
    xs.push(box.left-half-gap,box.right+half+gap)
    ys.push(box.top-gap,box.bottom+size.height+gap)
  }
  let best: { left: number; top: number; box: PromptBox; overlap: number; drift: number } | undefined
  for (const x of xs) for (const y of ys) {
    const left = Math.min(viewport.width-half-gap,Math.max(half+gap,x))
    const top = Math.min(viewport.height-gap,Math.max(size.height+gap,y))
    const drift = Math.hypot(left-anchor.x,top-anchor.y)
    if (best?.overlap === 0 && drift >= best.drift) continue
    const box = { left: left-half, right: left+half, top: top-size.height, bottom: top }
    const overlap = covered.reduce((sum,area) => sum
      + Math.max(0,Math.min(box.right,area.right)-Math.max(box.left,area.left))
      * Math.max(0,Math.min(box.bottom,area.bottom)-Math.max(box.top,area.top)),0)
    if (!best || overlap < best.overlap || overlap === best.overlap && drift < best.drift)
      best = { left,top,box,overlap,drift }
  }
  return best!
}

/** The same visit sequence drives prompts in every business. */
export function shopTask(manager: boolean, stage: OrderStep | undefined, stock: number, packing: boolean): Station | undefined {
  if (manager || !stage) return
  if (stage === 'waiting') return stock ? 'guest' : 'computer'
  if (stage === 'checkout') return 'till'
  return packing ? 'wrap' : 'bench'
}

type Footprint = readonly [x: number, z: number, halfWidth: number, halfDepth: number]
type LayoutDetails = {
  bench: Spot
  service: Point
  technicianIdle: Point
  apron: number
  maleGuests: readonly string[]
  obstacles: readonly Footprint[]
  browse?: { stand: Point; look: Point }
  bed?: readonly [x: number, y: number, z: number]
  packing?: { station: Spot; guest: Point; parcel: readonly [number, number, number] }
}

const spot = (stand: Point, at: Point, height: number, label: string, icon: string): Spot =>
  ({ stand, at, height, label, icon })

const stores: Record<RentalBusiness, LayoutDetails> = {
  perfume: {
    bench: spot(point(-.94,-1.43),point(-.9,-.35),1.78,'Scent bar','Pipette'),
    service: point(-.9,.72), technicianIdle: point(1.09,-1.42), apron: 0x865364,
    maleGuests: ['Caleb','Ethan','Jack','Oliver'],
    obstacles: [[3.2,-.8,1.14,.84],[4.55,-1.37,.55,.58]],
    browse: { stand: point(-2.9,-1.51), look: point(-2.35,-2.4) },
    packing: {
      station: spot(point(2.94,.19),point(3.2,-.8),1.82,'Gift wrapping','Ribbon'),
      guest: point(2.14,.88), parcel: [3.2,1.2,-.51],
    },
  },
  spa: {
    bench: spot(point(-.94,-1.43),point(-.3,0),1.85,'Massage table','desk'),
    service: point(-.28,1.28), technicianIdle: point(-2.62,-.76), apron: 0x546f62,
    maleGuests: ['Ben','Daniel','Finn','Hugo'],
    obstacles: [[-.3,0,1.91,1.1],[2.9,-2.15,1.08,.77],[4.53,-.45,.58,.57]],
    bed: [-1.1,1.41,0],
  },
}

const frame: IndoorFrame = { vertical: 9.7, horizontal: 12.65, y: 1.55, z: .35 }

const commonObstacles: readonly Footprint[] = [[-4.2,-.16,1.02,.71],[3.32,2.2,1.21,.76],[-4.54,2.62,.59,.56]]

const perfumeDesks = [-.9,5.75,8.65,11.55].map((x,index): MixingDesk => {
  const centre = point(x,-.35)
  const technician = point(x-.04,-1.43)
  const guest = point(x,.72)
  return { key: mixingStations[index],greeting:greetingStations[index],centre,guest,technician,
    spot:spot(technician,centre,1.78,'Scent bar','Pipette'),
    greet:spot(point(x+.12,1.55),guest,1.85,'','door') }
})

export function shopLayout(id: RentalBusiness, deskCount = 1) {
  const details = stores[id]
  const mixing = id === 'perfume' ? perfumeDesks.slice(0,Math.min(4,Math.max(1,deskCount))) : []
  const addedWidth = Math.max(0,mixing.length-1)*3
  const posts = {
    owner: point(.82,3.12), entry: point(-.43,3.75), exit: point(.48,3.75),
    welcome: point(-1.95,1.87), service: details.service, threshold: point(-.25,3.09),
    queue: [point(-3.1,2.34), point(-3.75,2.8), point(-3.75,3.55)],
    register: point(3.32,3.21), cashier: point(3.34,1.16), cashierIdle: point(4.37,.66),
    cashierParcel: [2.98,1.1,2.14] as const,
    greeter: point(-2.72,2.5), greet: point(-1.03,3.04), guide: point(-2.67,1.67),
    serviceGuide: point(-2.56,.88), technicianIdle: details.technicianIdle,
  }
  const stations: Record<CoreStation,Spot> & Partial<Record<Exclude<Station,CoreStation>,Spot>> = {
    door: spot(point(0,3.42),point(0,3.93),.03,'Walk outside','outside'),
    computer: spot(point(-4.2,.95),point(-4.2,-.16),1.8,'Computer','computer'),
    guest: spot(point(-1.18,2.15),posts.welcome,1.85,'','door'),
    bench: details.bench,
    till: spot(posts.cashier,point(3.32,2.2),1.62,'Register','till'),
  }
  if (details.packing) stations.wrap = details.packing.station
  for (const desk of mixing) {
    stations[desk.key] = desk.spot
    stations[desk.greeting] = desk.greet
  }
  const dirt = id === 'perfume' ? [point(-3.36,1.72),point(-.9,2.55),point(.87,.99),point(1.42,2.82),
    point(-2.62,.88),point(3.92,3.5),point(.26,1.78),point(-2.56,3.38),point(5.8,1.55),point(7.45,2.25)] : []
  for (const [index,p] of dirt.entries()) {
    if (index >= 8 && addedWidth === 0) break
    stations[`dirt${index}`] = spot(p,p,.2,'Sweep','sweep')
  }
  if (id === 'perfume') {
    stations.plant = spot(point(-3.78,2.48),point(-4.55,2.62),1.28,'Water plant','pot')
    stations.window = spot(point(-4.22,1.72),point(-5,1.37),1.28,'Water plant','pot')
    stations.benchPot = spot(point(4.52,-.30),point(4.55,-1.37),1.28,'Water plant','pot')
    stations.tillPot = spot(point(2.05,2.26),point(2.75,2.28),1.37,'Water plant','pot')
  }
  // Footprints include clearance for the owner's shoulders.
  const obstacles: Footprint[] = [...commonObstacles,...details.obstacles]
  for (const { centre } of mixing) {
    obstacles.push([centre.x,centre.z,scentBarSize.width/2+.22,scentBarSize.depth/2+.25])
  }
  function free({ x, z }: Point) {
    return x >= -4.8 && x <= 4.8+addedWidth && z >= -1.8 && z <= 3.85 &&
      !obstacles.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d)
  }
  const wrapLine = [point(2.14,.88),point(1.34,1.2),point(1.40,1.96),point(1.45,2.7),point(.7,1.55),point(.64,2.3)]
  const checkoutLine = [posts.register,point(4.05,3.24),point(4.69,3.23),point(4.72,2.51),point(4.72,1.81)]
  if (mixing.length) {
    // Long manual backlogs keep separate points even after all four desks turn over.
    const reserved = [...wrapLine,...checkoutLine,...posts.queue,posts.threshold,posts.owner,posts.exit,
      posts.cashier,posts.greet,posts.guide,...mixing.flatMap(desk=>[desk.guest,desk.greet.stand])]
    const candidates: Point[] = []
    for (let z=.75;z<=3.75;z+=.65) for (let x=-4.5;x<4.8+addedWidth;x+=.65) {
      const p = point(x,z)
      if (free(p)) candidates.push(p)
    }
    for (const line of [wrapLine,checkoutLine]) {
      while (line.length < perfumeMaxGuests) {
        const tail = line.at(-1)!
        const next = candidates.filter(p=>reserved.every(used=>distance(used,p)>=.57))
          .sort((a,b)=>distance(a,tail)-distance(b,tail))[0]
        if (!next) break
        line.push(next)
        reserved.push(next)
      }
    }
  }
  const view = addedWidth ? { ...frame,x:addedWidth/2,horizontal:frame.horizontal+addedWidth } : frame
  return { ...roomPaths(point(5.2+addedWidth,4.2),free), posts, stations, free, frame:view, details, mixing, addedWidth,
    wrapLine,checkoutLine,cleanerIdle:point(-4.28,3.53),
  }
}
