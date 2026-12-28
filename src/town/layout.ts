import type { Point } from './paths.ts'

/**
 * The town in three rows (owner, December 24, 2026): where every lot, row, door and bridge is. Every row faces south,
 * toward the camera, with its pavement in front. The back row's pavement is the lane; the canal runs between the
 * middle and front rows, crossed by the arched bridge into the park and a flat one into the gap west of the café.
 *
 *   back    For rent · Home · Gym · For rent · Décor · For rent
 *   middle  Nail supply · For rent (the shop next door) · alley · élan · Fashion · For rent
 *   front   Restaurant · Café · park · City Hall · Library
 */
export type RowId = 'back' | 'middle' | 'front'
// A lot identifies a door in town, independent of the business a player may choose there.
export const rentalLots = ['shop', 'rentBack', 'rentNorth', 'rentEast', 'rentLaneWest'] as const
export type RentalLot = typeof rentalLots[number]
export type RentalBusiness = 'spa' | 'perfume'
export const isRentalLot = (id: string): id is RentalLot => rentalLots.some(lot => lot === id)
export type Place =
  | RentalLot
  | 'home' | 'gym' | 'decor'
  | 'supply' | 'salon' | 'fashion'
  | 'restaurant' | 'cafe' | 'park' | 'cityhall' | 'library'

/**
 * Each row's offset from today's street (z = 0) and its pavement's x extent. The front row stands far enough south
 * that its roofs stay below the middle pavement on screen, so walking past élan never needs a fade.
 */
export const rows: Record<RowId, { z: number; west: number; east: number; lots: Place[] }> = {
  back: { z: -14, west: -21, east: 18.2, lots: ['rentLaneWest', 'home', 'gym', 'rentBack', 'decor', 'rentNorth'] },
  middle: { z: 0, west: -18.2, east: 18.2, lots: ['supply', 'shop', 'salon', 'fashion', 'rentEast'] },
  front: { z: 20, west: -24.4, east: 24.4, lots: ['restaurant', 'cafe', 'park', 'cityhall', 'library'] },
}

// x, the pin's height above the roof, the facade's depth in its row, and where the walker stops in front of it.
const lots: Record<Place, { x: number; y: number; face: number; stop: Point; name: string }> = {
  rentLaneWest: { x: -18, y: 5.75, face: -2, stop: { x: 0, z: 2.3 }, name: 'For rent' },
  home: { x: -12, y: 6.4, face: -1.8, stop: { x: 0, z: 2.2 }, name: 'Home (townhouse)' },
  gym: { x: -6, y: 6.2, face: -1.8, stop: { x: 0, z: 2.2 }, name: 'Gym' },
  rentBack: { x: 0, y: 5.75, face: -2, stop: { x: 0, z: 2.3 }, name: 'For rent' },
  decor: { x: 6, y: 6.1, face: -1.8, stop: { x: 0, z: 2.2 }, name: 'Décor' },
  rentNorth: { x: 12, y: 5.75, face: -2, stop: { x: 0, z: 2.3 }, name: 'For rent' },
  // The shop next door and Nail supply stand 1.2 further west than the grid, leaving the alley beside élan.
  supply: { x: -13.2, y: 6, face: -1.8, stop: { x: 0, z: 2.2 }, name: 'Nail supply' },
  shop: { x: -7.2, y: 5.85, face: -2, stop: { x: 0, z: 2.55 }, name: 'For rent' },
  salon: { x: 0, y: 6.95, face: -1.4, stop: { x: 0, z: 1.63 }, name: 'élan' },
  fashion: { x: 6, y: 6.5, face: -1.8, stop: { x: 0, z: 2.2 }, name: 'Fashion' },
  rentEast: { x: 12, y: 5.75, face: -2, stop: { x: 0, z: 2.3 }, name: 'For rent' },
  restaurant: { x: -21, y: 6.2, face: -1.8, stop: { x: 0, z: 2.75 }, name: 'Restaurant' },
  cafe: { x: -14, y: 6.3, face: -1.8, stop: { x: -0.15, z: 2.58 }, name: 'Café' },
  // The park's pin and stop sit by the west fountain, as on the old street; its row offset does not apply.
  park: { x: -4, y: 0.75, face: 9.05 - 20, stop: { x: 0, z: 10.85 - 20 }, name: 'Park' },
  cityhall: { x: 14, y: 7.6, face: -1.8, stop: { x: 0, z: 2.1 }, name: 'City Hall' },
  library: { x: 21, y: 6.6, face: -1.8, stop: { x: 0, z: 2.1 }, name: 'Library' },
}

const rowOf = (id: Place) => (Object.keys(rows) as RowId[]).find(r => rows[r].lots.includes(id))!

export const places = Object.fromEntries(
  (Object.keys(lots) as Place[]).map(id => {
    const { x, y, face, name } = lots[id], row = rowOf(id)
    return [id, { x, y, z: rows[row].z + face, row, name }]
  }),
) as Record<Place, { x: number; y: number; z: number; row: RowId; name: string }>

export const stops = Object.fromEntries(
  (Object.keys(lots) as Place[]).map(id => {
    const { x, stop } = lots[id]
    return [id, { x: x + stop.x, z: rows[rowOf(id)].z + stop.z }]
  }),
) as Record<Place, Point>

/** The arched bridge lands in the park; the flat one in the gap between the restaurant and the café. */
export const bridges = [
  { x: 4, arched: true },
  { x: -17.5, arched: false },
]

// The camera looks down at 0.545 rad: a point rises up the screen with its height and with its distance north.
const cos = Math.cos(0.545),
  sin = Math.sin(0.545)
const screenUp = (y: number, z: number) => y * cos - z * sin

/**
 * The rows that stand between the camera and the owner: south of them, near them across the street, with a roof
 * that reaches above `height` (0 = the owner's feet) on screen. A building's highest point on screen is its roof at
 * the back, about 4.6 behind the facade.
 */
export function rowsCovering(owner: Point, height = 0): RowId[] {
  const reach = screenUp(height, owner.z)
  return (Object.keys(rows) as RowId[]).filter(r =>
    rows[r].lots.some(id => {
      if (id === 'park') return false
      const p = places[id]
      return p.z > owner.z && Math.abs(p.x - owner.x) < 5 && screenUp(p.y, p.z - 3.4) > reach
    }),
  )
}
