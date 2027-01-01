import * as T from 'three'
import { Pipette, Ribbon } from 'lucide'
import type { Salon } from '../game/salon.ts'
import type { Perfume } from '../game/perfume.ts'
import { clockMinutes, shiftLight } from '../game/clock.ts'
import { t } from '../i18n/index.ts'
import { icon } from '../ui/controls/index.ts'
import { symbol } from '../ui/pictures.ts'
import { movementKey } from '../ui/settings.ts'
import { frameIndoorView, indoorHeading, indoorRenderer } from '../world/indoor-view.ts'
import { createTap, keepPath, type PathOrigin } from '../world/tap.ts'
import type { RentalBusiness } from './layout.ts'
import type { Point } from './paths.ts'
import { shopActors } from './shop-actors.ts'
import { perfumeShopActors } from './shop-perfume-actors.ts'
import { shopFurniture } from './shop-furniture.ts'
import { shopFrameDue, shopShadowDue, shopCareAction } from './shop-frame.ts'
import { isPot } from '../content/home.ts'
import { bindShopPinActivation } from './shop-pin.ts'
import { shopLayout, shopTask, fitShopPrompt, distance, point, type PromptBox, type ShopTarget, type Spot, type Station } from './shop-layout.ts'

const directions: Record<string, readonly [right: number, up: number]> = {
  KeyW: [0,1], KeyS: [0,-1], KeyA: [-1,0], KeyD: [1,0],
  ArrowUp: [0,1], ArrowDown: [0,-1], ArrowLeft: [-1,0], ArrowRight: [1,0],
}

function mouseMovement() {
  try { return localStorage.getItem(movementKey) === 'mouse' } catch { return false }
}

function perfumeState(game: Salon): Perfume | null {
  const shop = game.state.perfume
  return shop && 'orders' in shop ? shop as Perfume : null
}

/** One renderer and input surface per visit. The town supplies the clock and holds input during panels. */
export function shopFloor(host: HTMLElement, game: Salon, id: RentalBusiness, allowed: () => boolean,
  interact: (station: Station, guestId?: number) => void) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera()
  const renderer = indoorRenderer()
  const canvas = renderer.domElement
  renderer.shadowMap.autoUpdate = false
  host.tabIndex = -1
  host.append(canvas)
  let deskCount = id === 'perfume' ? perfumeState(game)?.desks ?? 1 : 1
  let layout = shopLayout(id,deskCount)
  const room = shopFurniture(scene,id)
  const perfumeActors = id === 'perfume' ? perfumeShopActors(scene,game,() => layout) : undefined
  const spaActors = id === 'spa' ? shopActors(scene,game,id,layout) : undefined
  const actors = perfumeActors ?? spaActors!
  if (perfumeActors) room.setDesks(layout.mixing.map(desk => desk.centre))
  const { owner } = actors
  const careAction = shopCareAction()
  let careStation: Station | undefined
  const keys = new Set<string>()
  const markers = new Map<Station, { button: HTMLButtonElement; label: HTMLSpanElement }>()
  let spots = Object.entries(layout.stations) as [Station,Spot][]
  let targets = new Map<Station,ShopTarget>()
  const ray = new T.Raycaster()
  const ground = new T.Plane(new T.Vector3(0,1,0),0)
  const destination = new T.Mesh(new T.RingGeometry(.19,.24,36),
    new T.MeshBasicMaterial({ color: 0x6f9475, side: T.DoubleSide, depthWrite: false }))
  destination.rotation.x = -Math.PI/2
  destination.visible = false
  scene.add(destination)
  const controls = new AbortController()
  const { signal } = controls
  const tap = createTap()
  const page = host.ownerDocument
  const win = page.defaultView!
  const touch = win.matchMedia('(pointer: coarse)')
  let current: Station | undefined
  let ready = false
  let dirty = true, disposed = false
  let wasMoving = false
  let previous = performance.now(), lastShadow = 0, lastStyle = '', lastCare = '', lastLight = -1
  let width = 0, height = 0
  let pointer: { x: number; y: number } | undefined
  let pressed: { id: number; x: number; y: number } | undefined
  let pathOrigin: PathOrigin | undefined
  let rightClick = mouseMovement()

  function cancelWalk() {
    owner.stop()
    pathOrigin = undefined
    if (destination.visible) dirty = true
    destination.visible = false
  }

  function stop() {
    keys.clear()
    tap.cancel()
    pressed = undefined
    cancelWalk()
  }

  function near(key: Station) {
    const spot = layout.stations[key]
    return !!spot && distance(owner.pos,spot.stand) <= (key.startsWith('guest') ? 1.52 : spot.label === 'Sweep' ? .87 : 1.35)
      && layout.clear(owner.pos,spot.stand)
  }

  function available(key: Station) {
    return !!layout.stations[key] && (key === 'computer' || key === 'door' || !!targets.get(key)?.ready)
  }

  function isScentBar(key: Station) {
    return layout.mixing.some(desk => desk.key === key)
  }

  function walkTo(target: Point, origin: PathOrigin, face = 0) {
    if (!allowed() || disposed || careAction.active || !layout.free(target)) return
    stop()
    const endpoint = owner.go(target,face)
    if (!endpoint) return
    rightClick = mouseMovement()
    pathOrigin = origin
    destination.position.set(endpoint.x,.029,endpoint.z)
    destination.visible = true
    dirty = true
  }

  function approach(key: Station, origin: PathOrigin) {
    const spot = layout.stations[key]
    if (spot && available(key))
      walkTo(spot.stand,origin,Math.atan2(spot.at.x-spot.stand.x,spot.at.z-spot.stand.z))
  }

  function use(key: Station, allowApproach = true) {
    if (!allowed() || disposed || careAction.active || !available(key)) return
    if (!near(key)) {
      if (allowApproach) approach(key,'tap')
      return
    }
    stop()
    interact(key,targets.get(key)?.guestId)
  }

  function addMarker(key: Station, spot: Spot) {
    const button = page.createElement('button')
    const label = page.createElement('span')
    button.type = 'button'
    button.className = 'shop-pin pin glass'
    button.dataset.station = key
    button.hidden = true
    label.textContent = t(spot.label)
    const shape = spot.icon === 'Pipette' ? icon(Pipette) : spot.icon === 'Ribbon' ? icon(Ribbon) : symbol(spot.icon)
    shape.classList.add('symbol')
    button.append(shape,label)
    bindShopPinActivation(button,tap,signal,allowed,() => targets.get(key)?.guestId,
      canApproach => use(key,canApproach || isScentBar(key)))
    button.addEventListener('pointerdown',event => {
      if (!allowed()) return
      if (event.pointerType === 'mouse' && event.button === 2 && mouseMovement()) {
        event.preventDefault()
        approach(key,'mouse')
      }
    },{ signal })
    button.addEventListener('pointerenter',() => { button.classList.add('hover') },{ signal })
    button.addEventListener('pointerleave',() => {
      button.classList.remove('hover')
      if (tap.active) tap.cancel()
    },{ signal })
    host.append(button)
    markers.set(key,{ button,label })
  }
  for (const [key,spot] of spots) addMarker(key,spot)

  function syncMarkers() {
    spots = Object.entries(layout.stations) as [Station,Spot][]
    for (const [key,{ button }] of markers) if (!layout.stations[key]) {
      button.remove()
      markers.delete(key)
    }
    for (const [key,spot] of spots) if (!markers.has(key)) addMarker(key,spot)
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h || disposed || w === width && h === height) return
    width = w
    height = h
    frameIndoorView(camera,w/h,layout.frame)
    renderer.setSize(w,h,false)
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)

  function project(position: T.Vector3) {
    const p = position.project(camera)
    return { x: (1+p.x)*width/2, y: (1-p.y)*height/2 }
  }

  function atScreen(spot: Spot) {
    return project(new T.Vector3(spot.at.x,spot.height,spot.at.z))
  }

  function coveredAreas(): PromptBox[] {
    const areas = actors.people().map(root => {
      const feet = project(root.localToWorld(new T.Vector3(0,.14,0)))
      const head = project(root.localToWorld(new T.Vector3(0,1.86,0)))
      const pad = Math.max(10,Math.abs(feet.y-head.y)*.23)
      return { left: Math.min(feet.x,head.x)-pad, right: Math.max(feet.x,head.x)+pad,
        top: Math.min(feet.y,head.y)-3, bottom: Math.max(feet.y,head.y)+3 }
    })
    const origin = host.getBoundingClientRect()
    for (const panel of host.parentElement?.querySelectorAll('.store-hint, .store-task') ?? []) {
      const rect = panel.getBoundingClientRect()
      if (rect.width && rect.height)
        areas.push({ left:rect.left-origin.left, right:rect.right-origin.left,
          top:rect.top-origin.top, bottom:rect.bottom-origin.top })
    }
    return areas
  }

  function hit(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect()
    const radius = Math.max(24,height*.085)
    let closest = radius
    let selected: Station | undefined
    for (const [key,spot] of spots) {
      if (!available(key)) continue
      const anchor = atScreen(spot)
      const offset = key === 'door' ? 0 : key.startsWith('guest') ? .8 : .45
      const gap = Math.hypot(clientX-rect.left-anchor.x,clientY-rect.top-anchor.y-radius*offset)
      if (gap < closest) {
        selected = key
        closest = gap
      }
    }
    return selected
  }

  function floorPoint(event: PointerEvent) {
    resize()
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const cursor = new T.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2)
    ray.setFromCamera(cursor,camera)
    const target = ray.ray.intersectPlane(ground,new T.Vector3())
    if (target) return point(target.x,target.z)
  }

  host.addEventListener('contextmenu',event => { if (mouseMovement()) event.preventDefault() },{ signal })
  canvas.addEventListener('pointerdown',event => {
    if (!allowed()) return
    host.focus({ preventScroll: true })
    if (event.pointerType !== 'mouse') {
      tap.down(event)
    } else if (event.button === 2 && mouseMovement()) {
      event.preventDefault()
      const target = floorPoint(event)
      const key = hit(event.clientX,event.clientY)
      // The scent bar pin handles its own clicks. Its larger canvas hit area overlaps the aisle.
      if (key && !(isScentBar(key) && target && layout.free(target))) approach(key,'mouse')
      else if (target) walkTo(target,'mouse')
    } else if (event.button === 0) {
      pressed = { id: event.pointerId, x: event.clientX, y: event.clientY }
    }
  },{ signal })
  canvas.addEventListener('pointermove',event => {
    tap.move(event)
    if (event.pointerType === 'mouse') pointer = { x: event.clientX, y: event.clientY }
  },{ signal })
  canvas.addEventListener('pointerleave',() => {
    pointer = pressed = undefined
    tap.cancel()
  },{ signal })
  canvas.addEventListener('pointerup',event => {
    if (event.pointerType !== 'mouse') {
      if (tap.up(event)) {
        const target = floorPoint(event)
        if (target) walkTo(target,'tap')
      }
      return
    }
    const start = pressed
    pressed = undefined
    if (!allowed() || event.button !== 0 || start?.id !== event.pointerId ||
      Math.hypot(start.x-event.clientX,start.y-event.clientY)>12) return
    resize()
    const key = hit(event.clientX,event.clientY)
    if (key) use(key,false)
  },{ signal })
  win.addEventListener('pointerdown',event => {
    if (tap.active && event.pointerId !== tap.pointer) tap.cancel()
  },{ capture: true, signal })
  win.addEventListener('pointercancel',() => { tap.cancel(); pressed = undefined },{ capture: true, signal })
  win.addEventListener('blur',() => { pointer = undefined; stop() },{ signal })
  win.addEventListener('keyup',event => { keys.delete(event.code) },{ signal })
  win.addEventListener('keydown',event => {
    if (event.ctrlKey || event.metaKey || event.altKey || !allowed() || careAction.active ||
      event.target instanceof HTMLElement &&
      event.target.closest('button:not(.shop-pin), a[href], input, textarea, select, [contenteditable]')) return
    if (directions[event.code]) {
      event.preventDefault()
      keys.add(event.code)
      cancelWalk()
    } else if (event.code === 'KeyE' && !event.repeat) {
      const nearby = spots.filter(([key]) => available(key) && near(key))
        .sort((a,b) => distance(owner.pos,a[1].stand)-distance(owner.pos,b[1].stand))
      const key = id === 'spa' && current && nearby.some(([key]) => key === current) ? current : nearby[0]?.[0]
      if (key) {
        event.preventDefault()
        use(key,false)
      }
    }
  },{ signal })

  function update(held: boolean) {
    const now = performance.now()
    const dt = Math.min(.15,(now-previous)/1000)
    previous = now
    if (page.hidden || !host.clientWidth) { stop(); return }
    if (held) stop()
    const rightClickNow = mouseMovement()
    if (pathOrigin && !keepPath(pathOrigin,rightClick,rightClickNow)) cancelWalk()
    rightClick = rightClickNow
    const shop = game.state[id]!
    const perfume = id === 'perfume' ? perfumeState(game) : null
    if (perfume && perfume.desks !== deskCount) {
      deskCount = perfume.desks
      stop()
      layout = shopLayout(id,deskCount)
      room.setDesks(layout.mixing.map(desk => desk.centre))
      syncMarkers()
      lastCare = ''
      width = 0
    }
    resize()
    let right = 0, up = 0
    for (const code of keys) { right += directions[code][0]; up += directions[code][1] }
    const direction = right || up ? indoorHeading(camera,right,up) : undefined
    const walkingTime = held ? 0 : dt
    let state
    if (perfumeActors && perfume) {
      const frame = perfumeActors.update(walkingTime,perfume,direction)
      targets = frame.targets
      const work = [...targets.keys()].filter(key => targets.get(key)?.guestId != null)
      current = (['till','wrap',...work] as Station[]).find(key => targets.get(key)?.ready) ?? work[0]
      ready = !!current && !!targets.get(current)?.ready
      const care = [perfume.dry,perfume.dirt].join('/')
      if (care !== lastCare) {
        const dirt = perfume.dirt.flatMap(id => {
          const spot = layout.stations[`dirt${id}`]
          return spot ? [{ id, at:spot.at }] : []
        })
        room.care(perfume.dry,dirt)
        lastCare = care
        dirty = true
      }
      state = frame
    } else if (spaActors) {
      const guest = game.state.spa?.guest
      const frame = spaActors.update(walkingTime,direction)
      ready = frame.ready
      current = shopTask(shop.team.manager,guest?.stage,shop.stock,frame.packing)
      targets.clear()
      if (current) targets.set(current,{ ready, guestId:guest?.id, label:current === 'guest' ? guest?.name : undefined })
      state = frame
    } else return
    if (careAction.active && careStation) {
      const spot = layout.stations[careStation]
      if (spot) {
        owner.chore(isPot(careStation) ? 'water' : 'sweep',spot.at,walkingTime)
      }
      careAction.step(dt,held)
      if (!careAction.active) { owner.clearChore(); careStation = undefined }
    }
    if (destination.visible && owner.arrived) cancelWalk()

    const style = [shop.finish,shop.cabinet,state.packing,state.paying].join('/')
    if (style !== lastStyle) {
      room.style(shop.finish,shop.cabinet)
      const parcel = layout.details.packing?.parcel
      room.parcel.visible = !!parcel && state.packing
      room.tillParcel.visible = !!parcel && state.paying
      if (parcel) room.parcel.position.set(...parcel)
      room.tillParcel.position.set(...layout.posts.cashierParcel)
      lastStyle = style
      dirty = true
    }
    const minute = Math.floor(clockMinutes(game.state))
    if (minute !== lastLight) {
      room.updateLight(shiftLight(minute))
      lastLight = minute
      dirty = true
    }
    const hovered = !held && pointer ? hit(pointer.x,pointer.y) : undefined
    const covered = held ? [] : coveredAreas()
    const ordered = [...spots].sort(([a],[b]) => Number(b === current)-Number(a === current))
    const visiblePins: { key: Station; spot: Spot; button: HTMLButtonElement }[] = []
    for (const [key,spot] of ordered) {
      const { button,label } = markers.get(key)!
      const close = available(key) && near(key)
      const pointed = hovered === key
      const visible = !held && !careAction.active && available(key) && (targets.has(key) || close || pointed || button.matches(':focus,:hover'))
      if (button.hidden === visible) button.hidden = !visible
      button.classList.toggle('next',key === current)
      button.classList.toggle('near',close)
      button.classList.toggle('hover',pointed || button.matches(':hover'))
      if (!visible) continue
      const target = targets.get(key)
      const name = target?.label ?? t(spot.label)
      if (target?.guestId === undefined) delete button.dataset.guest
      else if (button.dataset.guest !== String(target.guestId)) button.dataset.guest = String(target.guestId)
      const text = close && !touch.matches ? 'E · '+name : name
      if (label.textContent !== text) label.textContent = text
      visiblePins.push({ key,spot,button })
    }
    // Read all pin sizes before applying positions so each pin shares the same layout pass.
    const measured = visiblePins.map(pin => ({ ...pin,
      size:{ width:pin.button.offsetWidth,height:pin.button.offsetHeight } }))
    for (const { key,spot,button,size } of measured) {
      const anchor = atScreen(spot)
      if (key === 'door') anchor.y += size.height*.75
      const placed = fitShopPrompt(anchor,size,{ width,height },covered)
      covered.push(placed.box)
      const left = placed.left+'px', top = placed.top+'px'
      if (button.style.left !== left) button.style.left = left
      if (button.style.top !== top) button.style.top = top
    }
    const moving = !held && (state.moving || keys.size > 0)
    if (shopFrameDue(held,dirty)) {
      if (shopShadowDue(now,lastShadow,dirty || wasMoving && !moving)) {
        renderer.shadowMap.needsUpdate = true
        lastShadow = now
      }
      renderer.render(scene,camera)
      dirty = false
    }
    wasMoving = moving
  }
  return {
    update, use, near, stop,
    care(key: Station, done: () => void) {
      if (!layout.stations[key] || !available(key) || !near(key) || careAction.active) return false
      stop()
      careStation = key
      return careAction.start(done)
    },
    get current() { return current },
    get ready() { return ready },
    target(key: Station) { return targets.get(key) },
    dispose() {
      disposed = true
      careAction.cancel()
      owner.clearChore()
      observer.disconnect()
      controls.abort()
      actors.dispose()
      room.dispose()
      destination.geometry.dispose()
      destination.material.dispose()
      for (const { button } of markers.values()) button.remove()
      canvas.remove()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
