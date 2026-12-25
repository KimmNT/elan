import { lighting, contact } from './lighting.ts'
import * as T from 'three'
import { isPet, isPot, visiblePot, type Pet } from '../content/home.ts'
import { createFollowers } from './follow.ts'
import { walkingPet } from './pets.ts'
import { careTargets, dirtTargets, type CareTarget } from './care.ts'
import { box, cylinder, group } from './props.ts'
import { Person } from './people.ts'
import { buildRoom, benchX, benchZ, deskX, deskZ, door, till, width, wingWidth, wingBenchX } from './room.ts'
import type { SalonWorld, WorldState } from './index.ts'
import { createTap, keepPath, type PathOrigin, type Tap } from './tap.ts'
import { shiftLight } from '../game/clock.ts'

type Point = { x: number; z: number }
type Anchor = { point: Point; height: number; stand: Point; radius?: number; hitOffset?: number }
type Guest = WorldState['guests'][number]
type Employee = {
  model: Person
  serving: boolean
  destination: Point
  yaw: number
  path: Point[]
  speed: number
  // After closing, staff walk out (leaving) and stay hidden (away) until the salon opens again.
  leaving?: boolean
  away?: boolean
}
type Actor = { model: Person; guest: Guest; path: Point[]; speed: number; exiting?: boolean }
const entrance = { x: -4.45, z: 1.28 }
const checkout = (index: number) => index<12
  ? { x: 3.06 - index % 2 * .75, z: -.60 + Math.floor(index / 2) * .63 }
  : { x: 1.45 - (index-12)*.76, z: 2.55 }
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
  private employees = new Map<string, Employee>()
  private outfitKey = ''
  private stationCount = 1
  private playerPath: Point[] = []
  // Metres the owner walked since the page last asked (takeWalked); the page charges them to Stamina.
  private walked = 0
  private destinationRing: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  private cleanerBroom: T.Group
  private wateringCan: T.Group
  private cleanerChore: CareTarget | null = null
  private cleanerPath: Point[] = []
  private cleanerSpeed = 3.2
  private marker: T.Mesh<T.ConeGeometry, T.MeshBasicMaterial>
  private ownerRing: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  private highlight: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  private actors = new Map<number, Actor>()
  private keys = new Set<string>()
  private state: WorldState = {
    guests: [], stationCount: 1, technicians: [], greeter: false, cashier: false,
    cleaner: false, rightClick: false, decor: false
  }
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
  private pathOrigin: PathOrigin = 'mouse'

  // A finger on a tablet walks by tapping the floor (labels act or approach in main.ts). The tap is shared with the
  // labels, so a finger on one cancels a press held on the other.
  constructor(private canvas: HTMLCanvasElement, private onAction: (id: string) => void,
    private canTap: () => boolean = () => true, private tap: Tap = createTap()) {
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
    this.cleanerBroom=this.broom.clone(true)
    this.scene.add(this.cleanerBroom)
    this.wateringCan=group(this.scene,0,0,0)
    cylinder(this.wateringCan,0,.07,0,.095,.095,.14,0x77968b)
    cylinder(this.wateringCan,.12,.13,.01,.022,.037,.20,0x77968b).rotation.z=-1.0
    cylinder(this.wateringCan,.20,.18,0,.038,.038,.028,0xcaac79).rotation.z=-1.0
    const handle=new T.Mesh(new T.TorusGeometry(.079,.014,8,20,Math.PI*1.5),new T.MeshStandardMaterial({color:0x77968b}))
    handle.rotation.y=Math.PI/2
    handle.position.set(-.09,.11,0)
    this.wateringCan.add(handle)
    this.wateringCan.visible=false
    this.player = new Person(this.scene, 2, 'player')
    this.playerShadow = contact(this.player.root,0,0,.82,.59,.7)
    this.player.root.position.set(-3.06, 0, 1.42)
    this.player.root.rotation.y = -1
    // Where the owner is, in a room full of staff and guests: a honey arrow that stays in view and a honey ring on the floor
    // (the same two marks as in town, src/town/walkers.ts). The owner's own clothes stay as the player chose them.
    this.marker = new T.Mesh(new T.ConeGeometry(.16, .26, 4), new T.MeshBasicMaterial({
      color: 0xffcb49, depthTest: false, transparent: true, depthWrite: false
    }))
    this.marker.rotation.z = Math.PI
    this.marker.renderOrder = 10
    this.player.root.add(this.marker)
    this.ownerRing = new T.Mesh(new T.RingGeometry(.32, .37, 48), new T.MeshBasicMaterial({
      color: 0xf2bc58, transparent: true, opacity: .9, depthWrite: false, side: T.DoubleSide
    }))
    this.ownerRing.rotation.x = -Math.PI / 2
    this.ownerRing.position.y = .03
    this.player.root.add(this.ownerRing)
    this.highlight = new T.Mesh(new T.RingGeometry(.30, .35, 40),
      new T.MeshBasicMaterial({ color: 0xffe9b3, transparent: true, opacity: .78, side: T.DoubleSide }))
    this.highlight.rotation.x = -Math.PI / 2
    this.scene.add(this.highlight)
    this.destinationRing = new T.Mesh(new T.RingGeometry(.19,.24,36),
      new T.MeshBasicMaterial({color:0x6f9475,side:T.DoubleSide,depthWrite:false}))
    this.destinationRing.rotation.x = -Math.PI/2
    this.destinationRing.visible = false
    this.scene.add(this.destinationRing)
    this.sync(this.state)
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', this.keyUp)
    window.addEventListener('blur', this.clearInput)
    window.addEventListener('contextmenu', this.contextMenu)
    window.addEventListener('pointerdown', this.rightPress)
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
    this.room.setPlants(state.plants, state.dry ?? [])
    const latest = state.cuddled?.find(id => !this.state.cuddled?.includes(id))
    this.room.care.setPets(state.pets ?? [], state.cuddled ?? [], latest)
    this.syncPets(state.pets ?? [])
    if (latest && !first) {
      this.petTime = this.elapsed
      this.settlePet(latest)
    }
    if (!state.cuddled?.length) this.petTime = -Infinity
    this.room.care.setDirt(state.dirt ?? [])
    // A right-click walk ends when the movement setting changes; a tap walk carries on through every update.
    if (this.playerPath.length && !keepPath(this.pathOrigin, !!this.state.rightClick, !!state.rightClick)) this.cancelPath()
    this.state = state
    const count = state.stationCount
    const changedLayout=count!==this.stationCount
    if (changedLayout) {
      this.stationCount = count
      this.cancelPath()
      this.iw = 0
    }
    this.room.setStations(count)
    const lookKey = state.look ? JSON.stringify(state.look) : ''
    if (lookKey !== this.playerLook) {
      this.playerLook = lookKey
      const current = this.player.root
      const replacement = new Person(this.scene, 2, 'player', state.look ?? undefined)
      replacement.root.position.copy(current.position)
      // Copy only the yaw. A copied quaternion past 90° reads back as x = z = 180°, and since steps
      // set rotation.y alone, that leftover flip made the owner walk backwards after a look change.
      replacement.root.rotation.set(0, current.rotation.y, 0)
      // The marker and contact shadow belong to the world, independent of the outfit.
      replacement.root.add(this.marker, this.ownerRing, this.playerShadow)
      this.player.dispose()
      this.player = replacement
    }
    // A new look rebuilds the owner smiling, so the mood is set after the swap.
    if (this.player.mood(!!state.unhappy)) this.redraw = true
    this.room.setDecor(state.decor, state.display)
    this.room.setFinishes(state.wall, state.wallHex, state.floor)
    this.syncEmployees(state)
    const player = this.player.root.position
    if (!this.walkable(player, true, true)) {
      // A newly adopted pet or a second desk can occupy the player's last position.
      const bed = state.pets?.find(id => difference(player,careTargets[id].point) < .47)
      if (bed) player.z = careTargets[bed].stand.z
      else {
        player.x = Math.max(-4.46,Math.min(this.stationCount>=3 ? width/2+wingWidth-.34 : 4.46, player.x))
        player.z = deskZ + .70
      }
      if (!this.walkable(player,true,true)) player.set(-3.06,0,1.42)
      this.cancelPath()
    }
    for (const setLamp of this.room.lamps) setLamp(Boolean(state.lamp))

    const incoming = new Set(state.guests.map(guest => guest.id))
    for (const [id, actor] of this.actors) {
      if (!incoming.has(id) && !actor.exiting) {
        actor.exiting = true
        actor.path = this.route(actor.model.root.position, entrance)
        actor.speed=2.7
      }
    }
    for (const guest of state.guests) {
      const destination = this.destination(guest)
      const previous = this.actors.get(guest.id)
      if (previous) {
        if (changedLayout || previous.exiting || guest.place !== previous.guest.place || guest.index !== previous.guest.index) {
          previous.path = this.route(previous.model.root.position, destination)
          previous.speed=this.actorSpeed(previous.model.root.position,previous.path,guest)
        } else if (previous.path.length) {
          previous.speed=Math.max(previous.speed,this.actorSpeed(previous.model.root.position,previous.path,guest))
        }
        previous.guest = { ...guest }
        previous.exiting = false
        continue
      }
      // Looks repeat every nine profiles; men (src/content/salon.ts `man`) wear the men's version of theirs.
      const model = new Person(this.scene, ((guest.person % 9)+9)%9, 'guest', undefined, undefined, guest.man)
      contact(model.root,0,0,.82,.59,.7)
      const origin = first ? destination : entrance
      model.root.position.set(origin.x, 0, origin.z)
      model.root.rotation.y = this.facing(guest)
      const path=first ? [] : this.route(origin,destination)
      this.actors.set(guest.id, {
        model, guest: { ...guest }, path, speed:this.actorSpeed(origin,path,guest)
      })
    }
  }

  private syncEmployees(state: WorldState) {
    const technicians=state.technicians
    const active=new Set<string>()
    // A new pair recolours the staff already standing in place: only their materials change, never position, path or pose.
    const outfit=state.staffOutfit ?? undefined
    const outfitKey=outfit ? outfit.clothes+':'+outfit.apron : ''
    if (outfitKey!==this.outfitKey) {
      this.outfitKey=outfitKey
      for (const employee of this.employees.values()) employee.model.dress(outfit)
    }
    const show = (key:string, person:number, color:number, x:number, z:number, yaw:number, serving=false, man=false) => {
      active.add(key)
      let employee=this.employees.get(key)
      if (!employee) {
        const model=new Person(this.scene, person, 'staff', undefined, color, man)
        model.dress(outfit)
        contact(model.root,0,0,.82,.59,.7)
        model.root.position.set(x,0,z)
        model.root.rotation.y=yaw
        employee={model,serving,destination:{x,z},yaw,path:[],speed:0}
        // Coming back in after hours (or hiring then): the staff went home at closing, so they are not drawn at their
        // posts to walk out a second time. They step in through the door when the salon opens.
        if (state.closed) {
          employee.away=true
          model.root.visible=false
        }
        this.employees.set(key,employee)
      } else if (employee.leaving || employee.away) {
        // Keep walking out; the new post is used when the salon opens again.
        employee.destination={x,z}
        employee.yaw=yaw
      } else if (employee.destination.x!==x || employee.destination.z!==z) {
        const from=employee.model.root.position
        employee.destination={x,z}
        employee.path=this.route(from,employee.destination)
        employee.speed=Math.max(2.7,this.pathLength(from,employee.path)/2.5)
        employee.yaw=yaw
      }
      employee.serving=serving
    }
    technicians.forEach(({desk,senior},index)=>{
      const working=desk!==undefined && desk>=0 && desk<this.stationCount
      const x=working ? deskX[desk!] : this.stationCount>=3 ? [1,6.54,9.26,-1.85][index] : -1.85+index*1.05
      const z=working ? deskZ+.72 : this.stationCount>=3 ? 1.05 : 1.9
      // Every second technician hired is a man.
      show('tech'+index+'-'+senior, (index+5)%9, senior?0x896d9a:0xba8b86,x,z,working?Math.PI:0,working,index%2===1)
    })
    if (state.greeter) show('greeter',1,0xc4a36e,-3.35,2.3,-.9)
    if (state.cashier) show('cashier',3,0x718da0,3.38,-2.43,0,false,true)
    if (state.cleaner) {
      show('cleaner',6,0x7b9d91,-1.9,2.82,0)
      const cleaner=this.employees.get('cleaner')!
      const root=cleaner.model.root
      const chore=state.dry?.[0] ?? (state.dirt?.length ? dirtTargets[state.dirt[0]] : null)
      if (chore!==this.cleanerChore && !cleaner.leaving && !cleaner.away) {
        this.cleanerChore=chore ?? null
        this.cleanerBroom.visible=this.wateringCan.visible=false
        const target=chore ? careTargets[chore].stand : {x:-1.9,z:2.82}
        this.cleanerPath=this.route(root.position,target)
        this.cleanerSpeed=Math.max(3.2,this.pathLength(root.position,this.cleanerPath)/1.9)
      }
    } else {
      this.cleanerChore=null
      this.cleanerPath=[]
      this.cleanerBroom.visible=this.wateringCan.visible=false
    }
    for (const [key,employee] of this.employees) {
      if (active.has(key)) continue
      employee.model.dispose()
      this.employees.delete(key)
    }
  }

  takeWalked() {
    const metres = this.walked
    this.walked = 0
    return metres
  }

  departing() {
    return [...this.actors.values()].some(actor => actor.exiting)
  }

  /** Stop the owner where they stand (the bag opened): held keys, a held tap and a queued walk are dropped. Guests carry on. */
  release() {
    this.clearInput()
  }

  arrived(id: number) {
    const actor=this.actors.get(id)
    return Boolean(actor && !actor.exiting && actor.path.length===0 &&
      difference(actor.model.root.position,this.destination(actor.guest))<=.05)
  }

  private destination(guest: Guest): Point {
    switch (guest.place) {
      case 'door': return guest.index<3
        ? { x: door.x, z: door.z + guest.index * .59 }
        : { x: -3.38+(guest.index-3)%6*.65, z: 1.32+Math.floor((guest.index-3)/6)*.68 }
      case 'bench': {
        if (guest.index<3) return { x: benchX, z: benchZ-.83+guest.index*.78 }
        if (this.stationCount>=3) {
          if (guest.index<6) return {x:wingBenchX-.14,z:benchZ-.83+(guest.index-3)*.78}
          return { x:5.55+(guest.index-6)%7*.68,z:2.65-Math.floor((guest.index-6)/7)*.66 }
        }
        return { x:2.8-(guest.index-3)%8*.68,z:1.45+Math.floor((guest.index-3)/8)*.65 }
      }
      case 'desk': return deskSeat(guest.index)
      case 'till': return checkout(guest.index)
    }
  }

  private facing(guest: Guest) {
    if (guest.place === 'door') return Math.PI / 2
    if (guest.place === 'bench' && this.seated(guest)) return -Math.PI / 2
    return 0
  }

  private seated(guest: Guest) {
    return guest.place==='desk' || (guest.place==='bench' && guest.index<(this.stationCount>=3?6:3))
  }

  private walkable(point: Point, player = false, ignoreEmployees = false, beds = true) {
    const { x, z } = point
    const maxX=this.stationCount>=3 ? width/2+wingWidth-.34 : 4.46
    if (x < -4.46 || x > maxX || z < -3.14 || z > 3.25) return false
    if (Math.abs(x - till.x) < .96 && Math.abs(z - till.z) < .65) return false
    if (x > (player ? 3.75 : 4.26) && x < 4.84 && z > .55) return false
    if (this.stationCount>=3 && x>(player?wingBenchX-.45:wingBenchX-.12) && z>.55) return false
    if (x < -3.60 && z < -2.25) return false
    // A pet walking to or from its bed (beds = false) may cross the beds; nobody else does.
    if (beds && this.state.pets?.some(id => difference(point, careTargets[id].point) < .47)) return false
    if (player && !ignoreEmployees && [...this.employees.values()].some(employee =>
      !employee.away && difference(point,employee.model.root.position)<.40)) return false
    return !deskX.some((center, i) => i < this.stationCount
      && Math.abs(x - center) < 1.20 && Math.abs(z - deskZ) < (player && z < deskZ ? .98 : .59))
  }

  // Search a 40 cm grid first, then cross from the nearest cell to the seat.
  private route(from: Point, to: Point, player = false): Point[] {
    if (this.clearPath(from,to,player)) return [to]
    const cols = this.stationCount>=3 ? 39 : 23, rows = 17, step = .4
    const point = (i: number) => ({ x: (i % cols - 11) * step, z: (Math.floor(i / cols) - 8) * step })
    const nearest = (p: Point) => {
      let result = -1, distance = Infinity
      for (let i = 0; i < cols * rows; i++) {
        const candidate = point(i)
        const d = difference(candidate, p)
        if (d < distance && this.walkable(candidate, player) && (!player || this.clearPath(p,candidate,true))) {
          result = i
          distance = d
        }
      }
      return result
    }
    const start = nearest(from), goal = nearest(to)
    if (start < 0 || goal < 0) return []
    if (start === goal) return [point(start),to]
    const parent = new Map<number, number>([[start, -1]])
    const queue = [start]
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const node = queue[cursor]
      if (node === goal) {
        const path: Point[] = []
        for (let i = node; i !== -1; i = parent.get(i)!) path.unshift(point(i))
        while (path.length > 1 && this.clearPath(from,path[1],player)) path.shift()
        for (let i=0;i<path.length-2;i++) {
          for (let j=path.length-1;j>i+1;j--) {
            if (!this.clearPath(path[i],path[j],player)) continue
            path.splice(i+1,j-i-1)
            break
          }
        }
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
          || !this.clearPath(point(node), point(next), player)) continue
        parent.set(next, node)
        queue.push(next)
      }
    }
    return player ? [] : [point(start)]
  }

  private clearPath(from: Point, to: Point, player = true, ignoreEmployees = false) {
    const steps = Math.ceil(difference(from, to) / .13)
    let previous=from
    for (let i = 1; i <= steps; i++) {
      const next={
        x: T.MathUtils.lerp(from.x, to.x, i / steps),
        z: T.MathUtils.lerp(from.z, to.z, i / steps)
      }
      if (player && !ignoreEmployees ? !this.canPlayerStep(previous,next) :
        !this.walkable(next,player,ignoreEmployees)) return false
      previous=next
    }
    return true
  }

  /**
   * The owner's pets: while the owner walks they get up from their beds and trot after them in a line (follow.ts);
   * once the owner has stood still for a few seconds they walk back and lie down, out of the guests' way. A pet the
   * owner pets settles in its bed at once, so the heart shows over it.
   */
  private petLine: Pet[] = []
  private petWalkers = new Map<Pet, { model: ReturnType<typeof walkingPet>; inBed: boolean; home: Point[] }>()
  private pack = createFollowers(0)
  private following = false
  private ownerStill = 0
  private lastOwner: Point = { x: 0, z: 0 }
  private petGround = {
    clear: (a: Point, b: Point) => {
      const steps = Math.max(1, Math.ceil(difference(a, b) / .1))
      for (let i = 1; i <= steps; i++) {
        const p = { x: T.MathUtils.lerp(a.x, b.x, i / steps), z: T.MathUtils.lerp(a.z, b.z, i / steps) }
        if (!this.walkable(p, false, true, false)) return false
      }
      return true
    },
    route: (a: Point, b: Point) => this.route(a, b),
  }

  private syncPets(pets: Pet[]) {
    if (pets.join() === this.petLine.join()) return
    for (const walker of this.petWalkers.values()) walker.model.dispose()
    this.petWalkers.clear()
    this.petLine = [...pets]
    for (const id of pets) {
      const model = walkingPet(this.scene, id)
      contact(model.root, 0, 0, .5, .62, .5)
      model.root.visible = false
      this.room.care.setLying(id, true)
      this.petWalkers.set(id, { model, inBed: true, home: [] })
    }
    this.pack = createFollowers(pets.length)
    this.following = false
    // Count only real steps from here: loading the page (or adopting a pet) is not the owner setting off.
    const owner = this.player.root.position
    this.lastOwner = { x: owner.x, z: owner.z }
  }

  /** A pet the owner just petted lies down in its bed (it gets up again on the next walk after a rest). */
  private settlePet(id: Pet) {
    const walker = this.petWalkers.get(id)
    if (!walker) return
    walker.inBed = true
    walker.home = []
    walker.model.root.visible = false
    this.room.care.setLying(id, true)
  }

  private movePets(dt: number) {
    if (!this.petLine.length) return
    const owner = this.player.root.position
    const moved = difference(owner, this.lastOwner) > .002
    this.lastOwner = { x: owner.x, z: owner.z }
    this.ownerStill = moved ? 0 : this.ownerStill + dt
    if (moved && !this.following) {
      // The owner sets off: every pet gets up from where it is (its bed, or half way home) and falls in behind.
      this.following = true
      const points = this.petLine.map((id, i) => {
        const walker = this.petWalkers.get(id)!
        const resting = walker.inBed
        walker.inBed = false
        walker.home = []
        walker.model.root.visible = true
        this.room.care.setLying(id, false)
        return resting ? { ...careTargets[id].point } : { ...this.pack.pets[i].point }
      })
      this.pack.place(points, owner)
    }
    if (this.following && this.ownerStill > 4) {
      // A rest: each pet walks back to its bed and lies down.
      this.following = false
      this.petLine.forEach((id, i) => {
        const walker = this.petWalkers.get(id)!
        if (!walker.inBed) walker.home = this.route(this.pack.pets[i].point, careTargets[id].point)
      })
    }
    if (this.following) this.pack.update(owner, 0, dt, this.petGround)
    this.petLine.forEach((id, i) => {
      const walker = this.petWalkers.get(id)!
      if (walker.inBed) return
      const pet = this.pack.pets[i]
      let walking = this.following && pet.moving
      if (!this.following) {
        // On the way home: along the planned path at a trot, then onto the cushion.
        let budget = dt * 2.6
        while (budget > 0 && walker.home.length) {
          const next = walker.home[0], gap = difference(pet.point, next)
          if (gap <= budget) { pet.point = { ...next }; walker.home.shift(); budget -= gap } else {
            pet.point = { x: T.MathUtils.lerp(pet.point.x, next.x, budget / gap), z: T.MathUtils.lerp(pet.point.z, next.z, budget / gap) }
            budget = 0
          }
          const angle = Math.atan2(next.x - pet.point.x, next.z - pet.point.z)
          if (gap > .01) pet.yaw += Math.atan2(Math.sin(angle - pet.yaw), Math.cos(angle - pet.yaw)) * Math.min(1, dt * 14)
          walking = true
        }
        if (!walker.home.length) {
          this.settlePet(id)
          this.redraw = true
          return
        }
      }
      walker.model.root.position.set(pet.point.x, 0, pet.point.z)
      walker.model.root.rotation.y = pet.yaw
      walker.model.pose(dt, walking)
      this.redraw = true
    })
  }

  private pathLength(from: Point, path: Point[]) {
    let length=0
    for (const next of path) {
      length+=difference(from,next)
      from=next
    }
    return length
  }

  private actorSpeed(from: Point, path: Point[], guest: Guest) {
    // Automated service timers run on salon time while the actor walks.
    const assigned=guest.place==='desk' && this.state.technicians.some(tech=>tech.desk===guest.index)
    const limit=assigned?2.6:guest.place==='till' && this.state.cashier?3.5:Infinity
    return Math.max(2.25,this.pathLength(from,path)/limit)
  }

  private walkActor(root:T.Group,path:Point[],travel:number,dt:number) {
    // Carry unused travel across grid corners so short routes meet their time budget.
    while (travel>0 && path.length) {
      const next=path[0]
      const distance=difference(root.position,next)
      if (distance>0) this.rotate(root,Math.atan2(next.x-root.position.x,next.z-root.position.z),dt)
      if(distance<=travel) {
        root.position.x=next.x
        root.position.z=next.z
        path.shift()
        travel-=distance
      } else {
        root.position.x+=(next.x-root.position.x)*travel/distance
        root.position.z+=(next.z-root.position.z)*travel/distance
        break
      }
    }
  }

  /**
   * Staff go home once the salon closes and come back through the door when it opens.
   * Returns true while the employee is leaving or away, so the usual post behaviour is skipped.
   */
  private commute(key:string,employee:Employee,closed:boolean,dt:number) {
    const root=employee.model.root
    if (closed) {
      if (employee.away) return true
      if (!employee.leaving) {
        employee.leaving=true
        employee.path=this.route(root.position,entrance)
        employee.speed=2.7
        if (key==='cleaner') {
          this.cleanerChore=null
          this.cleanerPath=[]
          this.cleanerBroom.visible=this.wateringCan.visible=false
        }
      }
      if (employee.path.length) {
        this.walkActor(root,employee.path,employee.speed*dt,dt)
        employee.model.pose(dt,true,false)
      } else {
        root.visible=false
        employee.away=true
        employee.leaving=false
      }
      this.redraw=true
      return true
    }
    if (!employee.away && !employee.leaving) return false
    // A new day: step in at the entrance and walk to the post.
    employee.away=employee.leaving=false
    root.visible=true
    root.position.set(entrance.x,0,entrance.z)
    const post=key==='cleaner' ? {x:-1.9,z:2.82} : employee.destination
    const path=this.route(entrance,post)
    if (key==='cleaner') {
      // Chores found while away are picked up again by the next sync.
      this.cleanerChore=null
      this.cleanerPath=path
      this.cleanerSpeed=2.7
    } else {
      employee.path=path
      employee.speed=2.7
    }
    this.redraw=true
    return false
  }

  private updateCleaner(dt:number,employee:Employee,closed=false) {
    const root=employee.model.root
    if (closed && this.cleanerChore) {
      this.cleanerChore=null
      this.cleanerPath=this.route(root.position,{x:-1.9,z:2.82})
      this.cleanerSpeed=3.2
    }
    const chore=this.cleanerChore
    const moving=this.cleanerPath.length>0
    this.cleanerBroom.visible=false
    this.wateringCan.visible=false
    if (moving) {
      this.walkActor(root,this.cleanerPath,this.cleanerSpeed*dt,dt)
      employee.model.pose(dt,true,false)
      this.redraw=true
    } else if (chore) {
      const point=careTargets[chore].point
      const yaw=Math.atan2(point.x-root.position.x,point.z-root.position.z)
      this.rotate(root,yaw,dt)
      const swing=Math.sin(this.elapsed*Math.PI*3)
      employee.model.pose(dt,false,false,swing)
      if (isPot(chore)) {
        this.wateringCan.position.copy(new T.Vector3(.23,.74,.24).applyQuaternion(root.quaternion).add(root.position))
        this.wateringCan.quaternion.copy(root.quaternion)
        this.wateringCan.rotateZ(-.45-.12*swing)
        this.wateringCan.visible=true
      } else {
        this.positionBroom(this.cleanerBroom,root,point,yaw,swing*.34)
        this.cleanerBroom.visible=true
      }
      this.redraw=true
    } else if (employee.model.pose(dt,false,false)) this.redraw=true
  }

  private positionBroom(broom:T.Group,root:T.Group,point:Point,yaw:number,offset:number) {
    const head=broom.position
    head.set(point.x+offset*Math.cos(yaw),.025,point.z-offset*Math.sin(yaw))
    const hand=new T.Vector3(.04,.84,.29).applyQuaternion(root.quaternion).add(root.position)
    broom.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),hand.sub(head).normalize())
    broom.rotateY(yaw)
  }

  private updateActors(dt: number) {
    for (const [id, actor] of this.actors) {
      const root = actor.model.root
      const next = actor.path[0]
      if (next) {
        this.walkActor(root,actor.path,actor.speed*dt,dt)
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
        actor.speed=this.actorSpeed(root.position,actor.path,actor.guest)
      } else this.rotate(root, this.facing(actor.guest), dt)
      if (actor.model.pose(dt, Boolean(next), !actor.exiting && !actor.path.length && this.seated(actor.guest))) this.redraw = true
    }
  }

  sweep(id: string, done: () => void) {
    const anchor = this.anchor(id)
    if (!anchor || this.sweeping) return
    this.clearInput()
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
      this.positionBroom(this.broom,root,sweep.point,yaw,offset)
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
    if (!right && !up && this.playerPath.length) {
      const next=this.playerPath[0]
      const length=difference(root.position,next)
      const travel=Math.min(length,dt*2.9*(this.state.walk??1))
      if (length===0) this.playerPath.shift()
      else {
        const dx=(next.x-root.position.x)*travel/length
        const dz=(next.z-root.position.z)*travel/length
        const step={x:root.position.x+dx,z:root.position.z+dz}
        if (!this.clearPath(root.position,step,true)) this.cancelPath()
        else {
          root.position.x=step.x
          root.position.z=step.z
          this.walked+=travel
          root.rotation.y=Math.atan2(dx,dz)
          if (travel===length) this.playerPath.shift()
          this.player.pose(dt,true,false)
          this.redraw=true
        }
      }
      if (this.playerPath.length===0) this.cancelPath()
      return
    }
    if (!right && !up) {
      if (this.player.pose(dt, false, false)) this.redraw = true
      return
    }
    const forward = this.camera.getWorldDirection(new T.Vector3())
    forward.y = 0
    forward.normalize()
    const heading = new T.Vector3(-forward.z, 0, forward.x).multiplyScalar(right).addScaledVector(forward, up).normalize()
    // Hungry or thirsty, the owner walks slower (walkFactor: 0.8 per low need).
    const pace = dt * 2.9 * (this.state.walk ?? 1)
    const dx = heading.x * pace, dz = heading.z * pace
    const { x, z } = root.position
    const nextX = { x: x + dx, z }
    if (this.canPlayerStep(root.position,nextX)) root.position.x = nextX.x
    const nextZ = { x: root.position.x, z: z + dz }
    if (this.canPlayerStep(root.position,nextZ)) root.position.z = nextZ.z
    // Even a one-frame tap should face the step that cleared the furniture.
    const movedX = root.position.x - x, movedZ = root.position.z - z
    const walking = movedX !== 0 || movedZ !== 0
    // Only what really moved costs Stamina: a step into the furniture moves nothing.
    this.walked += Math.hypot(movedX, movedZ)
    if (walking) root.rotation.y = Math.atan2(movedX, movedZ)
    this.player.pose(dt, walking, false)
  }

  private canPlayerStep(from: Point, to: Point) {
    if (!this.walkable(to,true,true)) return false
    // A worker can be assigned to a nearby desk while the owner is standing there.
    // Let the owner move away from such an overlap.
    return [...this.employees.values()].every(employee=>{
      if (employee.away) return true
      const point=employee.model.root.position
      const distance=difference(to,point)
      return distance>=.40 || distance>difference(from,point)
    })
  }

  private rotate(root: T.Group, yaw: number, dt: number) {
    const offset = Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y))
    root.rotation.y += offset * (1 - Math.exp(-14 * dt))
  }

  private anchor(id: string): Anchor | null {
    if (Object.hasOwn(careTargets, id)) {
      if (isPet(id) && !this.state.pets?.includes(id)) return null
      if (isPot(id) && !visiblePot(id,this.stationCount,this.state.decor)) return null
      const target = id as CareTarget
      const dirtIndex = dirtTargets.findIndex(dirt => dirt === target)
      return dirtIndex >= 0 && !this.state.dirt?.includes(dirtIndex) ? null : careTargets[target]
    }
    // The way out to the street sits above the door frame, clear of a guest waiting on the mat.
    if (id === 'outside') return { point: door, height: 2.25, stand: { x: door.x + .45, z: door.z }, hitOffset: 0 }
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
    const index = /^desk[0-3]$/.test(id) ? Number(id.slice(4)) : -1
    if (index < 0 || index >= this.stationCount) return null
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
    const desk = /^desk[0-3]$/.test(id)
    const besideGuest = desk && difference(player, deskSeat(Number(id.slice(4)))) < 1.47
      && player.z < deskZ
    return {
      ...position,
      near: besideGuest || (difference(player, anchor.stand) <= (anchor.radius ?? (id === 'door' ? 1.52 : 1.35))
        && this.clearPath(player, anchor.stand,true,true))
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
    for (const id of ['door', 'desk0', 'desk1', 'desk2', 'desk3', 'computer','till', ...Object.keys(careTargets), 'outside']) {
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
    this.cancelPath()
    this.keys.add(event.code)
  }
  private keyUp = (event: KeyboardEvent) => this.keys.delete(event.code)
  private clearKeys = () => this.keys.clear()
  private cancelPath() {
    this.playerPath=[]
    if (this.destinationRing.visible) {
      this.destinationRing.visible=false
      this.redraw=true
    }
  }
  private clearInput = () => {
    this.clearKeys()
    this.cancelPath()
    this.tap.cancel()
  }
  // The browser menu stays suppressed over the floor and labels; the walk itself starts on press.
  private contextMenu = (event:MouseEvent) => {
    if (this.state.rightClick && this.moveTarget(event)) event.preventDefault()
  }
  private moveTarget(event:MouseEvent) {
    const target=event.target
    const pin=target instanceof Element ? target.closest('#targets .pin') : null
    return target===this.canvas || pin ? { pin } : null
  }
  // Windows fires contextmenu only when the right button is released, which made walks feel late.
  private rightPress = (event:PointerEvent) => {
    if (event.button !== 2 || !this.state.rightClick || this.paused || this.sweeping) return
    const hit=this.moveTarget(event)
    if (!hit) return
    event.preventDefault()
    this.walkToward(event.clientX,event.clientY,hit.pin?.id ?? null,'mouse')
  }
  /** Walk to a thing's stand spot (a tapped label out of reach). False when there is no way there. */
  approach(id: string) {
    if (this.paused || this.sweeping || !this.anchor(id)) return false
    return this.walkToward(0,0,id,'tap')
  }
  /**
   * Walk to the stand spot of `id`, or else to the floor under a viewport point. The right-click walk and finger taps
   * share it, with the same ring and the same way round blocked ground.
   */
  private walkToward(clientX: number, clientY: number, id: string | null, origin: PathOrigin) {
    const anchor=id ? this.anchor(id) : null
    let floor: T.Vector3 | null=null
    if (!anchor) {
      const rect=this.canvas.getBoundingClientRect()
      const cursor=new T.Vector2((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2)
      const ray=new T.Raycaster()
      ray.setFromCamera(cursor,this.camera)
      floor=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
    }
    let point: Point | null=anchor?.stand ?? floor
    if (anchor && !this.walkable(anchor.stand,true)) {
      const {x,z}=anchor.stand
      const alternate=[{x:x+.50,z},{x:x-.50,z},{x,z:z+.50},{x,z:z-.50}]
        .filter(candidate=>this.walkable(candidate,true))
        .sort((a,b)=>difference(a,this.player.root.position)-difference(b,this.player.root.position))[0]
      point=alternate ?? null
    }
    this.clearInput()
    if (!point || !this.walkable(point,true)) return false
    this.playerPath=this.route(this.player.root.position,{x:point.x,z:point.z},true)
    if (!this.playerPath.length) return false
    this.pathOrigin=origin
    this.destinationRing.position.set(point.x,.029,point.z)
    this.destinationRing.visible=true
    this.redraw=true
    return true
  }
  private pointerMove = (event: PointerEvent) => {
    this.tap.move(event)
    if (event.pointerType === 'mouse') this.pointer = { x: event.clientX, y: event.clientY }
  }
  private pointerLeave = () => {
    this.pointer = undefined
    this.touchStart = undefined
    this.tap.cancel()
  }
  private pointerDown = (event: PointerEvent) => {
    // Fingers and pens tap to walk; the mouse keeps its left-click actions.
    if (event.pointerType !== 'mouse') {
      if (this.canTap()) this.tap.down(event)
      else this.tap.cancel()
      return
    }
    if (event.button === 0) this.touchStart = { x: event.clientX, z: event.clientY }
  }
  private pointerUp = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      // A tap on open floor walks there. Things are used through their labels, which lie above the canvas.
      if (this.tap.up(event) && this.canTap() && !this.paused && !this.sweeping)
        this.walkToward(event.clientX, event.clientY, null, 'tap')
      return
    }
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
    const expanded = this.stationCount>=3
    const center=expanded ? wingWidth/2 : 0
    this.camera.position.set(3.2+center,11.4,12.6)
    this.camera.lookAt(center,.87,-.18)
    this.camera.updateMatrixWorld()
    const span = Math.max(expanded?10.6:9.38, (expanded?18.1:11.95) / ratio)
    this.camera.left = -span * ratio / 2
    this.camera.right = span * ratio / 2
    this.camera.top = span / 2
    this.camera.bottom = -span / 2
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  update(dt: number, paused: boolean, minutes: number, closed: boolean) {
    const minute = Math.floor(minutes)
    if (this.clock!==minute) {
      this.clock=minute
      this.room.setClock(minute)
      this.redraw=true
    }
    // The clock runs on through the evening, so the room follows it as the street does: closing early at 11:00 stays
    // in daylight until dusk (`closed` no longer forces night).
    const light = shiftLight(minute)
    if (light!==this.evening) {
      this.evening=light
      this.light(light)
      for (const lamp of this.room.lights) lamp(light)
      this.redraw=true
    }
    this.resize()
    this.paused = paused
    const step = Math.min(.18, Math.max(0, dt))
    const moving = this.keys.size || this.playerPath.length || [...this.actors.values()].some(actor=>actor.path.length || actor.exiting)
    if (moving) this.settle = .35
    if (paused) this.clearInput()
    else {
      this.elapsed += step
      const frame=Math.floor(this.elapsed*16)
      if(!this.reducedMotion.matches && frame!==this.petFrame) {
        this.petFrame=frame
        if(this.room.care.glance(this.elapsed)) this.redraw=true
      }
      this.movePlayer(step)
      this.movePets(step)
      this.updateActors(step)
      for (const [key,employee] of this.employees) {
        if (this.commute(key,employee,closed,step)) continue
        if(key==='cleaner') this.updateCleaner(step,employee,closed)
        else if (employee.path.length) {
          this.walkActor(employee.model.root,employee.path,employee.speed*step,step)
          employee.model.pose(step,true,false)
          this.redraw=true
        } else {
          const root=employee.model.root
          if (Math.abs(Math.sin((root.rotation.y-employee.yaw)/2))>.001) {
            this.rotate(root,employee.yaw,step)
            this.redraw=true
          }
          const serving=employee.serving && [...this.actors.values()].some(actor=>
            actor.guest.place==='desk' && this.arrived(actor.guest.id) &&
            Math.abs(deskX[actor.guest.index]-employee.model.root.position.x)<.1)
          if (employee.model.pose(step,false,false,undefined,serving)) this.redraw=true
        }
      }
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
    window.removeEventListener('blur', this.clearInput)
    window.removeEventListener('contextmenu', this.contextMenu)
    window.removeEventListener('pointerdown', this.rightPress)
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
    this.ownerRing.geometry.dispose()
    this.ownerRing.material.dispose()
    this.destinationRing.geometry.dispose()
    this.destinationRing.material.dispose()
    for (const employee of this.employees.values()) employee.model.dispose()
    this.highlight.geometry.dispose()
    this.highlight.material.dispose()
    this.player.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
