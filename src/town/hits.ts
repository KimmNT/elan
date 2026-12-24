import { Box3, Vector3, type Ray } from 'three'
import { rows, places, rowsCovering, type Place } from './layout.ts'
import type { Point } from './paths.ts'

const keys = Object.keys(places) as Place[]
// One simple hit volume per place keeps pointer moves independent of scenery detail.
const bounds = keys.map(key => {
  const { x, y, row } = places[key],
    z = rows[row].z
  const half = key === 'cityhall' ? 3.1 : 2.86
  return key === 'park'
    ? new Box3(new Vector3(-10, 0, 9.5), new Vector3(10, 1, z + 1.2))
    : new Box3(new Vector3(x - half, 0, z - 4.9), new Vector3(x + half, y - 0.6, z + (key === 'salon' ? 0.68 : -0.14)))
})

const hit = new Vector3()

/** How high on a faded building's front a tap still counts: its door, windows, awning and sign, below the eaves. */
const frontReach = 4
/** Half the width of each building's wall (street.ts): narrower than its hit box, which also covers the eaves. */
const wallHalf = (key: Place) => (key === 'cityhall' ? 3 : 2.575)

/**
 * The place a pointer ray points at, or null for open ground. On foot (`owner` given) the rows that stand between the
 * camera and the owner are faded and see-through. A tap aimed at the ground behind one passes through its roof, so it
 * walks; a tap on a faded building's front (its door or sign) enters the front face low down, so it still opens the
 * building. The nearest place along the ray wins.
 */
export function placeAt(ray: Ray, owner: Point | null): Place | null {
  const faded = owner ? rowsCovering(owner) : []
  let best: Place | null = null,
    nearest = Infinity
  keys.forEach((key, i) => {
    const box = bounds[i]
    if (!ray.intersectBox(box, hit)) return
    if (faded.includes(places[key].row)) {
      // Only the wall itself: a tap down the passage beside it (the alley, the café's path) is a walk.
      const onWall = Math.abs(hit.z - box.max.z) < 1e-3 && hit.y < frontReach && Math.abs(hit.x - places[key].x) < wallHalf(key)
      if (!onWall) return
    }
    const distance = hit.distanceTo(ray.origin)
    if (distance < nearest) {
      nearest = distance
      best = key
    }
  })
  return best
}
