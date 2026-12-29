import { roomPaths } from './room-paths.ts'
import type { Point } from './paths.ts'
import type { RentalBusiness } from './layout.ts'

export const point = (x: number, z: number) => ({ x, z })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export type Station = 'guest' | 'bench' | 'wrap' | 'computer' | 'till' | 'door'
export type Spot = { stand: Point; at: Point; height: number }

export function shopLayout(id: RentalBusiness) {
  const perfume = id === 'perfume'
  const posts = {
    entry: point(0, 3.75), browse: point(-2.9, -1.51), welcome: point(-1.95, 1.87),
    service: perfume ? point(-.9, .72) : point(-.28, 1.28),
    register: point(3.32, 3.21), cashier: point(3.34, 1.16),
    greeter: point(-2.72, 2.5), technician: point(-.94, -1.43),
    packing: perfume ? point(2.94, .19) : point(2.6, -1.05),
  }
  const stations: Record<Station, Spot> = {
    door: { at: point(0, 4), height: .2, stand: point(0, 3.42) },
    computer: { at: point(-4.2, -.16), height: 1.8, stand: point(-4.2, .95) },
    guest: { at: posts.welcome, height: 1.9, stand: point(-1.18, 2.15) },
    bench: { at: point(-.9, -.25), height: 1.72, stand: posts.technician },
    wrap: { at: point(3.2, -.8), height: 1.97, stand: posts.packing },
    till: { at: point(3.32, 2.2), height: 1.6, stand: posts.cashier },
  }
  // Footprints include clearance for the owner's shoulders.
  const obstacles = [
    [-4.2, -.16, 1.02, .71], [3.32, 2.2, 1.21, .76], [-4.54, 2.62, .59, .56],
    ...(perfume ? [[-.9, -.35, 1.47, .79], [3.2, -.8, 1.14, .84], [4.55, -1.37, .55, .58]]
      : [[-.3, 0, 1.91, 1.1], [2.9, -2.15, 1.08, .77], [4.53, -.45, .58, .57]]),
  ]
  function free({ x, z }: Point) {
    return x >= -4.8 && x <= 4.8 && z >= -1.8 && z <= 3.85 &&
      !obstacles.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d)
  }
  return { ...roomPaths(point(5.2, 4.2), free), posts, stations, free }
}
