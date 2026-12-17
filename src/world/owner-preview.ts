import * as T from 'three'
import type { Look } from '../content/wardrobe.ts'
import { Person } from './people.ts'
import { contact } from './lighting.ts'

export type OwnerZoom = 'full' | 'face' | 'wrist' | 'side'
export interface OwnerPreview {
  update(look: Look): void
  setZoom(mode: OwnerZoom): void
  dispose(): void
}

/** Live portrait. The caller owns the backdrop and disposes the renderer when the panel closes. */
export function createOwnerPreview(canvas: HTMLCanvasElement, look: Look): OwnerPreview {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7))
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20)
  const model = new T.Group()
  const key = new T.DirectionalLight(0xffe6c9, 2.45)
  key.position.set(-2.8, 4, 4.5)
  const rim = new T.DirectionalLight(0xffd6ba, 1.28)
  rim.position.set(2.4, 3, -3)
  scene.add(model, key, rim, new T.HemisphereLight(0xfff7e7, 0xb7abb5, 1.95))
  const shadow = contact(scene, 0, .012, .72, .59, .22)
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const touchAction = canvas.style.touchAction
  canvas.style.touchAction = 'none'
  let person = new Person(model, 2, 'player', look)
  let bounds = measure()
  let signature = JSON.stringify(look)
  let angle = -.22
  let zoom: OwnerZoom = 'full'
  let pointer: { id: number; x: number } | undefined
  let stopTurningUntil = 0
  let frameId = 0
  let lastFrame: number | undefined
  let width = 0, height = 0
  let disposed = false

  function measure() {
    const previous = model.rotation.y
    model.rotation.y = 0
    scene.updateMatrixWorld(true)
    const result = new T.Box3().setFromObject(person.root, true)
    model.rotation.y = previous
    return result
  }

  function render(now: number) {
    frameId = 0
    if (disposed) return
    const dt = lastFrame === undefined ? 0 : Math.min(.05, (now - lastFrame) / 1000)
    lastFrame = now
    const turning = !motion.matches && zoom === 'full' && !pointer && now >= stopTurningUntil
    if (turning) angle = (angle + dt * .54) % (Math.PI * 2)
    model.rotation.y = angle
    shadow.visible = zoom === 'full'
    shadow.position.y = bounds.min.y - .012
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (w && h) {
      if (w !== width || h !== height) {
        renderer.setSize(w, h, false)
        width = w
        height = h
      }
      const aspect = w / h
      const fullCenter = (bounds.min.y + bounds.max.y) / 2
      const views = {
        full: { aim: fullCenter + .022, height: (bounds.max.y - bounds.min.y) * 1.12, width: 1.02 },
        face: { aim: bounds.max.y - .22, height: .59, width: .63 },
        wrist: { aim: .67, height: .65, width: .81 },
        side: { aim: bounds.max.y - .30, height: .81, width: .83 }
      }
      const { aim, height: targetHeight, width: minWidth } = views[zoom]
      const half = Math.max(targetHeight, minWidth / aspect) / 2
      camera.left = -half * aspect
      camera.right = half * aspect
      camera.top = half
      camera.bottom = -half
      camera.position.set(0, aim + (zoom === 'full' ? .40 : .15), 4.2)
      camera.lookAt(0, aim, 0)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }
    if (!motion.matches && zoom === 'full' && !pointer) invalidate()
  }

  function invalidate() {
    if (!disposed && !frameId) frameId = requestAnimationFrame(render)
  }

  function down(event: PointerEvent) {
    if (event.button !== 0 || pointer || zoom === 'side') return
    pointer = { id: event.pointerId, x: event.clientX }
    canvas.setPointerCapture(event.pointerId)
  }
  function drag(event: PointerEvent) {
    if (!pointer || pointer.id !== event.pointerId || zoom === 'side') return
    angle += (event.clientX - pointer.x) * .012
    pointer.x = event.clientX
    invalidate()
  }
  function release(event: PointerEvent) {
    if (!pointer || pointer.id !== event.pointerId) return
    pointer = undefined
    stopTurningUntil = performance.now() + 3500
    invalidate()
  }

  const resize = new ResizeObserver(invalidate)
  resize.observe(canvas)
  motion.addEventListener('change', invalidate)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', drag)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('lostpointercapture', release)
  invalidate()

  return {
    update(next: Look) {
      const key = JSON.stringify(next)
      if (disposed || key === signature) return
      signature = key
      person.dispose()
      person = new Person(model, 2, 'player', next)
      bounds = measure()
      invalidate()
    },
    setZoom(mode: OwnerZoom) {
      if (disposed || mode === zoom) return
      zoom = mode
      angle = mode === 'side' ? -1.18 : mode === 'full' ? -.22 : 0
      stopTurningUntil = performance.now() + 1200
      invalidate()
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (frameId) cancelAnimationFrame(frameId)
      resize.disconnect()
      motion.removeEventListener('change', invalidate)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', drag)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointercancel', release)
      canvas.removeEventListener('lostpointercapture', release)
      if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id)
      canvas.style.touchAction = touchAction
      person.dispose()
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
