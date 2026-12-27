# Home and the daily clock · design · December 23, 2026

Step 1 of three agreed with the owner on December 23: **home and daily clock**, then **Stamina**, then **gym and Strength** ([decisions](../../stores-town.md#home-and-the-daily-clock)). This step builds no stats; it gives Stamina a bed and a bedtime to work from. Revised after Codex's first review (eight blockers, each answered below).

## Why

Today a day is the salon's shift (09:00 to 17:00, two real minutes) and the next day starts when the player presses **Open day** in the closing report. There is no evening, no morning and no home, so nothing can refill a Stamina stat and the town after closing is frozen at 17:00. The owner wants the day to belong to the owner, not only to the salon: wake at home, work, explore town in the evening, go home to sleep.

## Goals

- The owner wakes at **07:00** at home. The salon opens at **09:00** wherever the owner is, as the salon already does while the owner is out.
- After the salon closes the clock keeps running until **00:00**. The player walks home and goes to bed; bed starts the next day.
- At 23:30 a warning shows; at 00:00 the owner is taken home to bed wherever they are.
- An apartment on the street with a **bed**, a **sofa** and a **wardrobe**.

## Non-goals

- Stamina, Strength and the gym (steps 2 and 3). This step only records when the owner went to bed.
- Home furnishings from the Décor store (later).
- Changing how a shift plays between 09:00 and 17:00.

## Anti-goals

- Losing a closing report, a bill, a guest's payment or a loan to the new night.
- Starting a day twice, or charging bills twice, when two pages are open or a page reloads mid-transition.
- A day 1 that no longer opens on Lily's welcome in the salon.
- A camera that leaves the salon while playing in the salon (AGENTS.md).

## Approaches

**Where home is.**

1. **A townhouse at the west end** (chosen). One more building west of Décor, at x = −37. A real walk home, and it keeps the three shops for rent available for future expansion.
2. **A flat above élan**, shophouse style. No walk, which loses the evening walk home the owner asked for.
3. **One of the shops for rent.** Those lots are reserved for possible expansion.

**How the day starts.**

1. **Bed starts the day** (chosen): sleeping closes the old day and resets it into a `morning` phase; the salon opens at 09:00.
2. **Keep Open day beside the bed**: two ways to start a day, which makes the home optional and Stamina easy to skip.

## The day as states

| Phase | Clock | Guests | How it ends |
|---|---|---|---|
| `morning` (new) | 07:00 to 09:00 | none: `arrived` 0, no guests, empty till | at 09:00, `open()` creates guest slot 0 exactly once |
| `open` | 09:00 to 17:00 | as today | 17:00 or Close early, as today |
| `closing` | stop time onwards | as today | as today, or the midnight close |
| `closed` | to 00:00 | none | bed or midnight |

**Split day reset from opening** (Codex 1). Today `nextDay()` resets the day and creates the first guest in one go, and `resumeShift()` creates a guest whenever `arrived` is 0. They become:

- `resetDay()`: calendar, forecast, clear the day's counters, save the new roster (`dayOrder(day)`, `rosterFrom` 0), set `phase: 'morning'`, `morning: 0`. No guest and **no bills**.
- `open()`: `phase: 'open'`, `elapsed: 0`, then the first `arrive()`. Called once, when the morning clock reaches 09:00.
- **Bills have one owner** (Codex round 2): a pure `endDay(state)` stage that settles bills (taking the loans needed when `sleep()` calls it) and finalizes the report. Both `sleep()` and `nextDay()` call it exactly once, then `resetDay()`.
- `nextDay()` stays for tests and older callers: `endDay()`, `resetDay()`, then `open()` at once.
- `resumeShift()` creates the first guest only in phase `open` with `arrived` 0 (a new game), never in `morning`.
- Save validation accepts `arrived` 0 only in `morning` (with no guests, empty till, no receipts), and accepts version 13.

## One clock

`clockMinutes(s)` in a new `src/game/clock.ts` is the only clock: the salon's HUD (`src/main.ts`), the salon's light (`src/world/scene.ts`), the town header and street light (`src/town/visit.ts`) all read it (Codex 2).

- `morning`: 07:00 + `morning` seconds × 3.5 game minutes. About 34 s for two hours.
- `open`: 09:00 + 480 × `elapsed` / `duration`, as today.
- `closing` and `closed`: `stoppedAt` + `afterHours` seconds × 3.5, capped at 00:00. 17:00 to midnight takes 2 real minutes.
- New fields (save version 13): `morning`, `stoppedAt` (the clock minute arrivals stopped), `afterHours`, `bedtime` (minute the owner last went to bed, for Stamina), and `report` (below). Version 12 saves load with `morning` 0, `afterHours` 0, `bedtime` 1320 (22:00) and `stoppedAt` 1020 (17:00) for a closing or closed save, so a closed save loads at 17:00.
- **The off-hours clock advances even when nothing else does** (Codex 2): `advance()` currently stops in `closing`/`closed` when no staff job runs. The new loop splits each step at 09:00 and 00:00, moves the morning or after-hours clock first and then the existing work, and marks autosave.
- A store's catalog or menu still pauses the clock, as today. Day 1's first indoor welcome pause for Lily is unchanged and separate.
- The street light follows the clock: dawn 07:00 to 09:00, day, dusk from about 15:20 as today, night after 17:00. Closing early at 11:00 keeps daylight until the clock reaches dusk.
- Hunger and thirst fall at **half** their shift rate in the morning and after hours (`tests/needs.test.mjs` changes from "no drain off-hours" to half rate).

## Midnight close (Codex 3)

Only the saved clock reaching 00:00 forces a close; the bed never does (Codex round 2). At 00:00 the salon must reach `closed` before anything is settled. `closeForNight()` in the salon, in this order, with no reseating, working on the staged copy (below) through no-save variants of completing a set and checking out:

1. Every staff job in progress completes at once at staff quality, and its guest joins the till.
2. Every guest at the till pays in queue order, as a cashier would take it (receipts, history, reputation, cash).
3. Every guest still at a desk without a set in progress, on the bench or at the door leaves unserved and counts as missed.
4. Pending chores stay as tomorrow's dirt and dry plant, as for a salon with no cleaner.
5. `phase: 'closed'`.

A set the owner is painting at their own desk holds the clock at 23:59 until the paint screen closes, then the close runs. Tests: one desk with a seated guest and a bench guest; cashier absent with two at the till; cleaner present with a checkout that makes dirt; reload at 00:00.

## The report survives the night (Codex 4)

- When the salon closes, and again after the midnight close, the salon stores `report`: a snapshot of the day (day number, receipts and their totals, served by staff, missed, declined, swaps, purchases, bills due, loan) with `unread: true`.
- The report panel renders from that snapshot, not from live state. At sleep, `endDay()` **finalizes** it with the actual purchases (including spending in town after the report was read), the bills paid and any loan, before the reset clears the day.
- Read status (Codex round 2): a snapshot that comes out the same as the stored one keeps its read status; one that changed (new purchases, payments at the midnight close) becomes unread again. A loan taken at bedtime is always unread and also shows as a waking note, even if the report itself was read. Tests: read the report, spend in town, sleep (finalized and unread); close, read, sleep with nothing new (stays read); a bedtime loan after a read report (note shows).
- An unread report opens on the next salon visit or at waking ("Yesterday at élan"), whichever comes first, then `unread: false`. The town's `report` URL flag goes; the town reads `report.unread`, so every day of a long town session behaves the same.

## Bed and midnight, one transaction (Codex 5)

- `Salon.sleep()` is the only way a day ends once this ships. It works on a **staged copy** of the state: `closeForNight()` if the saved clock is at 00:00, then `endDay()` (bills, loan, report), `bedtime`, `resetDay()`; then **one** storage write. Only if that write succeeds does the staged copy replace the live state; if it fails, both the save and the live state are exactly as before. The existing `borrow`, `complete` and `checkout` save on their own and `complete` reseats, so the transaction uses no-save inner versions of them. Tests: one storage write per sleep; a failing write leaves storage bytes and in-memory state unchanged; 100 coins with 32 due leaves 68, and exactly 32 due succeeds.
- **The bed works only when élan is `closed`** (Codex round 2). It refuses in `morning` ("You've just woken up"), `open` and `closing` ("élan is still open"). Close early with a guest at the desk or a set in progress and the bed still waits; only midnight forces the close.
- **Ownership check** (Codex round 2): `playHere` (`src/ui/elsewhere.ts`) also returns `stillHere()`, a synchronous read of `elan.active` against the page's own claim. Walks and fades are only animation; when one completes the page requires `stillHere()`, the same day, and unchanged save bytes before calling `sleep()`, and checks `stillHere()` again before navigating. On any mismatch it cancels; it shows the takeover notice only when the claim was lost. Test: another page claims `elan.active` without writing a save and before the storage event arrives; the first page neither pays nor navigates.
- **A failed write is not a takeover** (Codex round 3): the shared store also refuses on a plain storage error. The "élan is open in another tab" notice is only for a lost claim (`stillHere()` false). On a local write failure, of the cutoff or of the sleep, the page keeps the day as it was, shows "élan couldn't save. Your day is safe." with **Retry**, and Retry repeats the failed step after checking ownership, day and freshness again. Tests, with no second tab: the cutoff write fails, then Retry succeeds; the sleep write fails, then Retry succeeds; each settles exactly once.
- `nextDay()` keeps refusing a shortfall until the player borrows by hand, as `tests/salon.test.mjs` expects; only `sleep()` takes loans automatically.
- Waking opens the town as an owner trip with an explicit home spawn (`town.html?from=salon&at=home&wake`), inside the apartment by the bed. Plain `town.html` stays the demo.
- **Bills short of cash** (owner confirmed December 23): bed takes the loans needed automatically, after the salon has closed, and the morning's report shows the loan.
- **The closing report** loses **Open day**; it says "Walk home and go to bed to start day {n}", keeps **Bills** and **Stay in salon**, and adds **Walk outside**.
- Tests: takeover mid-walk cancels; reload at midnight runs the bed once; a failed save changes nothing; no double loan, bill or day.

## Midnight in town (Codex 6)

- 23:30: a warning on every page: "It's getting late. Head home before midnight."
- **The cutoff is saved at once** (Codex round 2): when the clock reaches 00:00 the salon writes the save immediately (not at the next once-a-second autosave), separately from the sleep transaction. From then on every action is frozen on both pages, and any page that loads a save at 00:00 that has not slept resumes the bedtime sequence. If that write fails, the page does not start the walk and offers Retry (below) unless the claim was lost. Test: reload on the first frame of the walk lands at 00:00 with actions frozen.
- 00:00 in town: close the bag, menus, talk and any place card, leave the Illustrated or 3D map for Walk, clear the selection, and walk the owner home. Input and blur cannot cancel it. A reload during the walk starts the walk again (the clock is still 00:00 and the day not slept).
- 00:00 in the salon page or a store: close any panel, fade "Time for bed", run the transaction, then open the waking URL.
- The pavement, routes and camera bounds extend west for the townhouse: pavement to −39, `townHalf` 35 → 41 (`src/town/camera.ts`, `src/town/paths.ts`).

## Morning

- The owner wakes in the apartment; the header shows the clock and "élan opens at 09:00".
- At 09:00 the salon opens wherever the owner is; the open-without-you rules apply.
- Loading the salon page in the morning shows élan before opening: no guests, the clock running, the door to town open. Tests: reload at 08:59 in both pages and cross 09:00; one first guest only.

## Shop hours (owner confirmed December 23)

- Nail supply, Fashion and Décor: **09:00 to 17:00**. Restaurant and café: **07:00 to 22:00**. Home: always.
- A closed door says "Closed · opens at {time}" and does not open. Someone already inside when closing time passes can finish what is open (a catalog or menu pauses the clock anyway); once they step out, the door stays shut.
- The salon computer's catalog stays open at any hour, as today.

## The apartment and the wardrobe (Codex 7)

- A narrow townhouse west of Décor with its own door, a "Home" sign and a map pin; fast travel includes it.
- Inside, a `home` room in `src/town/interior.ts` with no host: bed, sofa, wardrobe, lamp, rug.
- **Bed:** sleep. **Sofa:** sit; no effect until Stamina. **Wardrobe:** opens the existing wardrobe in a frame, as stores open their catalog.
- Outfits change **only at home** and in the first-time creator: the salon's Esc menu loses Wardrobe, and both Fashion catalogs (salon computer and Fashion store) keep preview and buy but lose **Wear now**.

## Saves

Version 13 with the fields above. Old saves keep their guests, bills and history; a save mid-shift loads unchanged; a closed save loads at 17:00 with its report built from the save.

## Checks

- Tests: everything named above, plus new game and day 1 unchanged; version 12 saves in `open`, `closing`, `closed` and an ownerless (no look yet) save; `nextDay()` still opens at 09:00 with one first guest.
- Live: walk home and sleep; wake and walk to élan before 09:00; stay out past 23:30 in the 3D map and see the walk home; close early and keep daylight; a closed shop door; town and apartment at 60 fps; the landing page entry at 390 and 1280.

## Left to the builder

The apartment's look, the warning's styling, the dawn light curve and the midnight route.
