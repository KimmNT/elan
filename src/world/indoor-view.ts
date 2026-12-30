import * as T from 'three'

export type IndoorFrame = { vertical: number; horizontal: number; x?: number; y?: number; z?: number }

export function indoorRenderer(canvas?: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = .96
  return renderer
}

/** The Nail Salon's fixed view. Each room supplies its framing in world metres. */
export function frameIndoorView(camera: T.OrthographicCamera, aspect: number, frame: IndoorFrame) {
  const { x = 0, y = .87, z = -.18 } = frame
  camera.position.set(x + 3.2, y + 10.53, z + 12.78)
  camera.lookAt(x, y, z)
  camera.near = .1
  camera.far = 65
  const span = Math.max(frame.vertical, frame.horizontal / aspect)
  camera.left = -span * aspect / 2
  camera.right = span * aspect / 2
  camera.top = span / 2
  camera.bottom = -span / 2
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
}

export function indoorHeading(camera: T.Camera, right: number, up: number) {
  const forward = camera.getWorldDirection(new T.Vector3())
  forward.y = 0
  forward.normalize()
  return new T.Vector3(-forward.z, 0, forward.x).multiplyScalar(right).addScaledVector(forward, up).normalize()
}
