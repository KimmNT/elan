import type { State } from '../game/api.ts'
import type { Effect } from '../content/sound.ts'

type Floor = Pick<State, 'arrived' | 'day' | 'receipts'>

/** Only the salon page listens. Re-entry, hidden frames and a new day establish a silent baseline. */
export function salonEffects(initial: Floor, play: (sound: Effect, gain: number) => void) {
  let day = initial.day, arrivals = initial.arrived, paid = initial.receipts.length
  return (s: Floor, audible: boolean) => {
    if (audible && day === s.day) {
      // Guests can arrive together. Ring the door once and keep simultaneous payments quiet.
      if (s.arrived > arrivals) play('door', .65)
      const count = s.receipts.length - paid
      for (let i = 0; i < count; i++) play('coins', .8 / count)
    }
    day = s.day
    arrivals = s.arrived
    paid = s.receipts.length
  }
}
