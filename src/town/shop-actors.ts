import * as T from 'three'
import { Person } from '../world/people.ts'
import { staffOutfit } from '../content/uniform.ts'
import { walkFactor, unhappy } from '../content/food.ts'
import { clockMinutes } from '../game/clock.ts'
import type { Salon } from '../game/salon.ts'
import type { SpaRole } from '../game/spa.ts'
import type { RentalBusiness } from './layout.ts'
import type { Point } from './paths.ts'
import { distance, point, shopLayout } from './shop-layout.ts'

export function shopActors(scene: T.Scene, game: Salon, id: RentalBusiness, layout: ReturnType<typeof shopLayout>) {
  const { posts, route, free, stations } = layout
  const perfume = id === 'perfume'
  const entry = point(-.43, posts.entry.z)
  const exit = point(.48, posts.entry.z)
  const threshold = point(-.25, 3.09)
  const greet = point(-1.03, 3.04)
  const guide = point(-2.67, 1.67)
  const serviceGuide = point(-2.56, .88)
  const display = point(-2.35, -2.4)
  const packingGuest = point(2.14, .88)
  const technicianIdle = perfume ? point(1.09, -1.42) : point(-2.62, -.76)
  const cashierIdle = point(4.37, .66)
  const face = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z)
  const shadow = new T.CircleGeometry(.36, 28)
  const shade = new T.MeshBasicMaterial({ color: 0x39241b, transparent: true, opacity: .21, depthWrite: false })
  const ring = new T.RingGeometry(.34, .417, 44)
  const amber = new T.MeshBasicMaterial({ color: 0xffcf55 })
  function actor(model: Person, start: Point, player = false) {
    const mark = player ? new T.Mesh(ring, amber) : new T.Mesh(shadow, shade)
    mark.rotation.x = -Math.PI / 2
    scene.add(mark)
    const root = model.root
    root.position.set(start.x,0,start.z)
    const pos = point(start.x, start.z)
    let path: Point[] = []
    let target = start
    let yaw = 0
    let bed = 0
    function go(to: Point, face = 0) {
      yaw = face
      if (to === target) return
      target = to
      path = route(pos, to)
    }
    function stop() {
      path = []
      target = { ...pos }
      yaw = root.rotation.y
    }
    function step(dt: number, speed: number, serving = false, lying = false, direction?: Point) {
      const before = { ...pos }
      let stride = speed * dt
      if (direction) {
        const { x, z } = direction
        const scale = stride / Math.hypot(x,z)
        if (free(point(pos.x+x*scale,pos.z))) pos.x += x*scale
        if (free(point(pos.x,pos.z+z*scale))) pos.z += z*scale
        yaw = Math.atan2(x,z)
      }
      const onBed = lying && !path.length
      bed = T.MathUtils.clamp(bed + (onBed ? 1 : -1) * dt * 4, 0, 1)
      while (!direction && bed === 0 && stride > 0 && path.length) {
        const next = path[0]
        const gap = distance(pos,next)
        if (gap <= stride) {
          pos.x = next.x
          pos.z = next.z
          stride -= gap
          path.shift()
        } else {
          pos.x += (next.x-pos.x)*stride/gap
          pos.z += (next.z-pos.z)*stride/gap
          stride = 0
        }
      }
      const moved = distance(before,pos)
      const walking = moved > .001
      const facing = walking ? Math.atan2(pos.x-before.x,pos.z-before.z) : yaw
      mark.visible = bed < .5
      mark.position.set(pos.x,.052,pos.z)
      const lift = bed * bed * (3 - 2 * bed)
      root.position.set(T.MathUtils.lerp(pos.x,-1.1,lift),1.41*lift,T.MathUtils.lerp(pos.z,0,lift))
      root.rotation.set(0,facing*(1-lift),-Math.PI/2*lift)
      model.pose(dt, walking, false, undefined, serving && !path.length && !walking)
      return moved
    }
    return { model, pos, go, stop, step, get arrived() { return path.length === 0 }, get settled() { return bed === 1 },
      dispose() { mark.removeFromParent(); model.dispose() } }
  }
  type Actor = ReturnType<typeof actor>
  const owner = actor(new Person(scene,2,'player',game.state.look ?? undefined),point(.82,3.12),true)
  const staff = new Map<SpaRole, Actor>()
  const leaving = new Map<Actor, boolean>()
  let guest: Actor | undefined
  let guestId: number | undefined
  let arrival: 'entry' | 'browse' | 'welcome' = 'entry'
  let linger = 0
  let handoff = 0
  const at = (a: Actor | undefined, p: Point) => !!a && a.arrived && distance(a.pos,p) < .18
  function update(dt: number, direction?: Point) {
    const shop = game.state[id]!
    const order = shop.guest
    const { manager, technicians, greeter, cashier } = shop.team
    owner.model.mood(unhappy(game.state))
    const moved = owner.step(dt,3.45*walkFactor(game.state),false,false,direction)
    if (moved) game.walk(moved)
    if (guestId !== order?.id) {
      if (guest) {
        const paid = shop.receipts.some(receipt => receipt.guestId === guestId)
        leaving.set(guest, paid && !at(guest, posts.register))
        guest = undefined
      }
      guestId = order?.id
      if (order) {
        const man = ['Ben','Daniel','Finn','Hugo','Caleb','Ethan','Jack','Oliver'].includes(order.name)
        const from = order.stage === 'waiting' ? entry : order.stage === 'checkout' ? posts.register : posts.service
        guest = actor(new Person(scene,order.id % 9,'guest',undefined,undefined,man),from)
        arrival = 'entry'
        linger = handoff = 0
      }
    }
    for (const [old, viaRegister] of leaving) {
      old.go(viaRegister ? posts.register : exit)
      old.step(dt,2.65)
      if (!old.arrived) continue
      if (viaRegister) leaving.set(old, false)
      else { old.dispose(); leaving.delete(old) }
    }
    const waiting = order?.stage === 'waiting'
    const working = order?.stage === 'treatment'
    const paying = order?.stage === 'checkout'
    const packing = perfume && working && (!!order.formula ||
      (manager && order.deadline !== null && order.deadline - clockMinutes(game.state) <= 10))
    function employee(role: SpaRole, hired: boolean, start: Point) {
      if (!hired) return
      let worker = staff.get(role)
      if (!worker) {
        const index = { technician: 4, greeter: 7, cashier: 2 }[role]
        const person = new Person(scene,index,'staff',undefined,0x7d9183,role === 'cashier')
        person.dress(staffOutfit(game.uniformFor(id)) ?? { clothes: 0xffead1, apron: perfume ? 0x865364 : 0x546f62 })
        worker = actor(person,start)
        staff.set(role,worker)
      }
      return worker
    }

    const host = employee('greeter',greeter,posts.greeter)
    const technician = employee('technician',!!technicians.length,technicianIdle)
    const clerk = employee('cashier',cashier,cashierIdle)
    if (host) {
      const leading = manager && working && !packing && !at(guest,posts.service)
      const post = waiting ? (arrival === 'entry' ? greet : guide) : leading ? serviceGuide : posts.greeter
      const look = waiting && arrival === 'entry' ? threshold : leading ? posts.service : posts.welcome
      host.go(post,face(post,look))
      host.step(dt,3.1,waiting && arrival === 'entry' && at(guest,threshold))
    }

    const workPost = packing ? packingGuest : posts.service
    if (guest) {
      const browse = arrival === 'browse'
      const waitPost = arrival === 'entry' ? threshold : browse ? posts.browse : posts.welcome
      const post = waiting ? waitPost : paying ? posts.register : workPost
      const look = waiting ? (arrival === 'entry' ? (host ? greet : posts.welcome)
        : browse ? display : manager && host ? guide : stations.guest.stand)
        : paying ? stations.till.at : packing ? stations.wrap.at : stations.bench.at
      guest.go(post,face(post,look))
      const atTill = paying && at(guest,posts.register)
      const receiving = manager ? at(clerk,posts.cashier) : distance(owner.pos,posts.cashier) < .85
      if (atTill && receiving) handoff += dt
      guest.step(dt,manager ? 3.35 : 2.6,atTill && handoff > 0 && handoff < .65,!perfume && working)
      if (waiting && at(guest,waitPost)) {
        linger += dt
        const hostReady = !host || at(host,greet)
        const greeted = arrival === 'entry' && ((hostReady && linger >= .34) || linger >= .8)
        if (greeted || (browse && linger >= (manager ? .42 : .9))) {
          arrival = greeted && perfume ? 'browse' : 'welcome'
          linger = 0
        }
      }
    }

    // Manual work reserves the same floor spots the player's interaction markers use.
    if (technician) {
      const post = !manager ? technicianIdle : packing ? posts.packing : posts.technician
      technician.go(post,face(post,packing && manager ? stations.wrap.at : stations.bench.at))
      technician.step(dt,3,manager && working && at(guest,workPost) && (perfume || !!guest?.settled))
    }
    if (clerk) {
      const post = manager && paying ? posts.cashier : cashierIdle
      clerk.go(post,face(post,stations.till.at))
      clerk.step(dt,3,manager && paying && at(guest,posts.register))
    }
    const ready = at(guest,waiting ? posts.welcome : paying ? posts.register : workPost)
      && (!working || perfume || !!guest?.settled)
    const moving = !owner.arrived || !!leaving.size || (!!guest && !ready) || [...staff.values()].some(a => !a.arrived)
    return { packing, paying, ready, moving }
  }
  return {
    owner, update,
    dispose() {
      owner.dispose()
      guest?.dispose()
      for (const a of [...staff.values(), ...leaving.keys()]) a.dispose()
      for (const asset of [shadow,shade,ring,amber]) asset.dispose()
    },
  }
}
