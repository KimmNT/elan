import type { SalonGame } from '../game/api.ts'
import type { Store } from '../ui/shop.ts'

/** What the town hands to a store's frame: the salon, which store, and how to step back onto the street. */
export type StoreVisit = { game: SalonGame; store: Store; leave: () => void }

/**
 * The owner's trip into town. The salon keeps running while the owner is out, so walking between stores costs shift
 * time: staff carry on, guests nobody serves wait and leave, and at 17:00 it closes without the owner.
 * `pending` says a report came due earlier on this trip (the town keeps it in its URL), so a reload still opens it.
 */
export function outing(game: SalonGame, pending = false) {
  // A report the owner saw before walking out must not open again; one that came due while out must.
  const seen = game.state.phase === 'closed' && !pending
  const clock = () => {
    const s = game.state
    const minutes = 540 + Math.floor((s.elapsed / s.duration) * 480)
    const pad = (n: number) => String(n).padStart(2, '0')
    return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
  }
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
      if (s.phase === 'closed') return [seen ? 'élan is closed for the night' : 'élan has closed · Your day report is waiting']
      if (waiting()) return ['Your salon is paused · A set at your desk is waiting for you']
      // After 17:00 (or Close early) élan finishes up. A guest the owner seated at their own desk, or one waiting to
      // pay with no cashier, keeps it from closing until the owner is back; their bill stays as it is.
      if (s.phase === 'closing') {
        if (s.guests.some(g => g.location === 'station' && !g.staff)) return ['élan has stopped seating · A guest at your desk is waiting for you']
        if (!s.team.cashier && s.guests.some(g => g.location === 'till')) return ['élan has stopped seating · A guest is waiting at the register for you']
        return ['élan is finishing up · {time}', { time: clock() }]
      }
      if (!s.team.manager) return ['élan is open without you · {time}', { time: clock() }]
      return ['Staff are running élan · {time}', { time: clock() }]
    },
    /**
     * How far evening has come outside, 0 (day) to 1 (night), on the salon's clock: the same curve as the salon's
     * own light (dusk from about 15:20, full at 17:00) and night once the salon has closed. While staff finish their
     * last visits ('closing') the clock still decides, so closing early in the morning keeps the street in daylight.
     */
    dusk() {
      const s = game.state
      if (s.phase === 'closed') return 1
      const p = Math.min(1, s.elapsed / s.duration), t = Math.min(1, Math.max(0, (p - 0.79) / 0.21))
      return t * t * (3 - 2 * t)
    },
    /** True once a report came due on this trip and has not been seen yet. */
    get reportDue() {
      return !seen && game.state.phase === 'closed'
    },
    /** Where élan's door leads. */
    home() {
      return './game.html?from=town' + (this.reportDue ? '&report' : '')
    },
  }
}
