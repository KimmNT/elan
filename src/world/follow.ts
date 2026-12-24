/**
 * The owner's pets walking after them: the first follows the owner's own route, each of the others the route of the
 * pet ahead of it, so the line rounds corners (and the canal) instead of cutting across. Pure positions: the salon,
 * the street and the rooms each draw the pets and say what ground is clear.
 */
export type Point = { x: number; z: number }
export interface FollowWorld {
  /** Whether a straight step from a to b stays on walkable ground. */
  clear(a: Point, b: Point): boolean
  /** A walkable way from a to b (end point included), for the rare frame whose straight step crosses an obstacle. */
  route?(a: Point, b: Point): Point[]
}
export interface Follower {
  point: Point
  yaw: number
  moving: boolean
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** How far behind its leader each pet waits: the first a little further, to stay clear of the owner's feet. */
const gaps = [0.85, 0.62]
const speed = 4.6

function follower(gap: number) {
  const trail: Point[] = []
  let trailLength = 0
  const pet: Follower = { point: { x: 0, z: 0 }, yaw: 0, moving: false }
  return {
    pet,
    reset(leader: Point, yaw: number, world: FollowWorld, first: boolean, taken: Point[]) {
      pet.point = { ...leader }
      pet.moving = false
      // The first pet beside the owner if that side is clear, else behind, else in front. The others line up behind
      // the pet ahead first, so none lands back beside the owner. A spot must keep clear of the owner and of every pet
      // already placed (a room door or a planter can leave only a few clear directions); failing all of those, the
      // pet tries all round its leader, a little further out each time.
      const side = [yaw - Math.PI / 2, yaw + Math.PI / 2]
      const preferred = first ? [...side, yaw + Math.PI, yaw] : [yaw + Math.PI, ...side, yaw]
      const around = Array.from({ length: 12 }, (_, i) => yaw + Math.PI + (i * Math.PI) / 6)
      const tries = [
        ...preferred.map(angle => ({ angle, reach: gap })),
        ...[1, 1.5, 2, 2.6].flatMap(scale => around.map(angle => ({ angle, reach: gap * scale }))),
      ]
      for (const { angle, reach } of tries) {
        const spot = { x: leader.x + Math.sin(angle) * reach, z: leader.z + Math.cos(angle) * reach }
        if (taken.some(p => distance(p, spot) < 0.45) || !world.clear(leader, spot)) continue
        pet.point = spot
        break
      }
      trail.splice(0, trail.length, { ...leader })
      trailLength = distance(pet.point, leader)
      pet.yaw = yaw
    },
    /** Set off from where the pet already is (its bed in the salon) towards its leader. */
    place(point: Point, leader: Point) {
      pet.point = { ...point }
      pet.moving = false
      trail.splice(0, trail.length, { ...leader })
      trailLength = distance(pet.point, leader)
    },
    update(leader: Point, dt: number, world: FollowWorld) {
      const last = trail[trail.length - 1] ?? pet.point
      if (distance(last, leader) > 0.025) {
        const points = world.clear(last, leader) || !world.route ? [{ ...leader }] : world.route(last, leader)
        let previous = last
        for (const point of points) {
          trailLength += distance(previous, point)
          trail.push(point)
          previous = point
        }
      }
      let budget = Math.min(dt * speed, Math.max(0, trailLength - gap))
      let replanned = false
      pet.moving = false
      while (budget > 0.001 && trail.length) {
        const next = trail[0], left = distance(pet.point, next)
        if (left < 0.001) { trail.shift(); continue }
        const step = Math.min(left, budget)
        const point = { x: lerp(pet.point.x, next.x, step / left), z: lerp(pet.point.z, next.z, step / left) }
        if (!world.clear(pet.point, point)) {
          // Blocked (a pet setting off from its bed behind a desk, say): ask once a frame for a way round to the
          // end of the trail, else wait here.
          if (replanned || !world.route) break
          replanned = true
          const goal = trail[trail.length - 1]
          const way = world.route(pet.point, goal)
          if (!way.length) break
          trail.splice(0, trail.length, ...way)
          trailLength = 0
          let previous = pet.point
          for (const p of way) { trailLength += distance(previous, p); previous = p }
          continue
        }
        const angle = Math.atan2(next.x - pet.point.x, next.z - pet.point.z)
        pet.yaw += Math.atan2(Math.sin(angle - pet.yaw), Math.cos(angle - pet.yaw)) * Math.min(1, dt * 14)
        pet.point = point
        budget -= step
        trailLength -= step
        pet.moving = true
        if (step === left) trail.shift()
      }
    },
  }
}

/** `count` pets in a line behind the owner. */
export function createFollowers(count: number) {
  const line = Array.from({ length: count }, (_, i) => follower(gaps[Math.min(i, 1)]))
  return {
    pets: line.map(f => f.pet),
    /** Place every pet beside the one ahead (the first beside the owner): arriving, waking, a fast-travel jump. */
    reset(owner: Point, yaw: number, world: FollowWorld) {
      const taken: Point[] = [owner]
      line.forEach((f, i) => {
        f.reset(i ? line[i - 1].pet.point : owner, yaw, world, i === 0, taken)
        taken.push(f.pet.point)
      })
    },
    /** Each pet sets off from its own point (the salon's beds), the first towards the owner, the rest in line. */
    place(points: Point[], owner: Point) {
      line.forEach((f, i) => f.place(points[i], i ? points[i - 1] : owner))
    },
    update(owner: Point, _yaw: number, dt: number, world: FollowWorld) {
      line.forEach((f, i) => f.update(i ? line[i - 1].pet.point : owner, dt, world))
    },
  }
}
