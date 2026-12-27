import type { SalonGame } from '../game/api.ts'
import type { UniformPair } from '../content/uniform.ts'
import type { PurchaseCheck } from './music-box.ts'

/** Only the Décor store sells the staff uniform: the salon computer and the other stores never offer the purchase. */
export const uniformOffered = (store: string | undefined) => store === 'decor'

/**
 * Buy the staff uniform from the Décor store (owner-wide, good in every store). lost: another page took the salon (it
 * shows the takeover notice). stale: another page saved since this one read (reload before buying). Both refuse before
 * anything is charged or written.
 */
export function buyUniform(game: SalonGame, check: PurchaseCheck): ReturnType<SalonGame['buyUniform']> | 'lost' | 'stale' {
  if (!check.stillHere()) return 'lost'
  if (check.stale()) return 'stale'
  const result = game.buyUniform()
  if (result === 'bought') check.bought?.()
  return result
}

/** Change a store's colours (from its manage screen) under the same claim and freshness checks as the purchase. */
export function changeUniform(game: SalonGame, check: PurchaseCheck, store: string, pair: UniformPair):
  ReturnType<SalonGame['setUniform']> | 'lost' | 'stale' {
  if (!check.stillHere()) return 'lost'
  if (check.stale()) return 'stale'
  return game.setUniform(store, pair)
}
