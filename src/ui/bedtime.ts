import type { SalonGame } from '../game/api.ts'
import { t } from '../i18n/index.ts'

/**
 * This page's own write failed at bedtime: nothing changed, and Retry repeats the step that failed. The dialog cannot
 * be dismissed, since the day has to end before play goes on.
 */
export function showRetry(retry: () => void) {
  const box = document.createElement('dialog')
  box.className = 'elsewhere'
  box.style.width = 'min(30em, 92vw)'
  box.setAttribute('aria-labelledby', 'unsaved-title')
  box.innerHTML = '<h1 id="unsaved-title">' + t('élan couldn’t save. Your day is safe.') + '</h1>' +
    '<p>' + t('Free some browser storage if you can, then try again.') + '</p>' +
    '<button class="primary">' + t('Retry') + '</button>'
  box.oncancel = e => e.preventDefault()
  box.querySelector('button')!.onclick = () => {
    box.close()
    box.remove()
    retry()
  }
  document.body.append(box)
  box.showModal()
}

/** What a page checks before it ends the day: it still plays the salon, on the same day, over the latest save. */
export interface BedtimeCheck {
  stillHere(): boolean // this page holds the salon's claim (see playHere)
  day: number // the day the page started the bedtime sequence on
  stale(): boolean // another page saved since this page last read or wrote
}

/**
 * lost: another page took the salon (it shows the takeover notice). stale: the save or day moved on with the claim
 * still here (refresh from the save, cancel the sequence). unsaved: this page's own write failed (offer Retry).
 */
export type Bedtime = 'slept' | 'lost' | 'stale' | 'unsaved' | 'refused'

function moved(game: SalonGame, check: BedtimeCheck): 'lost' | 'stale' | null {
  if (!check.stillHere()) return 'lost'
  if (game.state.day !== check.day || check.stale()) return 'stale'
  return null
}

/**
 * The gate before the walk home or the fade at midnight: ready only once the midnight cutoff is on disk and this page
 * still owns the current day. A failed cutoff write is tried again here, so Retry calls this again.
 */
export function cutoff(game: SalonGame, check: BedtimeCheck): 'ready' | 'lost' | 'stale' | 'unsaved' {
  const why = moved(game, check)
  if (why) return why
  if (!game.bedtimeDue) return 'stale'
  if (game.unsaved && !game.save()) return 'unsaved'
  return 'ready'
}

/** End the day at the bed, or after the midnight walk or fade (which skips the bed's own refusals). */
export function commitSleep(game: SalonGame, check: BedtimeCheck): Bedtime {
  return moved(game, check) ?? game.sleep()
}

export interface Sleeper {
  wake(): void
  retry(again: () => void): void
  reload(): void
}
/**
 * The step that ends the day, safe to call from every frame: it commits at most once at a time. After a failed write
 * it waits for the player's Retry; after it slept, or after another page took the salon, it does nothing more while
 * the page leaves (a later frame must not reload over the waking page, nor sleep the next day).
 */
export function sleeper(game: () => SalonGame, check: BedtimeCheck, on: Sleeper) {
  let busy = false
  return function sleep() {
    if (busy) return
    busy = true
    const result = commitSleep(game(), check)
    if (result === 'slept' && check.stillHere()) return on.wake()
    if (result === 'unsaved') return on.retry(() => {
      busy = false
      sleep()
    })
    if (result === 'stale' || result === 'refused') return on.reload()
    // lost: another page took the salon and shows its notice.
  }
}
