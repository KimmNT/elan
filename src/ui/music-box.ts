import type { SalonGame } from '../game/api.ts'

/** Only the Décor store sells the music box: the salon computer and the other stores share the Décor view without it. */
export const musicBoxOffered = (store: string | undefined) => store === 'decor'

/** Where the purchase runs: does this page still play the salon, and is its copy of the save the latest? */
export interface PurchaseCheck {
  stillHere(): boolean
  stale(): boolean
  bought?(): void // the page refreshes its available music choices
}

/**
 * Buy the music box from the Décor store. lost: another page took the salon (it shows the takeover notice). stale:
 * another page saved since this one read (reload before buying). Both refuse before anything is charged or written.
 */
export function buyMusicBox(game: SalonGame, check: PurchaseCheck): ReturnType<SalonGame['buyMusicBox']> | 'lost' | 'stale' {
  if (!check.stillHere()) return 'lost'
  if (check.stale()) return 'stale'
  const result = game.buyMusicBox()
  if (result === 'bought') check.bought?.()
  return result
}
