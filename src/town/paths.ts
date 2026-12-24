import { rows, places, bridges, type Place, type RowId } from './layout.ts'

export type Point = { x: number; z: number }

/**
 * Where the owner and the neighbours can walk in the three-row town (see layout.ts): each row's pavement, a
 * connector round both ends of the back and middle rows, the alley beside élan, the arched bridge into the park, and
 * the flat bridge into the gap between the restaurant and the café.
 */
const pavementNear = 1.2,
  pavementFar = 4.18
const canal = { near: 4.18, far: 9.47 }
/** The connectors between the lane and the main street run round both row ends. */
export const connector = { inner: 16, outer: 17.8 }
/** The alley between élan and the shop next door, straight through from the main street to the lane (owner's pick). */
export const alley = { x: -3.6, half: 0.7 }
/** The park strip, from the main street over the arched bridge to the front row's pavement. */
const parkHalf = 9
/** The flat bridge and the path on through the gap between the restaurant and the café. */
export const gap = { west: -18.2, east: -16.8 }

/** Street trees in the gaps between lots, drawn by street.ts: never in the front row's gap path or the park. */
export const streetTrees: Point[] = (Object.keys(rows) as RowId[]).flatMap(r => {
  const xs = rows[r].lots.filter(id => id !== 'park').map(id => places[id].x)
  const between = xs.slice(1).map((x, i) => (x + xs[i]) / 2)
  const clearOfPaths = (x: number) =>
    r === 'middle'
      ? Math.abs(x - alley.x) > alley.half + 1
      : r !== 'front' || (Math.abs(x) > parkHalf + 1 && (x < gap.west - 0.8 || x > gap.east + 0.8))
  return between.filter(clearOfPaths).map(x => ({ x, z: rows[r].z + 0.9 }))
})

// People who stand still on the pavement, drawn by walkers.ts, placed beside their buildings.
const still: [Place, number, number, number, number, boolean?][] = [
  // place, x from the door, z in front of the row, person, yaw, man
  ['decor', 1.4, 1.4, 8, -0.2], // outside the décor store
  ['library', -1.3, 1.4, 3, -0.3, true], // on the library steps
  ['restaurant', 1.4, 2.15, 7, 2.6], // waiting at a restaurant table
  ['supply', 1.4, 1.35, 1, -0.5], // looking at the polish racks
  ['fashion', 1.4, 1.4, 5, 0.6], // by the mannequins
  ['cityhall', 1.6, 1.45, 6, 0.4], // reading a notice outside City Hall
]
export const standing: { x: number; z: number; person: number; yaw: number; man?: boolean }[] = still.map(
  ([id, dx, dz, person, yaw, man]) => ({ x: places[id].x + dx, z: rows[places[id].row].z + dz, person, yaw, man }),
)

// Props on the pavements, relative to their building's door and their row's street line.
const props: [Place, number, number, number, number][] = [
  // place, min x, max x, min z, max z
  ['salon', -1.18, 1.18, 0, 1.42], // salon step
  ['cafe', -2.84, 2.31, 0, 2.38], // café tables and chairs
  ['restaurant', -2.48, 2.48, 0, 2.3], // restaurant tables and chairs
  ['shop', -1.25, 1.4, 0, 2.29], // bicycle
]
const boxes = [
  ...props.map(([id, a, b, c, d]) => {
    const x = places[id].x, z = rows[places[id].row].z
    return [x + a, x + b, z + c, z + d]
  }),
  // The canal either side of the arched bridge's planks, and the park's benches.
  [-parkHalf, 3.26, canal.near, canal.far],
  [4.74, parkHalf, canal.near, canal.far],
  [-5.45, -2.55, 9, 10.26],
  [7.55, 10, 9, 10.26],
]
const circles = [
  // center X, center Z, radius
  [places.salon.x - 2.18, 1.01, 0.66], [places.salon.x + 2.18, 1.01, 0.66], // élan's planters
  ...streetTrees.map(({ x, z }) => [x, z, 0.77]),
  ...standing.map(p => [p.x, p.z, 0.32]),
  [-7.93, 9.37, 0.51], [-5.1, 17.1, 0.55], [6.37, 17.2, 0.51],
  [-4.1, 14.51, 2.65], [6.9, 14.51, 2.65], // fountains and flower borders
]

function open({ x, z }: Point): boolean {
  for (const r of Object.values(rows)) {
    if (x >= r.west && x <= r.east && z >= r.z + pavementNear && z <= r.z + pavementFar) return true
  }
  const ax = Math.abs(x)
  if (ax >= connector.inner && ax <= connector.outer && z >= rows.back.z + pavementNear && z <= rows.middle.z + pavementFar) {
    return true
  }
  if (Math.abs(x - alley.x) <= alley.half && z >= rows.back.z + pavementNear && z <= rows.middle.z + pavementFar) return true
  if (ax <= parkHalf && z >= rows.middle.z + pavementNear && z <= rows.front.z + pavementFar) return true
  return x >= gap.west && x <= gap.east && z >= rows.middle.z + pavementNear && z <= rows.front.z + pavementFar
}

export function walkable(p: Point): boolean {
  const { x, z } = p
  return open(p) &&
    !boxes.some(([left, right, near, far]) => x >= left && x <= right && z >= near && z <= far) &&
    !circles.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 <= r ** 2)
}

export function floorHeight({ x, z }: Point): number {
  for (const bridge of bridges) {
    if (bridge.arched) {
      // Plank tops rise from 0.08 to 0.56. Ease the last step onto each bank.
      if (Math.abs(x - bridge.x) > 1.13) continue
      const along = Math.min(z - 4.54, 8.74 - z)
      return along < 0 ? Math.max(0, 0.08 + along * 0.4) : 0.08 + 0.48 * Math.sin(Math.PI * along / 4.2)
    }
    // The flat bridge's planks sit just above the banks.
    if (x >= gap.west && x <= gap.east && z >= canal.near && z <= canal.far) return 0.08
  }
  return 0
}

export function move(p: Point, dx: number, dz: number): Point {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.04)
  let { x, z } = p
  for (let i = 0; i < steps; i++) {
    const nx = x + dx / steps, nz = z + dz / steps
    if (walkable({ x: nx, z: nz })) {
      x = nx
      z = nz
    } else if (dx && walkable({ x: nx, z })) x = nx
    else if (dz && walkable({ x, z: nz })) z = nz
    else break
  }
  return { x, z }
}

// Both ends are on the ground. Walk the whole segment, so a straight leg cannot cut through a row of buildings,
// across the canal or past a fountain.
function clear(a: Point, b: Point): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1)
  for (let i = 1; i < n; i++) {
    if (!walkable({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n })) return false
  }
  return true
}

// Quarter-unit grid over the whole town.
const reach = Math.ceil(Math.max(-rows.front.west, rows.front.east) * 4)
const north = Math.floor((rows.back.z + pavementNear) * 4),
  south = Math.ceil((rows.front.z + pavementFar) * 4)
const stride = reach * 2 + 2
const ground = new Map<number, Point>()
for (let z = north; z <= south; z++) for (let x = -reach; x <= reach; x++) {
  const p = { x: x / 4, z: z / 4 }
  if (walkable(p)) ground.set((z - north) * stride + x, p)
}

function nearest(p: Point, snap = false) {
  // Three units covers a click in the middle of either fountain.
  let best = 3 ** 2, id = -1
  for (const [key, node] of ground) {
    const distance = (node.x - p.x) ** 2 + (node.z - p.z) ** 2
    if (distance < best && (snap || clear(p, node))) {
      best = distance
      id = key
    }
  }
  return id
}

export function route(from: Point, to: Point): Point[] {
  const path: Point[] = []
  if (!walkable(from)) {
    const start = ground.get(nearest(from, true))
    if (!start) return []
    from = start
    path.push({ ...start })
  }
  if (!walkable(to)) {
    const goal = ground.get(nearest(to, true))
    if (!goal) return []
    to = goal
  }
  if (from.x === to.x && from.z === to.z) return path
  if (clear(from, to)) return [...path, { ...to }]
  const start = nearest(from), goal = nearest(to)
  if (start < 0 || goal < 0) return []
  const queue = [start]
  const parent = new Map([[start, -1]])
  for (const key of queue) {
    if (key === goal) break
    for (const next of [key - 1, key + 1, key - stride, key + stride]) {
      const node = ground.get(next)
      if (node && !parent.has(next) && clear(ground.get(key)!, node)) {
        queue.push(next)
        parent.set(next, key)
      }
    }
  }
  if (!parent.has(goal)) return []
  const back = [to]
  for (let key = goal; key !== -1; key = parent.get(key)!) back.push(ground.get(key)!)
  while (back.length) {
    const i = back.findIndex(p => clear(from, p))
    if (i < 0) return []
    from = back[i]
    path.push({ ...from })
    back.length = i
  }
  return path
}
