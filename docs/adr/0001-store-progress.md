# Save the owner and all stores together

Paying a guest’s bill changes the shared wallet and the salon’s till, receipts and customer history together. [Version 18](https://github.com/KimmNT/elan/issues/3) keeps a single write to `elan.salon` so a rejected write or stale tab cannot leave half a payment on disk. The owner and clock appear once, and each owned store has a business ID independent of its rental lot.

## Compatibility

The original salon is the `nails` business on the `salon` lot. Older versions still pass through their existing migrations and validation. The [save code](../../src/storage/progress.ts) converts between the salon’s flat runtime state and the stored records.

## December 28, 2026 · Two stores

[Version 19](../../src/storage/save-v19.ts) keeps lessons and the permit with the owner. The optional second record is the `spa` business on the `shop` lot. The original v19 reader refuses multi-store saves and protects them from overwrite. The updated reader accepts either one salon or the salon and a validated spa, preserving the same save key and write boundary.

[Version 20](../../src/storage/save-v20.ts) adds independent perfumery lessons and a permit. After the salon, the save can contain a spa, a perfume shop or both. Match a business by ID and its door by rental lot. Reject duplicate businesses and occupied lots on load and before charging. A v19 spa retains its original address and pending bill. The perfume bill records the blend the player made, including any differences from the guest’s request.

## December 29, 2026 · Shop visits

Version 20 accepts optional shop finishes and supply cabinets. A missing finish uses the original colors and a missing cabinet keeps the six-unit pack. The [save reader](../../src/storage/save-spa.ts) accepts a measured formula only during a manual perfume order. Taking the order consumes one kit, measuring saves the formula, and wrapping moves the blend to the bill. The owner, guest and team resume from the saved order stage. Walking routes are temporary.

The [shared clock](../../src/game/salon.ts) advances to the earliest event across all stores. This drains the owner's hunger and thirst once. Every store can change the wallet. Bedtime settles the combined bill and borrows for the shortfall. [Spa tests](../../tests/spa.test.mjs) and [perfume tests](../../tests/perfume-shop.test.mjs) cover interrupted writes, either opening order and repeat settlement.

## December 30, 2026 · Waiting guests

Version 20 rental records can contain a `queue` of up to two entries, oldest first. Each entry stores the guest's `id`, `name` and `deadline` in absolute town-clock minutes. The active visit and its payment remain in `guest`. The [service engine](../../src/game/spa.ts) advances the queue on the shared clock. It uses the salon's patience for the waiting line, capped at closing. Promotion keeps the original deadline as an upper bound.

The [rental save reader](../../src/storage/save-spa.ts) accepts earlier v20 records without a queue and checks order, unique guest IDs and arrival totals when one is present. Payment and promotion save together. Earlier builds with the strict reader refuse to load a record that includes the new field and protect it from overwrite. The [queue regressions](../../tests/service-queue.test.mjs) cover reload, failed checkout, staff promotion and bedtime settlement.
