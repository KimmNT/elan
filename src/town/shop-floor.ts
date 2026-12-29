import * as T from 'three'
import type { Salon } from '../game/salon.ts'
import type { RentalBusiness } from './layout.ts'
import { t } from '../i18n/index.ts'
import { shopActors } from './shop-actors.ts'
import { shopFurniture } from './shop-furniture.ts'
import { shopLayout, distance, point, type Station } from './shop-layout.ts'

const directions: Record<string, [number, number]> = {
  KeyW: [0,-1], KeyS: [0,1], KeyA: [-1,0], KeyD: [1,0],
  ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0],
}

/** One renderer and one set of input listeners per open shop. The town supplies the clock. */
export function shopFloor(host: HTMLElement, game: Salon, id: RentalBusiness, allowed: () => boolean,
  interact: (station: Station) => void) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-6,6,5,-5,.1,60)
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  const canvas = renderer.domElement
  host.append(canvas)
  const layout = shopLayout(id)
  const { stations } = layout
  const room = shopFurniture(scene,id)
  const actors = shopActors(scene,game,id,layout)
  const { owner } = actors
  const keys = new Set<string>()
  const markers = new Map<Station, HTMLButtonElement>()
  const ray = new T.Raycaster()
  const ground = new T.Plane(new T.Vector3(0,1,0),0)
  const angle = .36
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const rotate = (x: number,z: number) => point(x*cos+z*sin,z*cos-x*sin)
  const target = new T.Vector3(0,1.4,.48)
  camera.position.copy(target).add(new T.Vector3(13*sin,10.6,13*cos))
  camera.lookAt(target)
  camera.updateMatrixWorld()
  const labels = {
    guest: '', bench: t(id === 'spa' ? 'Massage table' : 'Scent bar'), wrap: t('Gift wrapping'),
    computer: t('Computer'), till: t('Register'), door: t('Walk outside'),
  }
  let current: Station | undefined
  let ready = false
  let dirty = true, disposed = false
  let previous = performance.now(), lastDraw = 0, lastStyle = ''
  function stop() { keys.clear(); owner.stop() }
  function near(key: Station) {
    return distance(owner.pos,stations[key].stand) <= .85 && layout.clear(owner.pos,stations[key].stand)
  }
  function use(key: Station) {
    if (!allowed() || disposed || markers.get(key)?.hidden) return
    const { stand, at } = stations[key]
    stop()
    if (!near(key)) {
      owner.go(stand,Math.atan2(at.x-stand.x,at.z-stand.z))
      return
    }
    interact(key)
  }
  for (const key of Object.keys(stations) as Station[]) {
    if (key === 'wrap' && id === 'spa') continue
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'shop-pin'
    button.dataset.station = key
    button.textContent = labels[key]
    button.onclick = () => use(key)
    host.append(button)
    markers.set(key,button)
  }
  let width = 0, height = 0
  function resize() {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h || disposed) return
    width = w
    height = h
    const aspect = w/h, span = Math.max(5.06,6.55/aspect)
    camera.left = -span*aspect; camera.right = span*aspect
    camera.top = span; camera.bottom = -span
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
    const guest = stations.guest
    const guestY = (1-new T.Vector3(guest.at.x,guest.height,guest.at.z).project(camera).y)*h/2
    for (const [key,button] of markers) {
      const { at, height } = stations[key]
      const p = new T.Vector3(at.x,height,at.z).project(camera)
      // Leave the working side of the counter clear for the character behind it.
      const scale = h/(2*span)
      const y = (1-p.y)*h/2
      const dx = key === 'till' ? .9*scale + 50 : key === 'computer' ? -.8*scale :
        key === 'bench' ? -.87*scale : key === 'wrap' ? .48*scale : 0
      button.style.left = Math.min(w-65,Math.max(65,(1+p.x)*w/2 + dx))+'px'
      button.style.top = Math.max(47,key === 'bench' ? Math.min(y,guestY-48) : y)+'px'
    }
    dirty = true
  }
  canvas.oncontextmenu = e => e.preventDefault()
  let press: PointerEvent | undefined
  canvas.onpointerdown = e => { press = e.isPrimary ? e : undefined }
  canvas.onpointercancel = () => { press = undefined }
  canvas.onpointerup = e => {
    const down = press
    press = undefined
    if (!down || down.pointerId !== e.pointerId || !allowed() ||
      Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>12) return
    const r = canvas.getBoundingClientRect()
    // A prompt can reflow between frames. Use the projection that matches this tap.
    if (width !== host.clientWidth || height !== host.clientHeight) resize()
    const x = (e.clientX-r.left)/r.width*2-1, y = 1-(e.clientY-r.top)/r.height*2
    ray.setFromCamera(new T.Vector2(x,y),camera)
    const hit = ray.ray.intersectPlane(ground,new T.Vector3())
    if (!hit) return
    stop()
    // Screen-space hit areas let a tap on the actual counter or guest work like its label.
    if (e.button === 0) for (const [key,button] of markers) {
      if (button.hidden) continue
      const at = stations[key].at
      const center = new T.Vector3(at.x,key === 'door' ? 0 : .85,at.z).project(camera)
      if (Math.hypot((x-center.x)*r.width,(y-center.y)*r.height) < r.height*.16) return use(key)
    }
    if (Math.abs(hit.x) < 5.25 && hit.z >= -3 && hit.z < 4.25) owner.go(point(hit.x,hit.z))
  }
  const controls = new AbortController()
  const { signal } = controls
  window.addEventListener('blur',stop,{ signal })
  window.addEventListener('keyup',e => { keys.delete(e.code) },{ signal })
  window.addEventListener('keydown',e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !allowed()) return
    if (directions[e.code]) {
      e.preventDefault()
      keys.add(e.code)
      owner.stop()
    } else if (e.code === 'KeyE' && !e.repeat) {
      const nearby = [...markers.keys()].filter(k => !markers.get(k)!.hidden && near(k))
      const key = current && nearby.includes(current) ? current : nearby[0] ?? current
      if (key) use(key)
    }
  },{ signal })
  function update(held: boolean) {
    const now = performance.now()
    const dt = Math.min(.15,(now-previous)/1000)
    previous = now
    if (document.hidden || !host.clientWidth) { stop(); return }
    if (held) stop()
    if (width !== host.clientWidth || height !== host.clientHeight) resize()
    const shop = game.state[id]!
    const { guest, team } = shop
    let x=0,z=0
    for (const code of keys) { x+=directions[code][0]; z+=directions[code][1] }
    const state = actors.update(held ? 0 : dt,x || z ? rotate(x,z) : undefined)
    ready = state.ready
    const style = [shop.finish,shop.cabinet,state.packing,state.paying].join('/')
    if (style !== lastStyle) {
      room.style(shop.finish,shop.cabinet)
      lastStyle = style
      dirty = true
    }
    room.parcel.visible = id === 'perfume' && (state.packing || state.paying)
    if (state.paying) room.parcel.position.set(2.98,1.1,2.14)
    else room.parcel.position.set(3.2,1.2,-.51)
    current = team.manager || !guest ? undefined : guest.stage === 'waiting' ? (shop.stock ? 'guest' : 'computer')
      : guest.stage === 'checkout' ? 'till' : state.packing ? 'wrap' : 'bench'
    for (const [key,button] of markers) {
      const hidden = team.manager ? key !== 'computer' && key !== 'door' :
        key === 'guest' && (!guest || guest.stage !== 'waiting' || !ready)
      if (button.hidden !== hidden) button.hidden = hidden
      if (hidden) continue
      const label = key === 'guest' ? guest!.name : labels[key]
      if (button.textContent !== label) button.textContent = label
      button.classList.toggle('next',key === current)
      button.classList.toggle('near',near(key))
    }
    if (dirty || (!held && now-lastDraw >= (state.moving || keys.size ? 1000/40 : 1000/12))) {
      renderer.render(scene,camera)
      lastDraw = now
      dirty = false
    }
  }
  return {
    update, use, near, stop,
    get current() { return current },
    get ready() { return ready },
    dispose() {
      disposed = true
      controls.abort()
      actors.dispose()
      room.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
