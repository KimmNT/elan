import type { PurchaseCheck } from './music-box.ts'

// The salon page's claim and freshness check, registered once by src/main.ts so panels opened from many places (the
// computer's Team panel) can write under the same checks as a store purchase without passing them through every call.
let current: PurchaseCheck | undefined

export const setPageCheck = (check: PurchaseCheck | undefined) => { current = check }
/** Undefined until the page registers it: a panel that needs the check refuses to write rather than skip it. */
export const pageCheck = () => current
