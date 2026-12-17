import { lighting, contact } from './lighting.ts'
import * as T from 'three'
import { isPet, isPot, visiblePot } from '../content/home.ts'
import { careTargets, dirtTargets, type CareTarget } from './care.ts'
import { box, cylinder, group } from './props.ts'
import { Person } from './people.ts'
import { buildRoom, benchX, benchZ, depth, deskX, deskZ, door, till, width } from './room.ts'
import type { SalonWorld, WorldState } from './index.ts'

type Point = { x: number; z: number }
type Anchor = { point: Point; height: number; stand: Point; radius?: number; hitOffset?: number }
type Guest = WorldState['guests'][number]
type Actor = { model: Person; guest: Guest; path: Point[]; exiting?: boolean }
const entrance = { x: -4.45, z: 1.28 }
const checkout = (index: number) => ({ x: 3.06 - index % 2 * .75, z: -.60 + Math.floor(index / 2) * .63 })
const deskSeat = (i: number) => ({ x: deskX[i], z: deskZ - .81 })
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD'])
const difference = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export class World implements SalonWorld {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera()
  private room
  private light: (progress:number)=>void
  private clock = -1
  private evening = 0
  private reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  private petFrame=-1
  private player: Person
  private playerLook = ''
  private playerShadow: T.Mesh
  private employee: Person
  private marker: T.Mesh<T.ConeGeometry, T.MeshBasicMaterial>
  private highlight: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  private actors = new Map<number, Actor>()
  private keys = new Set<string>()
  private state: WorldState = { guests: [], secondDesk: false, staff: false, decor: false }
  private iw = 0
  private ih = 0
  private pointer?: { x: number; y: number }
  private broom = group(this.scene, 0, 0, 0)
  private sweeping?: { point: Point; time: number; done: () => void }
  private elapsed = 0
  private petTime = -Infinity
  private paused = false
  private redraw = true
  private settle = 0
  private hoverId?: string
  private touchStart?: Point

  constructor(private canvas: HTMLCanvasElement, private onAction: (id: string) => void) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = .96
    this.light=lighting(this.scene)
    this.light(0)
    this.camera.position.set(3.2, 11.4, 12.6)
    this.camera.lookAt(0, .87, -.18)
    this.camera.near = .1
    this.camera.far = 65
    this.camera.updateMatrixWorld()
    this.room = buildRoom(this.scene)
    this.broom.visible = false
    cylinder(this.broom,0,.65,0,.022,.022,1.3,0xb57a44)
    box(this.broom,0,.135,0,.44,.078,.115,0x466354)
    for (let i=-5;i<=5;i++) box(this.broom,.039*i,.062,0,.037,.12,.095,i%2?0xd59a50:0xe7b968,.008)
    this.player = new Person(this.scene, 2, 'player')
    this.playerShadow = contact(this.player.root,0,0,.82,.59,.7)
    this.player.root.position.set(-3.06, 0, 1.42)
    this.player.root.rotation.y = -1
    this.employee = new Person(this.scene, 5, 'staff')
    contact(this.employee.root,0,0,.82,.59,.7)
    this.employee.root.position.set(.55, 0, -.44)
    this.employee.root.rotation.y = Math.PI
    this.marker = new T.Mesh(new T.ConeGeometry(.109, .173, 3), new T.MeshBasicMaterial({ color: 0xffeed2 }))
    this.marker.rotation.z = Math.PI
    this.player.root.add(this.marker)
    this.highlight = new T.Mesh(new T.RingGeometry(.30, .35, 40),
      new T.MeshBasicMaterial({ color: 0xffe9b3, transparent: true, opacity: .78, side: T.DoubleSide }))
    this.highlight.rotation.x = -Math.PI / 2
    this.scene.add(this.highlight)
    this.sync(this.state)
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.clearKeys)
    canvas.addEventListener('pointermove', this.pointerMove)
    canvas.addEventListener('pointerleave', this.pointerLeave)
    canvas.addEventListener('pointerdown', this.pointerDown)
    canvas.addEventListener('pointerup', this.pointerUp)
    canvas.addEventListener('pointercancel', this.pointerLeave)
    this.resize()
  }

  sync(state: WorldState) {
    this.redraw = true
    const first = this.actors.size === 0 && this.elapsed === 0
    this.room.setPlants(state.plants, Boolean(state.dry))
    const latest = state.cuddled?.find(id => !this.state.cuddled?.includes(id))
    this.room.care.setPets(state.pets ?? [], state.cuddled ?? [], latest)
    if (latest && !first) this.petTime = this.elapsed
    if (!state.cuddled?.length) this.petTime = -Infinity
    this.room.care.setDirt(state.dirt ?? [])
    this.state = state
    const lookKey = state.look ? JSON.stringify(state.look) : ''
    if (lookKey !== this.playerLook) {
      this.playerLook = lookKey
      const current = this.player.root
      const replacement = new Person(this.scene, 2, 'player', state.look ?? undefined)
      replacement.root.position.copy(current.position)
      replacement.root.quaternion.copy(current.quaternion)
      // The marker and contact shadow belong to the world, independent of the outfit.
      replacement.root.add(this.marker, this.playerShadow)
      this.player.dispose()
      this.player = replacement
    }
    this.room.secondDesk.visible = state.secondDesk
    this.room.setDecor(state.decor, state.display)
    this.room.setFinishes(state.wall, state.wallHex, state.floor)
    this.employee.root.visible = state.staff
    this.employee.root.position.x = state.technicianDesk !== undefined ? deskX[state.technicianDesk] : 1.95
    this.employee.root.position.z = state.technicianDesk !== undefined ? -.64 : -2.16
    this.employee.root.rotation.y = state.technicianDesk !== undefined ? Math.PI : 0
    const player = this.player.root.position
    if (!this.walkable(player, true)) {
      // A newly adopted pet or a second desk can occupy the player's last position.
      const bed = state.pets?.find(id => difference(player,careTargets[id].point) < .47)
      player.z = bed ? careTargets[bed].stand.z : deskZ + .70
    }
    for (const setLamp of this.room.lamps) setLamp(Boolean(state.lamp))

    const incoming = new Set(state.guests.map(guest => guest.id))
    for (const [id, actor] of this.actors) {
      if (!incoming.has(id) && !actor.exiting) {
        actor.exiting = true
        actor.path = this.route(actor.model.root.position, entrance)
      }
    }
    for (const guest of state.guests) {
      const destination = this.destination(guest)
      const previous = this.actors.get(guest.id)
      if (previous) {
        if (previous.exiting || previous.path.length || guest.place !== previous.guest.place || guest.index !== previous.guest.index) {
          previous.path = this.route(previous.model.root.position, destination)
        }
        previous.guest = { ...guest }
        previous.exiting = false
        continue
      }
      const model = new Person(this.scene, guest.person, 'guest')
      contact(model.root,0,0,.82,.59,.7)
      const origin = first ? destination : entrance
      model.root.position.set(origin.x, 0, origin.z)
      model.root.rotation.y = this.facing(guest)
      this.actors.set(guest.id, {
        model, guest: { ...guest }, path: first ? [] : this.route(origin, destination)
      })
    }
  }

  departing() {
    return [...this.actors.values()].some(actor => actor.exiting)
  }

  arrived(id: number) {
    return this.actors.get(id)?.path.length === 0
  }

  private destination(guest: Guest): Point {
    switch (guest.place) {
      case 'door': return { x: door.x, z: Math.min(3.08, door.z + guest.index * .59) }
      case 'bench': return { x: benchX, z: benchZ - .83 + guest.index % 3 * .78 }
      case 'desk': return deskSeat(guest.index)
      case 'till': return checkout(guest.index)
    }
  }

  private facing(guest: Guest) {
    if (guest.place === 'door') return Math.PI / 2
    if (guest.place === 'bench') return -Math.PI / 2
    return 0
  }

  private walkable(point: Point, player = false) {
    const { x, z } = point
    if (Math.abs(x) > 4.46 || z < -3.14 || z > 3.25) return false
    if (Math.abs(x - till.x) < .96 && Math.abs(z - till.z) < .65) return false
    if (x > (player ? 3.75 : 4.26) && z > .55) return false
    if (x < -3.60 && z < -2.25) return false
    if (this.state.pets?.some(id => difference(point, careTargets[id].point) < .47)) return false
    return !deskX.some((center, i) => (i === 0 || this.state.secondDesk)
      && Math.abs(x - center) < 1.20 && Math.abs(z - deskZ) < (player && z < deskZ ? .98 : .59))
  }

  // Search a 40 cm grid first, then cross from the nearest cell to the seat.
  private route(from: Point, to: Point): Point[] {
    const cols = 23, rows = 17, step = .4
    const point = (i: number) => ({ x: (i % cols - 11) * step, z: (Math.floor(i / cols) - 8) * step })
    const nearest = (p: Point) => {
      let result = 0, distance = Infinity
      for (let i = 0; i < cols * rows; i++) {
        const candidate = point(i)
        const d = difference(candidate, p)
        if (d < distance && this.walkable(candidate)) {
          result = i
          distance = d
        }
      }
      return result
    }
    const start = nearest(from), goal = nearest(to)
    if (start === goal) return [to]
    const parent = new Map<number, number>([[start, -1]])
    const queue = [start]
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const node = queue[cursor]
      if (node === goal) {
        const path: Point[] = []
        for (let i = node; i !== -1; i = parent.get(i)!) path.unshift(point(i))
        while (path.length > 1 && this.clearPath(from, path[1], false)) path.shift()
        path.push(to)
        return path
      }
      const neighbors = [
        ...(node % cols ? [node - 1] : []),
        ...(node % cols < cols - 1 ? [node + 1] : []),
        node - cols, node + cols
      ]
      for (const next of neighbors) {
        if (next < 0 || next >= cols * rows || parent.has(next)
          || !this.clearPath(point(node), point(next), false)) continue
        parent.set(next, node)
        queue.push(next)
      }
    }
    return [point(start)]
  }

  private clearPath(from: Point, to: Point, player = true) {
    const steps = Math.ceil(difference(from, to) / .13)
    for (let i = 1; i <= steps; i++) {
      if (!this.walkable({
        x: T.MathUtils.lerp(from.x, to.x, i / steps),
        z: T.MathUtils.lerp(from.z, to.z, i / steps)
      }, player)) return false
    }
    return true
  }

  private updateActors(dt: number) {
    for (const [id, actor] of this.actors) {
      const root = actor.model.root
      const next = actor.path[0]
      if (next) {
        const distance = difference(root.position, next)
        const travel = 2.25 * dt
        if (distance <= travel) {
          root.position.x = next.x
          root.position.z = next.z
          actor.path.shift()
        } else {
          const dx = next.x - root.position.x, dz = next.z - root.position.z
          root.position.x += dx * travel / distance
          root.position.z += dz * travel / distance
          this.rotate(root, Math.atan2(dx, dz), dt)
        }
      } else if (actor.exiting) {
        if (difference(root.position, entrance) > .05) {
          actor.path = this.route(root.position, entrance)
          continue
        }
        root.removeFromParent()
        this.actors.delete(id)
        continue
      } else if (difference(root.position, this.destination(actor.guest)) > .05) {
        actor.path = this.route(root.position, this.destination(actor.guest))
      } else this.rotate(root, this.facing(actor.guest), dt)
      if (actor.model.pose(dt, Boolean(next), !actor.exiting && !actor.path.length && ['bench', 'desk'].includes(actor.guest.place))) this.redraw = true
    }
  }

  sweep(id: string, done: () => void) {
    const anchor = this.anchor(id)
    if (!anchor || this.sweeping) return
    this.clearKeys()
    this.sweeping = { point: anchor.point, time: 0, done }
  }

  private movePlayer(dt: number) {
    const sweep = this.sweeping
    if (sweep) {
      sweep.time += dt
      const root = this.player.root
      const offset = .34 * Math.sin(sweep.time * Math.PI * 3)
      const dx = sweep.point.x - root.position.x, dz = sweep.point.z - root.position.z
      const yaw = Math.atan2(dx,dz)
      this.rotate(root,yaw,dt)
      this.player.pose(dt,false,false,offset/.34)
      const head = this.broom.position
      head.set(sweep.point.x + offset*Math.cos(yaw), .025, sweep.point.z - offset*Math.sin(yaw))
      const hand = new T.Vector3(.04,.84,.29).applyQuaternion(root.quaternion).add(root.position)
      const up = hand.sub(head).normalize()
      this.broom.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up)
      this.broom.rotateY(yaw)
      this.broom.visible = true
      this.settle = .35
      if (sweep.time >= 1.34) {
        this.sweeping = undefined
        this.broom.visible = false
        sweep.done()
      }
      return
    }
    const right = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'))
    const up = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'))
    const root = this.player.root
    if (!right && !up) {
      if (this.player.pose(dt, false, false)) this.redraw = true
      return
    }
    const forward = this.camera.getWorldDirection(new T.Vector3())
    forward.y = 0
    forward.normalize()
    const heading = new T.Vector3(-forward.z, 0, forward.x).multiplyScalar(right).addScaledVector(forward, up).normalize()
    const dx = heading.x * dt * 2.9, dz = heading.z * dt * 2.9
    const { x, z } = root.position
    const nextX = { x: x + dx, z }
    if (this.walkable(nextX, true)) root.position.x = nextX.x
    const nextZ = { x: root.position.x, z: z + dz }
    if (this.walkable(nextZ, true)) root.position.z = nextZ.z
    // Even a one-frame tap should face the step that cleared the furniture.
    const movedX = root.position.x - x, movedZ = root.position.z - z
    const walking = movedX !== 0 || movedZ !== 0
    if (walking) root.rotation.y = Math.atan2(movedX, movedZ)
    this.player.pose(dt, walking, false)
  }

  private rotate(root: T.Group, yaw: number, dt: number) {
    const offset = Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y))
    root.rotation.y += offset * (1 - Math.exp(-14 * dt))
  }

  private anchor(id: string): Anchor | null {
    if (Object.hasOwn(careTargets, id)) {
      if (isPet(id) && !this.state.pets?.includes(id)) return null
      if (isPot(id) && !visiblePot(id,this.state.secondDesk,this.state.decor)) return null
      const target = id as CareTarget
      const dirtIndex = dirtTargets.findIndex(dirt => dirt === target)
      return dirtIndex >= 0 && !this.state.dirt?.includes(dirtIndex) ? null : careTargets[target]
    }
    if (id === 'door') {
      const guest = [...this.actors.values()].find(actor => actor.guest.place === 'door' && !actor.exiting)
      const point = guest?.model.root.position ?? door
      return { point, height: 1.81, stand: point }
    }
    if (id === 'till' || id === 'computer') {
      const player = this.player.root.position
      const stand = [
        {x: till.x, z: -.81}, {x: till.x - 1, z: till.z},
        {x: till.x, z: -2.25}
      ].sort((a,b)=>difference(player,a)-difference(player,b))[0]
      return id==='computer'
        ? {point:{x:till.x-.21,z:till.z},height:1.31,stand,hitOffset:0}
        : {point:{x:till.x+.28,z:till.z+.24},height:1.08,stand}
    }
    const index = id === 'desk0' ? 0 : id === 'desk1' && this.state.secondDesk ? 1 : -1
    if (index < 0) return null
    return {
      point: { x: deskX[index], z: deskZ - .54 }, height: 1.91,
      stand: { x: deskX[index], z: deskZ + .68 }
    }
  }

  target(id: string) {
    const anchor = this.anchor(id)
    if (!anchor) return null
    const position = this.project(anchor)
    const player = this.player.root.position
    const desk = id === 'desk0' || id === 'desk1'
    const besideGuest = desk && difference(player, deskSeat(id === 'desk0' ? 0 : 1)) < 1.47
      && player.z < deskZ
    return {
      ...position,
      near: besideGuest || (difference(player, anchor.stand) <= (anchor.radius ?? (id === 'door' ? 1.52 : 1.35))
        && this.clearPath(player, anchor.stand))
    }
  }

  private project(anchor: Anchor) {
    const rect = this.canvas.getBoundingClientRect()
    const position = new T.Vector3(anchor.point.x, anchor.height, anchor.point.z).project(this.camera)
    return {
      x: rect.left + (position.x + 1) * rect.width / 2,
      y: rect.top + (1 - position.y) * rect.height / 2
    }
  }

  private hit(x: number, y: number) {
    const radius = Math.max(24, this.ih * .085)
    let closest = radius
    let result: string | undefined
    for (const id of ['door', 'desk0', 'desk1', 'computer','till', ...Object.keys(careTargets)]) {
      const anchor = this.anchor(id)
      if (!anchor) continue
      const care = anchor.hitOffset !== undefined
      if (!care && !this.state.guests.some(g => (g.place === 'desk' ? 'desk' + g.index : g.place) === id)) continue
      const position = this.project(anchor)
      const offset=id==='door' || id.startsWith('desk')? .94 : .54
      const center = position.y + radius * (anchor.hitOffset ?? offset)
      const distance = Math.hypot(x - position.x, y - center)
      if (distance < closest && (!care || distance < radius * .67)) {
        closest = distance
        result = id
      }
    }
    return result
  }

  private keyDown = (event: KeyboardEvent) => {
    if (this.paused || event.altKey || event.ctrlKey || event.metaKey || !movementKeys.has(event.code)) return
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
    event.preventDefault()
    this.keys.add(event.code)
  }
  private keyUp = (event: KeyboardEvent) => this.keys.delete(event.code)
  private clearKeys = () => this.keys.clear()
  private pointerMove = (event: PointerEvent) => { this.pointer = { x: event.clientX, y: event.clientY } }
  private pointerLeave = () => {
    this.pointer = undefined
    this.touchStart = undefined
  }
  private pointerDown = (event: PointerEvent) => {
    if (event.button === 0) this.touchStart = { x: event.clientX, z: event.clientY }
  }
  private pointerUp = (event: PointerEvent) => {
    const start = this.touchStart
    this.touchStart = undefined
    this.pointerMove(event)
    if (!start || this.paused || difference(start, { x: event.clientX, z: event.clientY }) > 12) return
    const target = this.hit(event.clientX, event.clientY)
    if (target) this.onAction(target)
  }

  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h || (w === this.iw && h === this.ih)) return
    this.iw = w
    this.ih = h
    const ratio = w / h
    this.redraw = true
    const span = Math.max(9.38, 11.95 / ratio)
    this.camera.left = -span * ratio / 2
    this.camera.right = span * ratio / 2
    this.camera.top = span / 2
    this.camera.bottom = -span / 2
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  update(dt: number, paused: boolean, progress: number, closed: boolean) {
    const minute = Math.floor(progress*480)
    if (this.clock!==minute) {
      this.clock=minute
      this.room.setClock(minute/480)
      this.redraw=true
    }
    const light = closed && !this.departing() ? 1 : minute/480
    if (light!==this.evening) {
      this.evening=light
      this.light(light)
      for (const lamp of this.room.lights) lamp(light)
      this.redraw=true
    }
    this.resize()
    this.paused = paused
    const step = Math.min(.18, Math.max(0, dt))
    const moving = this.keys.size || [...this.actors.values()].some(actor=>actor.path.length || actor.exiting)
    if (moving) this.settle = .35
    if (paused) this.clearKeys()
    else {
      this.elapsed += step
      const frame=Math.floor(this.elapsed*16)
      if(!this.reducedMotion.matches && frame!==this.petFrame) {
        this.petFrame=frame
        if(this.room.care.glance(this.elapsed)) this.redraw=true
      }
      this.movePlayer(step)
      this.updateActors(step)
      if (this.employee.root.visible && this.employee.pose(step, false, false, undefined, this.state.technicianDesk!==undefined)) this.redraw = true
    }
    this.marker.position.y = 1.94 + Math.sin(this.elapsed * 4) * .037
    const heartChanged = this.room.care.heart(this.camera, (this.elapsed - this.petTime) / .95)
    const hovered = !paused && this.pointer ? this.hit(this.pointer.x, this.pointer.y) : undefined
    const anchor = hovered ? this.anchor(hovered) : null
    this.highlight.visible = Boolean(anchor)
    if (anchor) this.highlight.position.set(anchor.stand.x, .026, anchor.stand.z)
    this.canvas.style.cursor = anchor ? 'pointer' : ''
    // The fixed camera can keep its last frame while the player reads a panel or waits.
    if (this.redraw || hovered !== this.hoverId || (!paused && (this.settle > 0 || heartChanged))) {
      this.renderer.render(this.scene, this.camera)
      this.redraw = false
      this.hoverId = hovered
      if (!paused) this.settle -= step
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.keyDown)
    window.removeEventListener('keyup', this.keyUp)
    window.removeEventListener('blur', this.clearKeys)
    this.canvas.removeEventListener('pointermove', this.pointerMove)
    this.canvas.removeEventListener('pointerleave', this.pointerLeave)
    this.canvas.removeEventListener('pointerdown', this.pointerDown)
    this.canvas.removeEventListener('pointerup', this.pointerUp)
    this.canvas.removeEventListener('pointercancel', this.pointerLeave)
    this.canvas.style.cursor = ''
    this.room.care.dispose()
    this.room.disposeFinishes()
    if(this.scene.background instanceof T.Texture)this.scene.background.dispose()
    this.scene.traverse(object => {
      if (object instanceof T.DirectionalLight) object.shadow.dispose()
      if (object instanceof T.Mesh) {
        const material = object.material
        if (material.map) {
          material.map.dispose()
          material.dispose()
        }
      }
    })
    this.marker.geometry.dispose()
    this.marker.material.dispose()
    this.highlight.geometry.dispose()
    this.highlight.material.dispose()
    this.player.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
