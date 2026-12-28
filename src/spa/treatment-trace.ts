import type { Stroke } from './treatment-session.ts'

export type Point = { x: number; y: number }

export const guides: Record<Stroke, readonly Point[]> = {
  Glide: [.14, .32, .5, .68, .86].map(x => ({ x, y: .5 })),
  Circle: Array.from({ length: 9 }, (_, index) => {
    const angle = index * Math.PI / 4 - Math.PI / 2
    return { x: .5 + Math.cos(angle) * .22, y: .5 + Math.sin(angle) * .32 }
  }),
  Press: [{ x: .5, y: .5 }],
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const radius = .085

function distanceToSegment(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (!lengthSquared) return distance(point, start)
  const along = ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared
  const fraction = Math.max(0, Math.min(1, along))
  return distance(point, { x: start.x + dx * fraction, y: start.y + dy * fraction })
}

/** Measures a single gesture against ordered checkpoints, independent of event frequency. */
export function beginTrace(kind: Stroke, start: Point) {
  const guide = guides[kind]
  if (!(distance(start, guide[0]) <= radius)) return
  let next = 1
  let last = start
  let deviation = distance(start, guide[0])

  function visit(point: Point) {
    const from = guide[next - 1]
    const to = guide[next] ?? from
    // Before release, the pointer may still be approaching the last dot after passing its radius.
    const previous = guide[next - 2] ?? from
    const error = Math.min(distanceToSegment(point, from, to), distanceToSegment(point, previous, from))
    deviation = Math.max(deviation, error)
    if (next < guide.length && distance(point, to) <= radius) next++
  }

  return {
    get next() { return next },
    move(point: Point) {
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return
      const end = { x: Math.max(-1, Math.min(2, point.x)), y: Math.max(-1, Math.min(2, point.y)) }
      const steps = Math.max(1, Math.ceil(distance(last, end) / .025))
      for (let i = 1; i <= steps; i++) {
        const ratio = i / steps
        visit({ x: last.x + (end.x - last.x) * ratio, y: last.y + (end.y - last.y) * ratio })
      }
      last = end
    },
    score() {
      if (next < guide.length || (kind === 'Press' && deviation > radius)) return undefined
      return Math.max(0, Math.round(100 - Math.max(0, deviation - .045) * 210))
    },
  }
}
