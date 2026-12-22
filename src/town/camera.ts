import { OrthographicCamera, Vector3 } from 'three'

/** Half the width of everything drawn along the street, from the Décor store's west wall to the last shop. */
const townHalf = 35

/** Width of the walking view: enough for the promenade, bridge and park in the middle of the street. */
export function viewSpan(width: number, height: number) {
  // The view turns slightly towards the west, so roofs on the left sit higher on screen than on the right.
  // 20.8 units of height leave room above them on wide screens, including City Hall's tower.
  return Math.max(22.4, (width / height) * 20.8)
}

/**
 * Where the view is centred. Walking follows the owner along the street and stops at both ends.
 * The map views zoom out to the whole street on wide screens; tall screens keep the walking width.
 */
export function frameTown(camera: OrthographicCamera, width: number, height: number, focus = 0, overview = false) {
  const aspect = width / height
  const walking = viewSpan(width, height)
  const span = overview && aspect >= 1 ? Math.max(walking, townHalf * 2) : walking
  const room = Math.max(0, townHalf - span / 2)
  const x = Math.max(-room, Math.min(room, focus))
  const center = new Vector3(x, 1.25, 5.05)
  camera.position.setFromSphericalCoords(40, Math.PI / 2 - 0.545, 0.135).add(center)
  camera.lookAt(center)
  camera.right = span / 2
  camera.left = -camera.right
  camera.top = camera.right / aspect
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return { x, span }
}
