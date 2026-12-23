import { OrthographicCamera, Vector3 } from 'three'

/** How far the drawn street reaches west (past the owner's townhouse) and east (past the last shop) of élan. */
export const townWest = 41,
  townEast = 35

// The camera looks down at 0.545 rad and turns 0.135 rad towards the west, so the west end sits higher on screen.
const elevation = 0.545,
  turn = 0.135
/** How far up the screen a step along each world axis moves a point. */
const up = new Vector3(-Math.sin(elevation) * Math.sin(turn), Math.cos(elevation), -Math.sin(elevation) * Math.cos(turn))
const centreY = 1.25
/** The old fixed view's depth: from it, a view at least 20.8 units tall shows the roofs, the canal and the whole park. */
const wholeDepth = 5.05
/** Top of City Hall's spire, the highest point on the street. */
const spire = new Vector3(24, 8.6, -2.3)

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

/**
 * Where the view is centred. Walking follows the owner along the street, stops at both ends and keeps the roofs
 * in view on the pavement; in the park it follows the owner down. The map views zoom out to the whole street on
 * wide screens; tall screens keep the old width there.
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
    ? Math.max(22.4, aspect * 20.8, aspect >= 1 ? townWest + townEast : 0)
    : viewSpan(width, height)
  // Follow the owner, but stop where the view's edge meets either end of the street; centre it if it shows both.
  const west = -townWest + span / 2,
    east = townEast - span / 2
  const x = west > east ? (west + east) / 2 : Math.max(west, Math.min(east, focus))
  const half = span / 2,
    halfHeight = half / aspect
  let z = wholeDepth
  if (!overview) {
    // Roofs at the view's west edge sit highest; the spire counts only while it is in view.
    let roofs = deepestBelow(new Vector3(x - half + 2.3, 6.7, -2.6), x, halfHeight - 0.4)
    if (Math.abs(spire.x - x) < half) roofs = Math.min(roofs, deepestBelow(spire, x, halfHeight - 0.2))
    // Keep screen below the owner's feet, so the ground ahead stays in sight: 1.4 units on the pavement, where the
    // roofs need the room, growing to 3.6 past the bridge so the owner stays clear of the controls at the bottom.
    const below = 1.4 + 2.2 * Math.min(1, Math.max(0, (depth - 4.2) / 3))
    const feet = depth + (below - halfHeight - up.y * (0 - centreY)) / -up.z
    // Never look past the lawns at z 27.
    const far = 27 - (halfHeight + up.y * (0 - centreY)) / -up.z
    z = Math.min(Math.max(far, wholeDepth), Math.max(Math.min(roofs, wholeDepth), feet))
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
