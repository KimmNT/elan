import type * as T from 'three'
import type { Salon } from '../game/salon.ts'
import type { Perfume, PerfumeOrder } from '../game/perfume.ts'
import { unhappy, walkFactor } from '../content/food.ts'
import { staffOutfit } from '../content/uniform.ts'
import { Person } from '../world/people.ts'
import { t } from '../i18n/index.ts'
import type { Point } from './paths.ts'
import { departStaff, staffOnDuty } from './shop-staff-hours.ts'
import { shopActorRig, type ShopPerson } from './shop-actor-rig.ts'
import { distance, point, type ShopCare, type ShopTarget, type Station, type shopLayout } from './shop-layout.ts'

const face = (from: Point,to: Point) => Math.atan2(to.x-from.x,to.z-from.z)
const at = (actor: ShopPerson,post: Point) => actor.arrived && distance(actor.pos,post) < .18
const hired = (order: PerfumeOrder) => order.technician != null

/** Visual positions and actionable stations come from the order queues, which are maintained by the game. */
export function perfumeShopActors(scene: T.Scene, game: Salon, room: () => ReturnType<typeof shopLayout>) {
  const rig = shopActorRig(scene,room)
  const { actor } = rig
  const owner = actor(new Person(scene,2,'player',game.state.look ?? undefined),room().posts.owner,true)
  const visitors = new Map<number, { person: ShopPerson; arrival: 'entry' | 'browse' | 'ready'; linger: number }>()
  const employees = new Map<string,ShopPerson>()
  let entered = false
  let cleanerPost: ShopCare | undefined
  let cleanerSpeed = 3.2

  function employee(key: string,index: number,idle: Point) {
    let worker = employees.get(key)
    if (!worker) {
      const model = new Person(scene,index,'staff',undefined,0x7d9183,key === 'cashier')
      model.dress(staffOutfit(game.uniformFor('perfume')) ?? { clothes:0xffead1, apron:room().details.apron })
      worker = actor(model,entered ? room().posts.entry : idle)
      employees.set(key,worker)
    }
    return worker
  }

  function update(dt: number,state: Perfume,direction?: Point) {
    const layout = room()
    const { posts, stations, details } = layout
    const { team } = state
    const targets = new Map<Station,ShopTarget>()
    const waiting = state.orders.filter(order => order.stage === 'waiting')
    const wrapHead = state.orders.find(order => order.id === state.wrapQueue[0])
    const tillHead = state.orders.find(order => order.id === state.till[0])
    let moving = false
    const onDuty=staffOnDuty(game.state,'perfume')
    rig.tick(dt)
    owner.model.mood(unhappy(game.state))
    const walked = owner.step(dt,2.9*walkFactor(game.state),false,false,direction)
    if (walked) game.walk(walked)

    for (const order of state.orders) {
      const desk = order.desk == null ? undefined : layout.mixing[order.desk]
      const wrapIndex = state.wrapQueue.indexOf(order.id)
      const tillIndex = state.till.indexOf(order.id)
      const visit = visitors.get(order.id) ?? {
        person: actor(new Person(scene,order.id%9,'guest',undefined,undefined,details.maleGuests.includes(order.name)),
          entered || order.stage === 'waiting' ? posts.entry :
            desk?.guest ?? layout.wrapLine[wrapIndex] ?? layout.checkoutLine[tillIndex] ?? posts.entry),
        arrival:'entry' as const, linger:0,
      }
      visitors.set(order.id,visit)
      const browse = details.browse
      const arriving = order.stage === 'waiting' && visit.arrival !== 'ready'
      const waitPost = visit.arrival === 'entry' ? posts.threshold : browse?.stand ?? posts.threshold
      const post = arriving ? waitPost : desk?.guest ?? layout.wrapLine[Math.min(wrapIndex,layout.wrapLine.length-1)]
        ?? layout.checkoutLine[Math.min(tillIndex,layout.checkoutLine.length-1)] ?? posts.welcome
      const look = desk?.centre ?? (wrapIndex >= 0 ? stations.wrap!.at : tillIndex >= 0 ? stations.till.at :
        visit.arrival === 'browse' && browse ? browse.look : stations.guest.stand)
      visit.person.go(post,face(post,look))
      visit.person.step(dt,team.manager ? 3.15 : 2.6)
      if (arriving && at(visit.person,post)) {
        visit.linger += dt
        if (visit.linger >= (visit.arrival === 'entry' ? .4 : .7)) {
          visit.arrival = visit.arrival === 'entry' && browse ? 'browse' : 'ready'
          visit.linger = 0
        }
      }
      moving ||= !visit.person.arrived
      const action = order.stage === 'waiting' && desk && !team.manager ? desk.greeting
        : order.stage === 'mixing' && !hired(order) && desk ? desk.key
        : order === wrapHead && !hired(order) ? 'wrap'
        : order === tillHead && !team.manager ? 'till' : undefined
      if (action) {
        const ready = at(visit.person,post) && (!action.startsWith('guest') || !arriving)
        const label = action === 'till' && order.bill
          ? `${t('Register')} · ${t('{n} coins',{n:order.bill.total})}`
          : action.startsWith('guest') || action.startsWith('bench') ? order.name : undefined
        targets.set(action,{ guestId:order.id,ready,label })
      }
    }
    const active = new Set(state.orders.map(order => order.id))
    for (const [index,order] of (state.queue ?? []).entries()) {
      const post = posts.queue[index]
      if (!post || active.has(order.id)) continue
      active.add(order.id)
      const visit = visitors.get(order.id) ?? {
        person: actor(new Person(scene,order.id%9,'guest',undefined,undefined,details.maleGuests.includes(order.name)),
          entered ? posts.entry : post),
        arrival:'ready' as const, linger:0,
      }
      visitors.set(order.id,visit)
      visit.person.go(post,face(post,posts.welcome))
      visit.person.step(dt,2.6)
      moving ||= !visit.person.arrived
    }
    for (const [id,{ person }] of visitors) if (!active.has(id)) {
      const paid = state.receipts.some(receipt => receipt.guestId === id)
      const post = paid && person.pos.z < posts.register.z-.25 && person.pos.x > 2 ? posts.register : posts.exit
      person.go(post)
      person.step(dt,2.65)
      if (at(person,posts.exit)) {
        person.dispose()
        visitors.delete(id)
      } else moving = true
    }

    if (!onDuty) {
      moving=departStaff(employees,posts.exit,dt)||moving
      cleanerPost=undefined
    } else {
      for (let index=0;index<team.technicians.length;index++) {
        const desk = layout.mixing[index]
        if (!desk) break
        const idle = point(desk.centre.x+1,-1.54)
        const worker = employee(`technician${index}`,4+index,idle)
        const job = state.orders.find(order => order.technician === index &&
          (order.stage === 'mixing' || order === wrapHead))
        const wrapping = job && job === wrapHead
        const station = wrapping ? stations.wrap! : layout.mixing[job?.desk ?? index]?.spot ?? desk.spot
        const post = job ? station.stand : idle
        worker.go(post,face(post,station.at))
        const guest = job && visitors.get(job.id)?.person
        const service = wrapping ? layout.wrapLine[0] : layout.mixing[job?.desk ?? index]?.guest
        worker.step(dt,3,!!guest && !!service && at(guest,service))
        moving ||= !worker.arrived
      }
      if (team.greeter) {
        const worker = employee('greeter',7,posts.greeter)
        const arriving = waiting.find(order => visitors.get(order.id)?.arrival === 'entry') ?? waiting[0]
        const front = arriving && visitors.get(arriving.id)
        const post = front?.arrival === 'entry' ? posts.greet : front ? posts.guide : posts.greeter
        worker.go(post,face(post,front?.person.pos ?? posts.welcome))
        worker.step(dt,3.1,!!front && at(front.person,posts.threshold))
        moving ||= !worker.arrived
      }
      if (team.cashier) {
        const worker = employee('cashier',2,posts.cashierIdle)
        const customer = tillHead && visitors.get(tillHead.id)
        const helping = !!customer
        const post = helping ? posts.cashier : posts.cashierIdle
        worker.go(post,face(post,stations.till.at))
        worker.step(dt,3,helping && at(customer.person,posts.register))
        moving ||= !worker.arrived
      }
      if (team.cleaner) {
        const worker = employee('cleaner',6,layout.cleanerIdle)
        const chore = state.dry[0] ?? (state.dirt.length ? `dirt${state.dirt[0]}` as const : undefined)
        const spot = chore && stations[chore]
        const post = spot?.stand ?? layout.cleanerIdle
        worker.go(post,face(post,spot?.at ?? posts.service))
        if (cleanerPost !== chore) {
          cleanerPost = chore
          cleanerSpeed = Math.max(3.2,worker.remainingWalk/1.9)
        }
        const inPlace = !!spot && at(worker,post)
        worker.step(dt,cleanerSpeed)
        if (inPlace && spot) worker.chore(state.dry.length?'water':'sweep',spot.at,dt)
        else worker.clearChore()
        moving ||= !worker.arrived || inPlace
      }
    }
    entered=true
    for (const pot of state.dry) if (stations[pot]) targets.set(pot,{ ready:true })
    for (const index of state.dirt) {
      const key = `dirt${index}` as const
      if (stations[key]) targets.set(key,{ ready:true })
    }
    return { targets, moving:moving || !owner.arrived, packing:!!wrapHead, paying:!!tillHead }
  }
  return {
    owner,update,
    people: () => [owner.model.root,...[...visitors.values()].map(({person})=>person.model.root),
      ...[...employees.values()].map(person=>person.model.root)],
    dispose() {
      owner.dispose()
      for(const {person} of visitors.values()) person.dispose()
      for(const worker of employees.values()) worker.dispose()
      rig.dispose()
    },
  }
}
