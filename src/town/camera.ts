import { OrthographicCamera, Vector3 } from 'three'

// One frame for walking, interactions and both map styles. Only resizing the
// viewport changes the bounds. The width covers both ends of the promenade,
// and the height includes the roof ridges and the far path past the fountains.
export function frameTown(camera: OrthographicCamera, width: number, height: number) {
  const aspect = width / height
  const span = Math.max(22.4, aspect * 19.6)
  const center = new Vector3(0, 1.25, 5.05)
  camera.position.setFromSphericalCoords(40, Math.PI / 2 - 0.545, 0.135).add(center)
  camera.lookAt(center)
  camera.right = span / 2
  camera.left = -camera.right
  camera.top = camera.right / aspect
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
