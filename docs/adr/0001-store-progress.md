# Save the owner and all stores together

Paying a guest’s bill changes the shared wallet and the salon’s till, receipts and customer history together. [Version 18](https://github.com/KimmNT/elan/issues/3) keeps a single write to `elan.salon` so a rejected write or stale tab cannot leave half a payment on disk. The owner and clock appear once, and each owned store has a business ID independent of its rental lot.

## Compatibility

The original salon is the `nails` business on the `salon` lot. Older versions still pass through their existing migrations and validation. The [save code](../../src/storage/progress.ts) converts between the salon’s flat runtime state and the stored records.

## December 28, 2026 · Two stores

[Version 19](../../src/storage/save-v19.ts) keeps lessons and the permit with the owner. The optional second record is the `spa` business on the `shop` lot. The original v19 reader refuses multi-store saves and protects them from overwrite. The updated reader accepts either one salon or the salon and a validated spa, preserving the same save key and write boundary.

The [shared clock](../../src/game/salon.ts) steps to the next event in either store. Running a separate salon clock for each business would double the owner's hunger and thirst drain. Both stores can change the wallet, but only bedtime settles the combined bill and borrows for the shortfall. The [regression tests](../../tests/spa.test.mjs) cover interrupted writes and repeat settlement.
