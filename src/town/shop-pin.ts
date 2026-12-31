import type { Tap } from '../world/tap.ts'

/** Wait for the native click before showing a panel that can receive input at the pin's old position. */
export function bindShopPinActivation(button: HTMLButtonElement, tap: Tap, signal: AbortSignal,
  allowed: () => boolean, guestId: () => number | undefined, activate: (approach: boolean) => void) {
  let pressedGuest: number | undefined
  let released: { valid: boolean; guestId: number | undefined } | undefined
  button.addEventListener('pointerdown',event => {
    released = undefined
    if (event.pointerType !== 'mouse' && allowed() && tap.down(event)) pressedGuest = guestId()
  },{ signal })
  button.addEventListener('pointermove',event => tap.move(event),{ signal })
  button.addEventListener('pointerup',event => {
    if (event.pointerType !== 'mouse')
      released = { valid:tap.up(event), guestId:pressedGuest }
  },{ signal })
  button.addEventListener('click',event => {
    if (!allowed()) return
    if (event.detail === 0) {
      activate(true)
      return
    }
    const touch = released
    released = undefined
    const { pointerType } = event as PointerEvent
    if (touch || pointerType === 'touch' || pointerType === 'pen') {
      if (touch?.valid && touch.guestId === guestId()) activate(true)
    } else activate(false)
  },{ signal })
}
