import * as T from 'three'
import { Person } from '../world/people.ts'
import { staffOutfit } from '../content/uniform.ts'
import { walkFactor, unhappy } from '../content/food.ts'
import { clockMinutes } from '../game/clock.ts'
import type { Salon } from '../game/salon.ts'
import type { SpaRole, WaitingServiceGuest } from '../game/spa.ts'
import type { RentalBusiness } from './layout.ts'
import type { Point } from './paths.ts'
import { departStaff, staffOnDuty } from './shop-staff-hours.ts'
import { shopActorRig } from './shop-actor-rig.ts'
import { distance, type shopLayout } from './shop-layout.ts'

export function shopActors(scene: T.Scene, game: Salon, id: RentalBusiness, layout: ReturnType<typeof shopLayout>) {
  const { posts, stations, details } = layout
  const { entry, exit, threshold, greet, guide, serviceGuide, technicianIdle, cashierIdle } = posts
  const face = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z)
  const rig = shopActorRig(scene, () => layout)
  const { actor } = rig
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
    rig.tick(dt)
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
    const onDuty=staffOnDuty(game.state,id)
    const staffLeaving=!onDuty && departStaff(staff,exit,dt)
    function employee(role: SpaRole, hired: boolean, start: Point) {
      if (!hired || !onDuty) return
      let worker = staff.get(role)
      if (!worker) {
        const index = { technician: 4, greeter: 7, cashier: 2 }[role]
        const person = new Person(scene,index,'staff',undefined,0x7d9183,role === 'cashier')
        person.dress(staffOutfit(game.uniformFor(id)) ?? { clothes: 0xffead1, apron: details.apron })
        worker = actor(person,entered?entry:start)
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
    entered=true
    const moving = staffLeaving || !owner.arrived || !!leaving.size || (!!guest && !ready)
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
      rig.dispose()
    },
  }
}
