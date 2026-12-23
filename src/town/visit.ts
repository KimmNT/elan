import type { DayReport, SalonGame, State } from '../game/api.ts'
import type { Store } from '../ui/shop.ts'
import { clockMinutes, clockText, shiftEnd, wake, opens } from '../game/clock.ts'

/** What the town hands to a store's frame: the salon, which store, and how to step back onto the street. */
export type StoreVisit = { game: SalonGame; store: Store; leave: () => void }
/** What the town hands to the home frame: the salon, the wardrobe or last night's report, and how to close it. */
export type HomeVisit = { game: SalonGame; show: 'wardrobe' | 'yesterday'; leave: () => void }

/**
 * Last night's report to show on waking ("Yesterday at élan"): a report of an earlier day the owner has not read, or
 * a bedtime loan they have not seen. `null` once read (`readReport()`), or before the first night.
 */
export function wakingReport(s: State): DayReport | null {
  const r = s.report
  return r && r.day !== s.day && (r.unread || r.loanUnread) ? r : null
}

/**
 * The owner's trip into town. The salon keeps running while the owner is out, so walking between stores costs shift
 * time: staff carry on, guests nobody serves wait and leave, and at 17:00 it closes without the owner. The day's
 * report is due while the save marks it unread, so a reload (or any day of a long town session) behaves the same.
 */
export function outing(game: SalonGame) {
  const clock = () => clockText(clockMinutes(game.state))
  // A set the owner confirmed at their own desk stops the shift until they paint it, in town as in the salon.
  const waiting = () => game.state.guests.some(g => g.location === 'station' && g.order && !g.staff)
  return {
    /** Advance the shift; `inside` is true while a store is open, which pauses it, as the computer does in the salon. */
    tick(seconds: number, inside = false) {
      // The salon runs while the owner is out, with or without staff: guests nobody serves wait and then leave.
      if (!inside) game.tick(seconds)
    },
    /** The header line: English text and values for t(). */
    status(): [string, Record<string, string>?] {
      const s = game.state
      if (s.phase === 'morning') return ['élan opens at 09:00 · {time}', { time: clock() }]
      // The time stays on every evening line: the owner plans the walk home by it.
      if (s.phase === 'closed') return [this.reportDue ? 'élan has closed · Your day report is waiting · {time}' : 'élan is closed for the night · {time}', { time: clock() }]
      if (waiting()) return ['Your salon is paused · A set at your desk is waiting for you']
      // After 17:00 (or Close early) élan finishes up. A guest the owner seated at their own desk, or one waiting to
      // pay with no cashier, keeps it from closing until the owner is back; their bill stays as it is.
      if (s.phase === 'closing') {
        if (s.guests.some(g => g.location === 'station' && !g.staff)) return ['élan has stopped seating · A guest at your desk is waiting for you · {time}', { time: clock() }]
        if (!s.team.cashier && s.guests.some(g => g.location === 'till')) return ['élan has stopped seating · A guest is waiting at the register for you · {time}', { time: clock() }]
        return ['élan is finishing up · {time}', { time: clock() }]
      }
      if (!s.team.manager) return ['élan is open without you · {time}', { time: clock() }]
      return ['Staff are running élan · {time}', { time: clock() }]
    },
    /**
     * How far evening has come outside, 0 (day) to 1 (night), on the salon's clock: night until 07:00, dawn until
     * 09:00 (to the salon's morning light, then day), dusk from about 15:20, full at 17:00, night until midnight.
     * The clock alone decides, so closing early at 11:00 keeps the street in daylight until dusk comes.
     */
    dusk() {
      const minutes = clockMinutes(game.state)
      if (minutes < opens) return Math.max(0, 1 - Math.max(0, minutes - wake) / (opens - wake))
      if (minutes >= shiftEnd) return 1
      const p = (minutes - opens) / (shiftEnd - opens), t = Math.min(1, Math.max(0, (p - 0.79) / 0.21))
      return t * t * (3 - 2 * t)
    },
    /** True while the day's report waits unread (it opens through élan's door or at waking). */
    get reportDue() {
      const r = game.state.report
      return game.state.phase === 'closed' && !!r && r.day === game.state.day && r.unread
    },
    /** Where élan's door leads. */
    home() {
      return './game.html?from=town'
    },
  }
}
