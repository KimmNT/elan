export type Point = { x: number; z: number }

// Ground footprints in street.ts, padded for the walker. The two banks
// leave a corridor between the railings, including the flower bed opening.
const boxes = [
  // min X, max X, min Z, max Z
  [-10, 3.26, 4.18, 9.47],
  [4.74, 10, 4.18, 9.47],
  [-1.18, 1.18, 0, 1.42], // salon step
  [-8.84, -3.69, 0, 2.38], // café tables and chairs
  [4.75, 7.4, 0, 2.29], // bicycle
  [-5.45, -2.55, 9, 10.26], // benches
  [7.55, 10, 9, 10.26],
]
const circles = [
  // center X, center Z, radius
  [-2.18, 1.01, 0.66], [2.18, 1.01, 0.66],
  [-3.16, 0.9, 0.77], [3.18, 0.9, 0.77],
  [-7.93, 9.37, 0.51], [-5.1, 17.1, 0.55], [6.37, 17.2, 0.51],
  [-4.1, 14.51, 2.65], [6.9, 14.51, 2.65], // fountains and flower borders
]

export function walkable({ x, z }: Point): boolean {
  return Math.abs(x) <= 9 && z >= 1.2 && z <= 17.8 &&
    !boxes.some(([left, right, near, far]) => x >= left && x <= right && z >= near && z <= far) &&
    !circles.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 <= r ** 2)
}

export function floorHeight({ x, z }: Point): number {
  // Plank tops rise from 0.08 to 0.56. Ease the last step onto each bank.
  if (Math.abs(x - 4) > 1.13) return 0
  const along = Math.min(z - 4.54, 8.74 - z)
  return along < 0 ? Math.max(0, 0.08 + along * 0.4) : 0.08 + 0.48 * Math.sin(Math.PI * along / 4.2)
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

// Both ends are on the ground. Check the whole segment so smoothing
// cannot cut a corner at a bridge entrance or graze a fountain.
function clear(a: Point, b: Point): boolean {
  const dx = b.x - a.x, dz = b.z - a.z
  const length2 = dx * dx + dz * dz
  if (!length2) return true
  for (const [left, right, near, far] of boxes) {
    if (Math.max(a.x, b.x) < left || Math.min(a.x, b.x) > right ||
        Math.max(a.z, b.z) < near || Math.min(a.z, b.z) > far) continue
    // Project the box onto the segment normal.
    const offset = (left + right - 2 * a.x) * dz - (near + far - 2 * a.z) * dx
    if (Math.abs(offset) <= (right - left) * Math.abs(dz) + (far - near) * Math.abs(dx)) return false
  }
  for (const [x, z, r] of circles) {
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length2))
    if ((a.x + t * dx - x) ** 2 + (a.z + t * dz - z) ** 2 <= r ** 2) return false
  }
  return true
}

// Quarter-unit grid with a blocked column between rows.
const stride = 74
const ground = new Map<number, Point>()
for (let z = 5; z <= 71; z++) for (let x = -36; x <= 36; x++) {
  const p = { x: x / 4, z: z / 4 }
  if (walkable(p)) ground.set(z * stride + x, p)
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
