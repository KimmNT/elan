/** The parts of a PointerEvent the tap rule reads, so tests can pass plain objects. */
export interface PointerLike {
  pointerId: number
  pointerType: string
  isPrimary: boolean
  button: number
  clientX: number
  clientY: number
}

/** Where the owner's current walk came from. Keys move the owner directly and never leave a path. */
export type PathOrigin = 'mouse' | 'tap'

/** A finger, or a pen tip (not its barrel button). The mouse keeps its own left- and right-click rules. */
export function fingerTap(e: PointerLike) {
  return (e.pointerType === 'touch' || e.pointerType === 'pen') && e.isPrimary && e.button === 0
}

/**
 * Tells a tap from a drag: one finger pressed and lifted without ever straying more than `slop` CSS pixels from where
 * it went down. A second finger, a cancel or a press from anything else ends it.
 */
export function createTap(slop = 12) {
  let id: number | null = null
  let x = 0, y = 0, far = 0
  const stray = (e: PointerLike) => { far = Math.max(far, Math.hypot(e.clientX - x, e.clientY - y)) }
  const cancel = () => { id = null }
  return {
    get active() { return id !== null },
    get pointer() { return id },
    down(e: PointerLike) {
      if (id !== null || !fingerTap(e)) {
        cancel()
        return false
      }
      id = e.pointerId
      x = e.clientX
      y = e.clientY
      far = 0
      return true
    },
    move(e: PointerLike) {
      if (e.pointerId === id) stray(e)
    },
    up(e: PointerLike) {
      if (id === null || e.pointerId !== id) return false
      stray(e)
      cancel()
      return far <= slop
    },
    cancel,
  }
}

export type Tap = ReturnType<typeof createTap>

/**
 * One tap is shared by the floor, the labels and the HUD of a page. This page-level watcher (capture phase, so it runs
 * before any surface) ends a held press when another pointer goes down anywhere, the browser cancels it, or the window
 * loses focus. The held finger's own events pass through untouched.
 */
export function watchTap(page: EventTarget, tap: Tap) {
  page.addEventListener('pointerdown', e => {
    if (tap.active && (e as unknown as PointerLike).pointerId !== tap.pointer) tap.cancel()
  }, true)
  page.addEventListener('pointercancel', () => tap.cancel(), true)
  page.addEventListener('blur', () => tap.cancel())
}

/**
 * The browser follows a touch gesture on a button with a click. A label already handled that touch, so its follow-up
 * click is swallowed: only on the same label, only a touch or pen click, only once and only within `ms`. Keyboard
 * (pointerType "") and mouse clicks always go through.
 */
export function createClickGate(ms = 700) {
  let armed: { id: string; until: number } | null = null
  return {
    arm(id: string, now: number) { armed = { id, until: now + ms } },
    swallows(id: string, pointerType: string, now: number) {
      const hit = !!armed && armed.id === id && now <= armed.until && (pointerType === 'touch' || pointerType === 'pen')
      if (hit) armed = null
      return hit
    },
  }
}

/** A walk survives a salon update unless it came from the mouse and the movement setting has just changed. */
export function keepPath(origin: PathOrigin, before: boolean, after: boolean) {
  return origin !== 'mouse' || before === after
}
