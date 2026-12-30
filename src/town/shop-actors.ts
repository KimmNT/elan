import * as T from 'three'
import { Person } from '../world/people.ts'
import { staffOutfit } from '../content/uniform.ts'
import { walkFactor, unhappy } from '../content/food.ts'
import { clockMinutes } from '../game/clock.ts'
import type { Salon } from '../game/salon.ts'
import type { SpaRole, WaitingServiceGuest } from '../game/spa.ts'
import type { RentalBusiness } from './layout.ts'
import type { Point } from './paths.ts'
import { distance, point, shopLayout } from './shop-layout.ts'

export function shopActors(scene: T.Scene, game: Salon, id: RentalBusiness, layout: ReturnType<typeof shopLayout>) {
  const { posts, route, free, stations, details } = layout
  const { entry, exit, threshold, greet, guide, serviceGuide, technicianIdle, cashierIdle } = posts
  const face = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z)
  const shadow = new T.CircleGeometry(.36, 28)
  const shade = new T.MeshBasicMaterial({ color: 0x39241b, transparent: true, opacity: .21, depthWrite: false })
  const ring = new T.RingGeometry(.32,.37,48)
  const amber = new T.MeshBasicMaterial({ color: 0xf2bc58, transparent: true, opacity: .9, depthWrite: false })
  const arrowShape = new T.ConeGeometry(.16,.26,4)
  const arrowGold = new T.MeshBasicMaterial({ color: 0xffcb49, depthTest: false, depthWrite: false })
  let elapsed = 0
  function actor(model: Person, start: Point, player = false) {
    const mark = player ? new T.Mesh(ring, amber) : new T.Mesh(shadow, shade)
    mark.rotation.x = -Math.PI / 2
    scene.add(mark)
    const root = model.root
    if (!player) root.traverse(object => {
      if (object instanceof T.Mesh) object.castShadow = true
    })
    const marker = player ? new T.Mesh(arrowShape,arrowGold) : undefined
    if (marker) {
      marker.rotation.z = Math.PI
      marker.position.y = 1.94
      marker.renderOrder = 10
      root.add(marker)
    }
    root.position.set(start.x,0,start.z)
    const pos = point(start.x, start.z)
    let path: Point[] = []
    let target = start
    let yaw = 0
    let bed = 0
    function go(to: Point, face = 0) {
      yaw = face
      if (to === target) return path.at(-1)
      target = to
      path = route(pos, to)
      return path.at(-1)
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
      const onBed = lying && !!details.bed && !path.length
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
      const [bedX, bedY, bedZ] = details.bed ?? [0, 0, 0]
      root.position.set(T.MathUtils.lerp(pos.x,bedX,lift),bedY*lift,T.MathUtils.lerp(pos.z,bedZ,lift))
      const yawOffset = Math.atan2(Math.sin(facing - root.rotation.y), Math.cos(facing - root.rotation.y))
      // Turn along the shortest arc as people reach a counter or face one another.
      root.rotation.set(0,bed === 1 ? 0 : (root.rotation.y + yawOffset * (1 - Math.exp(-14 * dt)))*(1-lift),-Math.PI/2*lift)
      if (marker) marker.position.y = 1.94 + Math.sin(elapsed * 4) * .037
      model.pose(dt, walking, false, undefined, serving && !path.length && !walking && !bed)
      return moved
    }
    return { model, pos, go, stop, step, get arrived() { return path.length === 0 }, get settled() { return bed === 1 },
      dispose() { mark.removeFromParent(); model.dispose() } }
  }
  type Actor = ReturnType<typeof actor>
  const owner = actor(new Person(scene,2,'player',game.state.look ?? undefined),posts.owner,true)
  const staff = new Map<SpaRole, Actor>()
  const leaving = new Map<Actor, boolean>()
  const queued = new Map<number, Actor>()
  let entered = false
  let guest: Actor | undefined
  let guestId: number | undefined
  let arrival: 'entry' | 'browse' | 'welcome' = 'entry'
  let linger = 0
  let handoff = 0
  const at = (a: Actor | undefined, p: Point) => !!a && a.arrived && distance(a.pos,p) < .18
  function visitor(order: Pick<WaitingServiceGuest,'id'|'name'>, from: Point) {
    return actor(new Person(scene,order.id % 9,'guest',undefined,undefined,details.maleGuests.includes(order.name)),from)
  }
  function update(dt: number, direction?: Point) {
    const shop = game.state[id]!
    const order = shop.guest
    const { manager, technicians, greeter, cashier } = shop.team
    elapsed += dt
    owner.model.mood(unhappy(game.state))
    const moved = owner.step(dt,2.9*walkFactor(game.state),false,false,direction)
    if (moved) game.walk(moved)
    if (guestId !== order?.id) {
      if (guest) {
        const paid = shop.receipts.some(receipt => receipt.guestId === guestId)
        leaving.set(guest, paid && !at(guest, posts.register))
        guest = undefined
      }
      guestId = order?.id
      if (order) {
        const from = order.stage === 'waiting' ? entry : order.stage === 'checkout' ? posts.register : posts.service
        const promoted = queued.get(order.id)
        guest = promoted ?? visitor(order,from)
        queued.delete(order.id)
        arrival = promoted ? 'welcome' : 'entry'
        linger = handoff = 0
      }
    }
    const line = shop.queue ?? []
    for (const [id, person] of queued) if (!line.some(waiting => waiting.id === id)) {
      leaving.set(person,false)
      queued.delete(id)
    }
    for (const [index, waiting] of line.entries()) {
      const seat = posts.queue[index]
      if (!seat || waiting.id === guestId) continue
      const person = queued.get(waiting.id) ?? visitor(waiting, entered ? entry : seat)
      queued.set(waiting.id, person)
      person.go(seat,face(seat,posts.welcome))
      person.step(dt,2.6)
    }
    entered = true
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
    const packing = !!details.packing && working && (!!order.formula ||
      (manager && order.deadline !== null && order.deadline - clockMinutes(game.state) <= 10))
    function employee(role: SpaRole, hired: boolean, start: Point) {
      if (!hired) return
      let worker = staff.get(role)
      if (!worker) {
        const index = { technician: 4, greeter: 7, cashier: 2 }[role]
        const person = new Person(scene,index,'staff',undefined,0x7d9183,role === 'cashier')
        person.dress(staffOutfit(game.uniformFor(id)) ?? { clothes: 0xffead1, apron: details.apron })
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

    const wrap = packing ? details.packing : undefined
    const workPost = wrap?.guest ?? posts.service
    if (guest) {
      const browse = arrival === 'browse' ? details.browse : undefined
      const waitPost = arrival === 'entry' ? threshold : browse?.stand ?? posts.welcome
      const post = waiting ? waitPost : paying ? posts.register : workPost
      const look = waiting ? (arrival === 'entry' ? (host ? greet : posts.welcome)
        : browse?.look ?? (manager && host ? guide : stations.guest.stand))
        : paying ? stations.till.at : wrap?.station.at ?? stations.bench.at
      guest.go(post,face(post,look))
      const atTill = paying && at(guest,posts.register)
      const receiving = manager ? at(clerk,posts.cashier) : distance(owner.pos,posts.cashier) < .85
      if (atTill && receiving) handoff += dt
      guest.step(dt,manager ? 3.35 : 2.6,atTill && handoff > 0 && handoff < .65,!!details.bed && working)
      if (waiting && at(guest,waitPost)) {
        linger += dt
        const hostReady = !host || at(host,greet)
        const greeted = arrival === 'entry' && ((hostReady && linger >= .34) || linger >= .8)
        if (greeted || (browse && linger >= (manager ? .42 : .9))) {
          arrival = greeted && details.browse ? 'browse' : 'welcome'
          linger = 0
        }
      }
    }

    // Manual work reserves the same floor spots the player's interaction markers use.
    if (technician) {
      const station = wrap?.station ?? stations.bench
      const post = manager ? station.stand : technicianIdle
      technician.go(post,face(post,station.at))
      technician.step(dt,3,manager && working && at(guest,workPost) && (!details.bed || !!guest?.settled))
    }
    if (clerk) {
      const post = manager && paying ? posts.cashier : cashierIdle
      clerk.go(post,face(post,stations.till.at))
      clerk.step(dt,3,manager && paying && at(guest,posts.register))
    }
    const ready = at(guest,waiting ? posts.welcome : paying ? posts.register : workPost)
      && (!working || !details.bed || !!guest?.settled)
    const moving = !owner.arrived || !!leaving.size || (!!guest && !ready)
      || [...staff.values(), ...queued.values()].some(a => !a.arrived)
    return { packing, paying, ready, moving }
  }
  return {
    owner, update,
    people() {
      const roots = [owner.model.root,...[...staff.values(),...queued.values(),...leaving.keys()].map(person => person.model.root)]
      if (guest) roots.push(guest.model.root)
      return roots
    },
    dispose() {
      owner.dispose()
      guest?.dispose()
      for (const a of [...staff.values(), ...queued.values(), ...leaving.keys()]) a.dispose()
      for (const asset of [shadow,shade,ring,amber,arrowShape,arrowGold]) asset.dispose()
    },
  }
}
