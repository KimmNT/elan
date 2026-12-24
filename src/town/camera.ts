import { OrthographicCamera, Vector3 } from 'three'
import { rows, places } from './layout.ts'

/** How far the drawn town reaches west and east of élan, and north (the back row's roofs) and south (the lawns). */
export const townWest = 30,
  townEast = 30
export const townNorth = rows.back.z - 5,
  townSouth = rows.front.z + 7

// The camera looks down at 0.545 rad and turns 0.135 rad towards the west, so the west end sits higher on screen.
const elevation = 0.545,
  turn = 0.135
/** How far up the screen a step along each world axis moves a point. */
const up = new Vector3(-Math.sin(elevation) * Math.sin(turn), Math.cos(elevation), -Math.sin(elevation) * Math.cos(turn))
const centreY = 1.25
/** The old fixed view's depth behind a row's street line: from it, the roofs, the canal and the whole park show. */
const wholeDepth = 5.05

/** Width of the walking view. Wide screens see about four buildings; tall screens keep a 22.4-unit street. */
export function viewSpan(width: number, height: number) {
  const aspect = width / height
  // 12.2 units of height still fit City Hall's spire and the owner's feet on very wide screens.
  return Math.max(aspect < 1 ? 22.4 : 26, aspect * 12.2)
}
/** The deepest centre that keeps a point at most `room` above the middle of the screen. */
function deepestBelow(point: Vector3, x: number, room: number) {
  return (room - up.x * (point.x - x) - up.y * (point.y - centreY)) / -up.z + point.z
}
/** The centre depth that puts a point `offset` above the middle of the screen. */
function depthPutting(point: Vector3, x: number, offset: number) {
  return deepestBelow(point, x, offset)
}
/** The row whose roofs stand behind the owner: the southernmost row whose street line is north of them. */
function rowBehind(depth: number) {
  return Object.values(rows).reduce((best, r) => (r.z <= depth - 1.2 && r.z > best.z ? r : best), rows.back)
}

/** How far either side of élan the walking view may reach at a depth. */
function sideReach(depth: number) {
  const from = rows.middle.z + 4.18,
    to = rows.front.z + 1.2
  const t = Math.min(1, Math.max(0, (depth - from) / (to - from)))
  return rows.middle.east + 3 + (rows.front.east - rows.middle.east) * t
}

/** The walking view's centre depth with `row`'s roofs behind the owner. */
function walkingDepth(row: (typeof rows)[keyof typeof rows], x: number, depth: number, half: number, halfHeight: number) {
  const whole = row.z + wholeDepth
  // Roofs at the view's west edge sit highest; City Hall's spire counts only while it is in view.
  let roofs = deepestBelow(new Vector3(x - half + 2.3, 6.7, row.z - 2.6), x, halfHeight - 0.4)
  const hall = places.cityhall
  if (row === rows[hall.row] && Math.abs(hall.x - x) < half) {
    roofs = Math.min(roofs, deepestBelow(new Vector3(hall.x, 8.6, row.z - 2.3), x, halfHeight - 0.2))
  }
  // Keep screen below the owner's feet, so the ground ahead stays in sight: 1.4 units on a pavement, where the
  // roofs need the room, growing to 3.6 past it so the owner stays clear of the controls at the bottom.
  const past = depth - row.z
  const below = 1.4 + 2.2 * Math.min(1, Math.max(0, (past - 4.2) / 3))
  const feet = depth + (below - halfHeight - up.y * (0 - centreY)) / -up.z
  // Never look past the lawns south of the front row.
  const far = townSouth - (halfHeight + up.y * (0 - centreY)) / -up.z
  return Math.min(Math.max(far, whole), Math.max(Math.min(roofs, whole), feet))
}

// The map views show from the back row's roofs to the front row's pavement.
const mapTop = new Vector3(0, 7, rows.back.z - 4.6),
  mapBottom = new Vector3(0, 0, rows.front.z + 1.2)
const mapHeight = up.dot(mapTop) - up.dot(mapBottom)

/**
 * Where the view is centred. Walking follows the owner along their row, stops at both ends of the town and keeps the
 * roofs of the row behind them in view on a pavement; between rows (the connectors, the bridges and the park) it
 * follows the owner. The map views zoom out to the whole town on wide screens; tall screens keep the old width, show
 * all three rows in their height and pan sideways.
 */
export function frameTown(
  camera: OrthographicCamera,
  width: number,
  height: number,
  focus = 0,
  overview = false,
  depth = 2.5,
) {
  const aspect = width / height
  const span = overview
    ? Math.max(22.4, aspect * (mapHeight + 1), aspect >= 1 ? townWest + townEast : 0)
    : viewSpan(width, height)
  // Follow the owner, but stop where the view's edge meets either end of the town; centre it if it shows both. On
  // foot the ends are the row's own (3 past its pavement), blending from the middle row's to the front row's across
  // the canal and the park, so crossing a bridge never makes the view jump.
  const side = overview ? townWest : sideReach(depth)
  const west = -Math.min(townWest, side) + span / 2,
    east = Math.min(townEast, side) - span / 2
  const x = west > east ? (west + east) / 2 : Math.max(west, Math.min(east, focus))
  const half = span / 2,
    halfHeight = half / aspect
  let z: number
  if (overview) {
    // The span above always fits the back roofs and the front pavement in the height, so centre the town between
    // them. `top` puts the roofs at the top edge and `bottom` the pavement at the bottom edge; a view too short for
    // both would pan between those two.
    const top = depthPutting(mapTop, x, halfHeight - 0.5),
      bottom = depthPutting(mapBottom, x, -halfHeight + 0.5)
    const wanted = depth + wholeDepth - 2.5
    z = top >= bottom ? (top + bottom) / 2 : Math.min(bottom, Math.max(top, wanted))
  } else {
    // Between two rows (the connectors, the canal and the park) blend the view framed on the row behind into the one
    // framed on the next row, so stepping onto the next pavement never cuts.
    const row = rowBehind(depth),
      next = Object.values(rows).find(r => r.z > row.z)
    const leave = row.z + 4.18,
      arrive = next ? next.z + 1.2 : Infinity
    const t = next ? Math.min(1, Math.max(0, (depth - leave) / (arrive - leave))) : 0
    const eased = t * t * (3 - 2 * t)
    z = walkingDepth(row, x, depth, half, halfHeight)
    if (next && eased > 0) z += (walkingDepth(next, x, depth, half, halfHeight) - z) * eased
  }
  const center = new Vector3(x, centreY, z)
  camera.position.setFromSphericalCoords(40, Math.PI / 2 - elevation, turn).add(center)
  camera.lookAt(center)
  camera.right = half
  camera.left = -half
  camera.top = halfHeight
  camera.bottom = -halfHeight
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return { x, z, span }
}
