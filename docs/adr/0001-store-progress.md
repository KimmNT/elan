# Save the owner and all stores together

Paying a guest’s bill changes the shared wallet and the salon’s till, receipts and customer history together. [Version 18](https://github.com/KimmNT/elan/issues/3) keeps a single write to `elan.salon` so a rejected write or stale tab cannot leave half a payment on disk. The owner and clock appear once, and each owned store has a business ID independent of its rental lot.

## Compatibility

The original salon is the `nails` business on the `salon` lot. Older versions still pass through their existing migrations and validation. The current salon simulation uses its flat state in memory, and the [save code](../../src/storage/progress.ts) converts between that state and the stored records. This keeps the migration separate from [running multiple stores](https://github.com/KimmNT/elan/issues/4), which will need to advance every team while advancing the owner’s needs only once.
