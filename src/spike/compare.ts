// Throwaway trial page: today's owner next to the smooth trial, same look and camera framing.
import * as T from 'three'
import type { Look } from '../content/wardrobe.ts'
import type { OwnerZoom } from '../world/owner-preview.ts'
import { Person } from '../world/people.ts'
import { contact } from '../world/lighting.ts'
import { smoothOwner } from './smooth-owner.ts'

const look: Look = {
  gender: 'female', skin: 'peach', eyes: 'brown', hair: 'waves', hairColor: 'teal',
  top: 'stripes', bottoms: 'skirt', shoes: 'boots', apron: false, head: 'flower', wrist: ['watch', 'gold']
}

// Both models share the Wardrobe lighting, framing and turntable controls.
function preview(canvas: HTMLCanvasElement, build: (look: Look) => T.Group) {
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
  // Only the four fixed looks in this comparison can be selected.
  const looks = new Map<string, T.Group>()
  const bounds = new T.Box3()
  let width = 0, height = 0

  function update(next: Look) {
    let person = looks.get(next.hair)
    if (!person) {
      person = build(next)
      looks.set(next.hair, person)
    }
    model.clear()
    model.rotation.y = 0
    model.add(person)
    model.updateMatrixWorld(true)
    bounds.setFromObject(person, true)
    shadow.position.y = bounds.min.y - .012
  }
  update(look)

  function render(angle: number, zoom: OwnerZoom) {
    model.rotation.y = angle
    shadow.visible = zoom === 'full'
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    if (w !== width || h !== height) {
      renderer.setSize(w, h, false)
      width = w
      height = h
    }
    const aspect = w / h
    const views = {
      full: { aim: (bounds.min.y + bounds.max.y) / 2 + .022, height: (bounds.max.y - bounds.min.y) * 1.12, width: 1.02 },
      face: { aim: bounds.max.y - .22, height: .59, width: .63 },
      wrist: { aim: .67, height: .65, width: .81 },
      side: { aim: bounds.max.y - .30, height: .81, width: .83 }
    }
    const { aim, height: viewHeight, width: viewWidth } = views[zoom]
    const half = Math.max(viewHeight, viewWidth / aspect) / 2
    Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
    camera.position.set(0, aim + (zoom === 'full' ? .40 : .15), 4.2)
    camera.lookAt(0, aim, 0)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  return { canvas, update, render }
}

const previews = [
  preview(document.querySelector<HTMLCanvasElement>('#today')!, next => new Person(new T.Group(), 2, 'player', next).root),
  preview(document.querySelector<HTMLCanvasElement>('#smooth')!, smoothOwner)
]
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let angle = -.22, zoom: OwnerZoom = 'full'
let last = 0, pausedUntil = 0, pending = 0
let drag: { id: number, x: number } | undefined
function redraw() {
  if (!pending) pending = requestAnimationFrame(frame)
}
function frame(now: number) {
  pending = 0
  if (zoom === 'full' && !reducedMotion.matches && !drag) {
    if (last && now >= pausedUntil) angle += Math.min(.05, (now - last) / 1000) * .54
    redraw()
  }
  last = now
  for (const panel of previews) panel.render(angle, zoom)
}
const resize = new ResizeObserver(redraw)
reducedMotion.addEventListener('change', redraw)
for (const { canvas } of previews) {
  resize.observe(canvas)
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return
    drag = { id: event.pointerId, x: event.clientX }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return
    angle += (event.clientX - drag.x) * .012
    drag.x = event.clientX
    redraw()
  })
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== drag?.id) return
    drag = undefined
    pausedUntil = performance.now() + 3500
    redraw()
  })
}
redraw()
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hair]')) {
  button.addEventListener('click', () => {
    look.hair = button.dataset.hair!
    look.head = look.hair === 'pony' || look.hair === 'curls' ? null : 'flower'
    for (const panel of previews) panel.update({ ...look })
    redraw()
    for (const other of document.querySelectorAll('[data-hair]')) other.setAttribute('aria-pressed', String(other === button))
  })
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
  button.addEventListener('click', () => {
    zoom = button.dataset.zoom as OwnerZoom
    angle = zoom === 'side' ? -1.18 : zoom === 'full' ? -.22 : 0
    pausedUntil = performance.now() + 1200
    redraw()
    for (const other of document.querySelectorAll('[data-zoom]')) other.setAttribute('aria-pressed', String(other === button))
  })
}
