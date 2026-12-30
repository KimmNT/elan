import { roomPaths } from './room-paths.ts'
import type { Point } from './paths.ts'
import type { RentalBusiness } from './layout.ts'
import type { IndoorFrame } from '../world/indoor-view.ts'

export const point = (x: number, z: number) => ({ x, z })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export type Station = 'guest' | 'bench' | 'wrap' | 'computer' | 'till' | 'door'
export type Spot = { stand: Point; at: Point; height: number; label: string; icon: string }
type OrderStep = 'waiting' | 'treatment' | 'checkout'
export type PromptBox = Pick<DOMRectReadOnly,'left'|'right'|'top'|'bottom'>
type ScreenPoint = { x: number; y: number }
type ScreenSize = { width: number; height: number }

/** Pin coordinates are at the bottom centre of the label, as in the salon. */
export function fitShopPrompt(anchor: ScreenPoint, size: ScreenSize, viewport: ScreenSize, covered: readonly PromptBox[]) {
  const gap = 6
  const half = size.width / 2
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
    obstacles: [[-.9,-.35,1.47,.79],[3.2,-.8,1.14,.84],[4.55,-1.37,.55,.58]],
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

export function shopLayout(id: RentalBusiness) {
  const details = stores[id]
  const posts = {
    owner: point(.82,3.12), entry: point(-.43,3.75), exit: point(.48,3.75),
    welcome: point(-1.95,1.87), service: details.service, threshold: point(-.25,3.09),
    queue: [point(-3.1,2.34), point(-3.75,2.8), point(-3.75,3.55)],
    register: point(3.32,3.21), cashier: point(3.34,1.16), cashierIdle: point(4.37,.66),
    cashierParcel: [2.98,1.1,2.14] as const,
    greeter: point(-2.72,2.5), greet: point(-1.03,3.04), guide: point(-2.67,1.67),
    serviceGuide: point(-2.56,.88), technicianIdle: details.technicianIdle,
  }
  const stations: Record<Exclude<Station,'wrap'>, Spot> & { wrap?: Spot } = {
    door: spot(point(0,3.42),point(0,3.93),.03,'Walk outside','outside'),
    computer: spot(point(-4.2,.95),point(-4.2,-.16),1.8,'Computer','computer'),
    guest: spot(point(-1.18,2.15),posts.welcome,1.85,'','door'),
    bench: details.bench,
    till: spot(posts.cashier,point(3.32,2.2),1.62,'Register','till'),
  }
  if (details.packing) stations.wrap = details.packing.station
  // Footprints include clearance for the owner's shoulders.
  const obstacles = [...commonObstacles, ...details.obstacles]
  function free({ x, z }: Point) {
    return x >= -4.8 && x <= 4.8 && z >= -1.8 && z <= 3.85 &&
      !obstacles.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d)
  }
  return { ...roomPaths(point(5.2, 4.2), free), posts, stations, free, frame, details }
}
