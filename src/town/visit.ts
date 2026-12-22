import type { SalonGame } from '../game/api.ts'
import type { Store } from '../ui/shop.ts'

/** What the town hands to a store's frame: the salon, which store, and how to step back onto the street. */
export type StoreVisit = { game: SalonGame; store: Store; leave: () => void }

/**
 * The owner's trip into town. Before Manager mode the shift waits where it was left. In Manager mode the staff keep
 * the salon running, so walking and shopping cost shift time, and at 17:00 they close without the owner.
 */
export function outing(game: SalonGame) {
  // A report the owner saw before walking out must not open again; one that came due while out must.
  const seen = game.state.phase === 'closed'
  const clock = () => {
    const s = game.state
    const minutes = 540 + Math.floor((s.elapsed / s.duration) * 480)
    const pad = (n: number) => String(n).padStart(2, '0')
    return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
  }
  return {
    tick(seconds: number) {
      if (game.state.team.manager) game.tick(seconds)
    },
    /** The header line: English text and values for t(). */
    status(): [string, Record<string, string>?] {
      const s = game.state
      if (!s.team.manager) return ['Your salon is paused']
      if (s.phase === 'closed') return [seen ? 'élan is closed for the night' : 'élan has closed · Your day report is waiting']
      return ['Staff are running élan · {time}', { time: clock() }]
    },
    /** Where élan's door leads. */
    home() {
      return './game.html?from=town' + (!seen && game.state.phase === 'closed' ? '&report' : '')
    },
  }
}
