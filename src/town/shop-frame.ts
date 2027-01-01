import { CARE_ACTION_SECONDS } from '../world/care-tools.ts'

/** Render an active animation or a changed room, even while the shop is paused. */
export function shopFrameDue(held: boolean, dirty: boolean) {
  return dirty || !held
}

// Refresh shadows at about 30 Hz while the character and camera pass draw each frame.
export function shopShadowDue(now: number, lastShadow: number, dirty: boolean) {
  return dirty || now-lastShadow >= 32
}

/** A care action commits once after the visible motion, and pauses with the shop. */
export function shopCareAction() {
  let time = 0, done: (() => void) | undefined
  return {
    get active() { return !!done },
    get time() { return time },
    start(callback: () => void) {
      if (done) return false
      time = 0
      done = callback
      return true
    },
    step(dt: number, held: boolean) {
      if (!done || held) return
      time += dt
      if (time >= CARE_ACTION_SECONDS) {
        const callback = done
        done = undefined
        callback()
      }
    },
    cancel() { done = undefined }
  }
}
