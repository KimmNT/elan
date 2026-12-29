import { MathUtils } from 'three'
import type { Point } from './paths.ts'

export function roomPaths(half: Point, free: (point: Point) => boolean) {
  function clear(a: Point, b: Point) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.06))
    for (let i = 1; i <= steps; i++)
      if (!free({ x: MathUtils.lerp(a.x, b.x, i / steps), z: MathUtils.lerp(a.z, b.z, i / steps) })) return false
    return true
  }
  /**
   * A walking route around the furniture: a breadth-first search over a 0.2-unit grid of free floor, then cut to the
   * fewest straight legs. A target on blocked ground ends at the nearest free spot reached.
   */
  function route(from: Point, to: Point): Point[] {
    if (clear(from, to)) return [to]
    const size = 0.2,
      cols = Math.round((half.x * 2) / size),
      rows = Math.round((half.z * 2) / size)
    const centre = (i: number) => ({ x: -half.x + ((i % cols) + 0.5) * size, z: -half.z + (Math.floor(i / cols) + 0.5) * size })
    const cellOf = (p: Point) =>
      MathUtils.clamp(Math.floor((p.z + half.z) / size), 0, rows - 1) * cols +
      MathUtils.clamp(Math.floor((p.x + half.x) / size), 0, cols - 1)
    const goal = cellOf(to)
    // In a corner or against furniture the owner's own cell centre can be off the walkable floor; start instead from
    // the nearest free centre (diagonals included) the owner can step to in a straight line.
    const own = cellOf(from)
    const around: number[] = []
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const col = (own % cols) + dx, row = Math.floor(own / cols) + dz
        if (col >= 0 && col < cols && row >= 0 && row < rows) around.push(row * cols + col)
      }
    const distance = (i: number) => Math.hypot(centre(i).x - from.x, centre(i).z - from.z)
    const start = around.filter(i => free(centre(i)) && clear(from, centre(i))).sort((a, b) => distance(a) - distance(b))[0]
    // No grid cell in reach (a strip thinner than a cell): walk straight at the target, sliding along what is in the way.
    if (start === undefined) return [to]
    const previous = new Map<number, number>([[start, -1]])
    const queue = [start]
    let best = start, bestGap = Infinity
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]
      const c = centre(i), gap = Math.hypot(c.x - to.x, c.z - to.z)
      if (gap < bestGap) [best, bestGap] = [i, gap]
      if (i === goal) break
      const col = i % cols
      for (const next of [col > 0 ? i - 1 : -1, col < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
        if (next < 0 || next >= cols * rows || previous.has(next) || !free(centre(next))) continue
        previous.set(next, i)
        queue.push(next)
      }
    }
    const cells: Point[] = []
    for (let i = best; i !== -1 && i !== start; i = previous.get(i)!) cells.unshift(centre(i))
    if (start !== own) cells.unshift(centre(start))
    if (best === goal && free(to)) cells.push(to)
    // Keep only the corners: skip ahead to the furthest point still in a straight, clear line.
    const legs: Point[] = []
    let here = from
    while (cells.length) {
      let far = 0
      for (let k = cells.length - 1; k > 0; k--)
        if (clear(here, cells[k])) {
          far = k
          break
        }
      here = cells[far]
      legs.push(here)
      cells.splice(0, far + 1)
    }
    return legs
  }
  return { clear, route }
}
