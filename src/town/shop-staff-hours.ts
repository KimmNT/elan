import { shopPhase } from '../game/spa.ts'
import type { RentalBusiness } from './layout.ts'
import type { State } from '../game/api.ts'
import type { ShopPerson } from './shop-actor-rig.ts'
import type { Point } from './paths.ts'

/** Rental hours are independent of whether the nail salon has closed early. */
export function staffOnDuty(state: State, id: RentalBusiness) {
  const phase=shopPhase(state,id)
  return phase==='open' || phase==='closing'
}

export function departStaff<Key>(workers:Map<Key,ShopPerson>,exit:Point,dt:number) {
  let moving=false
  for (const [key,worker] of workers) {
    worker.clearChore()
    worker.go(exit)
    worker.step(dt,2.7)
    if (worker.arrived) {
      worker.dispose()
      workers.delete(key)
    } else moving=true
  }
  return moving
}
