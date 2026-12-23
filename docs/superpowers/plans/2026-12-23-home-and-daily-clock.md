# Home and the Daily Clock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the owner a day of their own: wake at home at 07:00, the salon opens at 09:00, the clock runs on to midnight, and going to bed (or midnight) starts the next day.

**Architecture:** A pure clock module derives the time of day from the save. The `Salon` gains a `morning` phase, splits day reset (`resetDay`) from opening (`open`), gives bills one owner (`endDay`), and ends a day only through a staged, single-write `sleep()`. The salon page and the town read the same clock; the town gains a townhouse, a home room, shop hours and an uncancellable midnight walk.

**Tech Stack:** TypeScript, Vite, Three.js, `node --test` with `--experimental-transform-types`.

**Spec:** [docs/superpowers/specs/2026-12-23-home-and-daily-clock-design.md](../specs/2026-12-23-home-and-daily-clock-design.md)

## Global Constraints

- Clock minutes: wake **420** (07:00), open **540** (09:00), shift end **1020** (17:00), warning **1410** (23:30), midnight **1440**. Off-hours rate **3.5** game minutes per real second; the shift stays 480 minutes over `balance.duration` (120 s).
- Save **version 13**. Version 12 saves load with `morning: 0`, `afterHours: 0`, `bedtime: 1320`, `stoppedAt: 1020` (closing or closed), and `report: null` when open or closing but an unread `reportOf(state)` when closed; nothing else changes.
- Hunger and thirst fall at **half** their shift rate in `morning`, `closing` and `closed`.
- Shop hours: Nail supply, Fashion, Décor **09:00–17:00**; restaurant and café **07:00–22:00**; home always; the salon computer always.
- Bedtime loans: `sleep()` takes the loans needed automatically; `nextDay()` still refuses a shortfall (`tests/salon.test.mjs:579-582`).
- Player text in English with Vietnamese entries in `src/i18n/vi.ts`; icons over labels in the HUD; "élan" in text, `elan` in identifiers; customer names in English; the playable camera stays inside the salon on the salon page.
- The owner's rule: Codex (`t5q`) reviews the whole diff before the commit and push. One commit at the end (as in the previous plan's ruling).
- No local test runs beyond `npm test` and the single test files named here (the owner asked for `npm test` this session).

## Review Focus

- Two pages open at midnight (salon in one tab, town in another): exactly one sleep, one settlement, the other page shows the takeover notice (Task 4 test with a delayed storage event).
- A long frame across 09:00 or 00:00 (a tab woken from sleep with `dt` of minutes): the morning opens once and the clock stops at 00:00 (Task 2 test, `tick(600)`).
- Close early at 10:00, then leave the town page open until midnight with nobody in the salon: the clock still reaches 00:00 and the cutoff saves (Task 2 test).
- A save loaded at 00:00 that has not slept, on either page: actions frozen and the bedtime sequence resumes (Task 3 test for the state, Task 5/6 live checks for the pages).
- A version 12 save in each phase, including one with no owner look yet: loads with the defaults and plays on (Task 1 test).

---

### Task 1: The clock and the version 13 save

**Files:**
- Create: `src/game/clock.ts`
- Modify: `src/game/api.ts` (State: `phase`, new fields, `DayReport`), `src/storage/progress.ts` (version 13, validation, defaults), `src/game/salon.ts` (`fresh()` fields)
- Test: `tests/clock.test.mjs` (new)

**Interfaces:**
- Produces: in `clock.ts`: `export const wake = 420, opens = 540, shiftEnd = 1020, warning = 1410, midnight = 1440, offRate = 3.5`; `export function clockMinutes(s: Pick<State,'phase'|'morning'|'elapsed'|'duration'|'stoppedAt'|'afterHours'>): number` (unfloored); `export function clockText(minutes: number): string` ("07:05"); `export function atMidnight(s): boolean` (`phase !== 'morning' && phase !== 'open' && clockMinutes(s) >= midnight`).
- Produces: `State.phase: 'morning' | 'open' | 'closing' | 'closed'`; `State.morning: number`, `stoppedAt: number`, `afterHours: number`, `bedtime: number`, `report: DayReport | null`.
- Produces: `type DayReport = { day: number; receipts: Bill[]; missed: number; declined: number; substitutes: State['substitutes']; spent: number; restockSpent: number; restockOrders: number; cleanliness: number; display: State['display']; billsDue: number; billsPaid: number; loan: number; debt: number; level: number; reputation: number; unread: boolean; loanUnread: boolean }` (`Substitute` is inline at `api.ts:122`, so reference it through `State`). It holds everything `src/ui/panels.ts:162-180` renders, so the report survives the reset.
- Produces: `export function reportOf(s: State): DayReport` in `clock.ts`'s neighbour `src/game/report.ts` (pure; `unread: true`, `loanUnread: false`, `billsPaid: 0`, `loan: 0`), used by the load migration and Task 3.

- [ ] **Step 1: Write the failing tests** in `tests/clock.test.mjs`:
  - `clock minutes in each part of the day`: morning 0 → 420; morning 120/3.5 s → 540; open elapsed 0 → 540, elapsed 60 of 120 → 780; closing with `stoppedAt` 1020, afterHours 0 → 1020; afterHours 60 → 1230; afterHours 1000 → 1440 (capped); `clockText(1230.9) === '20:30'`.
  - `close early at 11:00 keeps the after-hours clock from 11:00`: closing with `stoppedAt` 660, afterHours 10 → 695.
  - `version 12 saves load with the new day fields`: build a v12 save with a ticking `Salon` (open, closing via `closeEarly`, closed via ticking, and one with `look: null`), rewrite its `version` to 12 and delete the five new fields; reload: `morning 0`, `afterHours 0`, `bedtime 1320`, `report null` for open and closing (the closed fixture is the next test), `stoppedAt` 1020 for closing/closed; same day, cash and guests.
  - `a damaged report is dropped without losing the salon`: a v13 save whose `report.receipts` is `[null]` (and one with `substitutes: [null]`) loads with `report: null` (rebuilt from the save when closed), the same day and cash, and opening the report panel's data path (`reportOf`) does not throw.
  - `a morning save with no arrivals loads and stays empty; arrived 0 is refused outside the morning`: `phase: 'morning', arrived: 0, elapsed: 0, guests: [], till: [], receipts: []` loads **and the constructed `Salon` has no guests** (the constructor must not seat one); the same with `phase: 'open'` loads as a fresh game (refused).
  - `a closed version 12 save gets its report on load`: the closed v12 fixture loads with `report.day` = its day, `report.receipts` = its receipts, `unread: true`.
- [ ] **Step 2: Run** `node --test tests/clock.test.mjs` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `clock.ts` and `report.ts`; add the State fields and `DayReport`; `fresh()` sets `morning: 0, stoppedAt: 1020, afterHours: 0, bedtime: 1320, report: null`; `persist` writes version 13; `load` accepts 9–13 and fills the defaults for ≤12 (`stoppedAt` 1020 unless open; a closed save gets `report: reportOf(state)`); `valid()` accepts `'morning'`, allows `arrived === 0` only in `morning` with `elapsed === 0` and empty `guests`, `till` and `receipts`, and checks the new fields (finite, `0 ≤ stoppedAt ≤ 1440`, `report` null or an object whose `receipts` all pass the existing `bill()` check and `substitutes` the swap check from `validSubstitutes` (`src/storage/progress.ts:57,98`), numbers finite, `unread`/`loanUnread` booleans). A report that fails these checks does **not** fail `valid()`: `load` replaces it with `null` (or `reportOf(state)` when closed) and keeps the salon. **Move the `resumeShift()` guard here**: it arrives only when `phase === 'open' && !arrived`.
- [ ] **Step 4: Update the eight current-version assertions pinned to 12** (`grep -n "version: 12\|version, 12" tests/*.mjs`: wardrobe, requests, team, restock, salon, storage) to 13.
- [ ] **Step 5: Run** `node --test tests/clock.test.mjs`, `npm test` and `npx tsc --noEmit --pretty false` — Expected: PASS, tsc 0.

### Task 2: Morning, opening and the off-hours clock

**Files:**
- Modify: `src/game/salon.ts` (`resumeShift`, `advance`, `tick`, `stopArrivals`, `nextDay`, new `resetDay`/`open`/`endDay`), `src/content/food.ts` only if the rates live there
- Test: `tests/clock.test.mjs`, `tests/needs.test.mjs:26-42`

**Interfaces:**
- Consumes: Task 1 clock and fields.
- Produces: `private resetDay(): void` (calendar, forecast, counters, `roster: dayOrder(day)`, `rosterFrom: 0`, `phase: 'morning'`, `morning: 0`, `elapsed: 0`, `arrived: 0`, `afterHours: 0`; no guest, no bills; `elapsed` must be 0 before saving, or `elapsed > nextArrival` refuses the save on reload); `private open(): void` (`phase: 'open'`, `elapsed: 0`, first `arrive()`); `private endDay(loans: boolean): boolean` (settle bills via `settleDay`, borrowing first while `loans` and short; finalize `report`; false when short and `!loans`); `nextDay()` = `endDay(false)` → `resetDay()` → `open()`.
- Produces: `stopArrivals()` sets `stoppedAt = clockMinutes(s)` (floored) before changing phase.

- [ ] **Step 1: Write the failing tests** in `tests/clock.test.mjs`:
  - `the morning opens at 09:00 with one first guest`: a salon in `morning` (a saved fixture; `sleep` is Task 3); `tick(10)` → still morning, no guests; `tick(25)` (crossing 09:00 by a few seconds) → `phase 'open'`, exactly one guest, `arrived 1`; reload at morning 34 s (08:59) and `tick(1)` → one guest.
  - `one long frame from the morning runs the whole day to midnight`: from `morning`, `tick(100000)` → the leftover time flows morning → open → closing → closed, `clockMinutes` 1440, `stoppedAt` 1020, and the after-hours seconds are counted once (afterHours equals 420 / 3.5) even with a technician working through closing.
  - `the after-hours clock runs while closing and closed, even with nothing to do, and stops at midnight`: `closeEarly()` at 10:00 with no guests (`stoppedAt` 600); `tick(1)` → afterHours 1; `tick(5000)` → `clockMinutes` 1440 and `atMidnight` true; the save on disk shows afterHours at the cap (cutoff saved in the same tick).
  - `nextDay still opens at 09:00 with one first guest and still refuses a shortfall`: existing day-2 expectations hold (no new assertions beyond `phase 'open'` and one guest).
  - In `tests/needs.test.mjs`, replace "and not after closing" with `hunger and thirst fall at half rate after closing`: after `closeEarly()`, `tick(30)` lowers hunger by `hungerRate/2 * 30` and thirst by `thirstRate/2 * 30` (allow the `near` tolerance).
- [ ] **Step 2: Run** `node --test tests/clock.test.mjs tests/needs.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement.** `advance()` becomes one loop over the whole remaining `dt`: in `morning` move the morning clock up to 09:00 and call `open()` once there; in `open` run today's shift loop; once arrivals stop, every step adds its `dt` to `afterHours` exactly once (whether or not staff work in the same step) and the old `break` on idle/closed no longer drops the rest of `dt`; stop at 00:00 and set `autosave = 1`. Off-hours seconds drain hunger and thirst at half rate. `tick()` must not return early on `closed` (it currently relies on `advance`'s loop; keep the Lily day-1 welcome guard as is). `resumeShift()` arrives only when `phase === 'open' && !arrived`.
- [ ] **Step 4: Run** `node --test tests/clock.test.mjs tests/needs.test.mjs`, then `npm test` — Expected: PASS; all existing tests still pass.

### Task 3: Midnight close, the report snapshot and `sleep()`

**Files:**
- Modify: `src/game/salon.ts`, `src/game/api.ts` (`SalonGame`: `sleep`, `canSleep`, `bedtimeDue`, `unsaved`)
- Test: `tests/sleep.test.mjs` (new)

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: `canSleep(): 'ok' | 'morning' | 'open'` (`'open'` for open and closing); `get bedtimeDue(): boolean` (= `atMidnight(state)`); `sleep(): 'slept' | 'refused' | 'unsaved'`; `get unsaved(): boolean` (the last persist failed); `private closeForNight(): void`; `private snapshot(): DayReport`.
- `sleep()` algorithm (the transaction the spec fixes):

```ts
sleep() {
  if (this.canSleep() !== 'ok' && !this.bedtimeDue) return 'refused'
  const live = this.state
  this.state = structuredClone(live) // every operation below works on the staged copy
  this.advancing = true              // save() only flags autosave while advancing
  this.night = true                  // seatWaiting() does nothing during the night close
  let saved = false
  try {
    if (this.bedtimeDue && this.state.phase !== 'closed') this.closeForNight()
    this.state.bedtime = Math.min(midnight, Math.floor(clockMinutes(this.state)))
    if (!this.endDay(true)) return 'refused'
    this.resetDay()
    saved = persist(this.store, this.state)
    this.lastSave = saved
    return saved ? 'slept' : 'unsaved'
  } finally {
    this.advancing = false
    this.night = false
    if (saved) this.autosave = 0
    else this.state = live           // any failure or throw publishes nothing
  }
}
```

The live object is never mutated: a caller holding `game.state` from before still sees today. `lastSave` backs `get unsaved()` and is also set by `save()`.

- `closeForNight()` order: complete every staff job at its staff quality; check out the till in queue order; remove every other guest as missed; leave dirt and the dry plant; `phase = 'closed'`.
- `snapshot()` is `reportOf(state)`. Read status carries over only when the stored report is for **the same day**; a new day's report always starts unread. Within the same day it compares **player-visible activity only**: receipts, missed, declined, substitutes, spent, restock totals, cleanliness and display. Routine settlement fields (`billsPaid`, `debt`, `level`, `reputation`) do not reopen a read report. Write it in `checkClosed()` when the phase becomes `closed` and in `endDay()` (finalized with `billsPaid`, `loan`, `debt`); a loan sets `loanUnread: true` on its own.

- [ ] **Step 1: Write the failing tests** in `tests/sleep.test.mjs`:
  - `the bed refuses in the morning, while open and while finishing up`: `canSleep()` is `'open'` while open and after `closeEarly()` with a guest at the desk; `sleep()` returns `'refused'` and the save bytes are unchanged.
  - `sleep starts the next day in the morning with the bills paid once`: closed salon, 100 cash, bills 32 → after `sleep()`: day + 1, `phase 'morning'`, cash 68, `bedtime` equals the clock minute, `report.day` is the old day; and with exactly 32 cash → `'slept'`, cash 0.
  - `one storage write per sleep, and a failed write changes nothing`: wrap the store to count `setItem`; `sleep()` → count 1. A store whose `setItem` throws: hold `const held = game.state` first; `sleep()` → `'unsaved'`, `game.unsaved` true, `game.state` deep-equals the state before, **`held` still shows the old day and cash**, stored bytes unchanged; then make it work and `sleep()` → `'slept'`, cash debited once.
  - `a real sleep round-trips through a reload`: close at elapsed 120 (17:00), `sleep()`, then load a new `Salon` from the same store → `phase 'morning'`, `arrived 0`, `elapsed 0`, no guests (the save was accepted, not replaced by a fresh game).
  - `a bedtime shortfall takes the loans needed and shows them`: short closed salon → `'slept'`, `report.loan > 0`, `report.loanUnread`, debt up.
  - `midnight closes the whole salon in order`: one desk, a greeter, no technician, a guest seated and one on the bench at 23:59 with `closing`; `tick` to 00:00, `sleep()` → both counted missed, `phase 'morning'`; with no cashier and two guests at the till → both receipts in the report and cash up by both bills; with a cleaner and a checkout that makes dirt → `slept`, dirt carried into the new day.
  - `report read status`: close, mark `report.unread = false` through the game's `readReport()` (add `readReport(): void` to the Interfaces), sleep with nothing new (bills paid normally) → old day's report still `unread: false`; two days in a row each closed early with one missed door guest and nothing else → day 2's report is `unread: true` after day 1's was read; close, read, `buySupply` in the evening, sleep → `unread: true` with the new `spent`; a bedtime loan after a read report → `loanUnread: true`.
  - `reload at midnight runs the bed once`: tick to 00:00, reload a new `Salon` from the store → `bedtimeDue` true; `sleep()` once → `'slept'`; a second `sleep()` → `'refused'`.
- [ ] **Step 2: Run** `node --test tests/sleep.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement** as above. `seatWaiting()` returns at once while `this.night`. `readReport()` sets `report.unread = false` and `report.loanUnread = false` and saves.
- [ ] **Step 4: Run** `node --test tests/sleep.test.mjs`, then `npm test` — Expected: PASS.

### Task 4: Ownership and Retry for the bedtime commit

**Files:**
- Modify: `src/ui/elsewhere.ts` (`playHere` returns `{ stillHere(): boolean }`)
- Create: `src/ui/bedtime.ts`
- Test: `tests/bedtime.test.mjs` (new)

**Interfaces:**
- Produces: `playHere(onLost): { stillHere(): boolean }` (synchronous `localStorage.getItem('elan.active') === id`; `true` when storage is unavailable, as today's early return).
- Produces: `type Bedtime = 'slept' | 'lost' | 'stale' | 'unsaved' | 'refused'` and `commitSleep(game: SalonGame, check: { stillHere(): boolean; day: number; stale(): boolean }): Bedtime` in `bedtime.ts`: `'lost'` only when `!stillHere()` (takeover notice); `'stale'` when the save changed or the day differs while the claim is valid (the page refreshes from the save and cancels the sequence, no notice, no Retry); `'unsaved'` when `sleep()` returned `'unsaved'` (Retry); otherwise `sleep()`'s result. Pages navigate only on `'slept'` and only if `stillHere()` is still true.
- Produces: `cutoff(game, check): 'ready' | 'lost' | 'stale' | 'unsaved'` in `bedtime.ts`: the gate before any walk or fade. `'ready'` only when `bedtimeDue`, the cutoff is on disk (`!game.unsaved`, else it retries `game.save()` once) and the claim, day and freshness checks pass. Pages start the walk or fade only on `'ready'`; Retry calls `cutoff` again, then `commitSleep` after the animation.
- Forced sleep at midnight calls `commitSleep` directly after the walk or fade, never the bed's `canSleep` path (with a guest still at the desk `canSleep` says `'open'`, but `sleep()` accepts `bedtimeDue`).

- [ ] **Step 1: Write the failing tests** in `tests/bedtime.test.mjs` with a fake `localStorage` **and** `addEventListener`/`removeEventListener` stubs on `globalThis` (`playHere` registers a storage listener at `src/ui/elsewhere.ts:38`), so the delayed-event case reaches `commitSleep`:
  - `another page's claim stops the commit before the storage event`: `const here = playHere(() => {})`; set `elan.active` to another id without dispatching an event and without touching the save; `commitSleep(...)` → `'lost'`; the save bytes and cash unchanged.
  - `a local write failure is not a takeover and Retry settles once`: a store that throws once; `commitSleep` → `'unsaved'`; again → `'slept'`; bills charged once.
  - `a cutoff write that fails holds the walk and can be retried`: tick to 00:00 with a throwing store → `cutoff(...)` is `'unsaved'`; restore the store → `cutoff(...)` is `'ready'` and the stored afterHours is at the cap.
  - `a changed save with a valid claim cancels without a takeover`: another writer changes the save bytes → `cutoff` and `commitSleep` return `'stale'`, nothing paid.
  - `midnight sleep works with a guest still at the desk`: closing at 00:00 with a seated guest → `canSleep()` `'open'`, `cutoff` `'ready'`, `commitSleep` `'slept'`.
- [ ] **Step 2: Run** `node --test tests/bedtime.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test tests/bedtime.test.mjs`, then `npm test` — Expected: PASS.

### Task 5: The salon page

**Files:**
- Modify: `src/main.ts` (HUD clock, morning view, 23:30 warning, midnight fade, report from snapshot, Retry dialog), `src/world/scene.ts:822-831` (light from the clock), `src/ui/panels.ts:154-182` (report renders a `DayReport`; actions), `src/ui/panels.ts:272` (Esc menu loses Wardrobe), `src/ui/wardrobe.ts:168-170` (no Wear now), `src/i18n/vi.ts`

**Interfaces:**
- Consumes: `clockMinutes`, `clockText`, `warning`, `midnight` (Task 1); `canSleep`, `bedtimeDue`, `unsaved`, `readReport`, `report` (Task 3); `commitSleep`, `stillHere` (Task 4).
- `World.update(dt, paused, minutes: number, closed: boolean)` takes clock minutes instead of a 0–1 shift progress; light: dawn 420→540 rising, day, the existing dusk curve from 920 (15:20) to 1020, night after.

- [ ] **Step 1:** HUD: clock from `clockText(clockMinutes(s))`; hours line: morning "Opens at 09:00", open "Open until 17:00", closing "Finishing visits", closed "After hours". Sun/moon icon by `minutes >= 960 || minutes < 450`.
- [ ] **Step 2:** Report: `report()` renders `game.state.report` (fall back to a live snapshot only while today's report has not been written); actions `['Stay in salon', back]`, `['Bills', finances]`, `['Walk outside', …, 'primary']`, and the line "Walk home and go to bed to start day {n}". Opening it calls `readReport()`. On load, an unread report (or `loanUnread`) opens once; a bedtime loan adds "élan took a loan of {n} coins last night to pay the bills."
- [ ] **Step 3:** Morning view: no guests, door open, no evening fade. Midnight: at `minutes >= 1410` show the warning once per day ("It's getting late. Head home before midnight."); when `bedtimeDue`, close panels, freeze input, run `cutoff`; only on `'ready'` fade "Time for bed", then `commitSleep`; on `'slept'` and `stillHere()` go to `./town.html?from=salon&at=home&wake`; `'unsaved'` shows "élan couldn't save. Your day is safe." with Retry (repeating the step that failed); `'stale'` reloads from the save; `'lost'` leaves the takeover notice. The salon's caller is `src/main.ts:251`. A set being painted holds this until the paint screen closes (the clock is already paused while painting).
- [ ] **Step 4:** Esc menu without Wardrobe; Fashion catalog: an owned piece shows "Owned" (disabled) instead of "Wear now"; buying no longer equips.
- [ ] **Step 5:** `npx tsc --noEmit --pretty false` and `npm test` — Expected: tsc 0, PASS. Live (Playwright MCP, seeded saves from `index.html`): a morning salon at 08:50 opens at 09:00 with one guest; close early and the light stays day; a 23:29 seed shows the warning and at 00:00 fades and lands at the waking URL; the report after a loan shows the note.

### Task 6: The town: home, shop hours and midnight

**Files:**
- Modify: `src/town/street.ts` (`places.home` at x −37 and its building), `src/town/paths.ts` (`streetEnd` 39, routes), `src/town/camera.ts` (`townHalf` 41), `src/town/interior.ts` (`Room` gains `'home'`; spots `'bed' | 'sofa' | 'wardrobe'`; no keeper), `src/town/main.ts` (trip from the clock, `report.unread` instead of the `report` URL flag, wake spawn, shop hours, midnight walk, bed, wardrobe frame), `src/town/visit.ts` (`clock()` and `dusk()` from `clockMinutes`), `src/town/map.ts` (clear selection and views on demand), new `src/content/hours.ts`, `src/i18n/vi.ts`
- Create: `src/town/wardrobe.ts` + `wardrobe.html` (frame page opening `dressOwner`, like `store.ts`); add it to the Vite inputs
- Test: `tests/hours.test.mjs` (new)

**Interfaces:**
- Produces: `export const hours: Record<Room | 'home', [number, number] | null>` and `export function isOpen(room, minutes: number): boolean` in `src/content/hours.ts` (`null` = always open; supply/fashion/decor `[540, 1020]`, restaurant/cafe `[420, 1320]`).
- Consumes: Tasks 1–4.

- [ ] **Step 1: Write the failing test** `tests/hours.test.mjs`: supply closed at 539 and 1020, open at 540 and 1019; café open at 420 and 1319, closed at 1320; home open at 0 and 1439.
- [ ] **Step 2: Run** `node --test tests/hours.test.mjs` — Expected: FAIL. Then implement `hours.ts` and run again — Expected: PASS.
- [ ] **Step 3:** Street and room: the townhouse with a "Home" sign and pin; pavement, routes and camera reach it; the `home` room with bed, sofa, wardrobe, lamp and rug. Bed prompt: `canSleep()` `'open'` → "élan is still open", `'morning'` → "You've just woken up", `'ok'` → "Go to bed" → `commitSleep` → waking reload. Sofa: sit. Wardrobe: opens the frame.
- [ ] **Step 4:** Shop hours: a closed door shows "Closed · opens at {time}" and does not open; inside past closing the open catalog or menu finishes, then the door stays shut.
- [ ] **Step 5:** Midnight in town: at 1410 the warning; at `bedtimeDue` run `cutoff` first (walk only on `'ready'`). On the street: close the bag, menus, talk and place card, switch to Walk, clear the selection, lock input and blur handling, walk to `home`, then `commitSleep` directly (not the bed's `canSleep` path). **Inside a store or the restaurant/café:** the street walk cannot run while a room is active (`src/town/map.ts:174-190`), so fade "Time for bed" there and `commitSleep`. **Already at home:** `commitSleep` at once. A reload at 00:00 restarts the sequence. Wake URL `?from=salon&at=home&wake` spawns inside the home room by the bed, then drops `wake` from the URL.
- [ ] **Step 6:** Waking and the morning header: at waking, an unread report or a bedtime loan opens "Yesterday at élan" (rendered from `report` with the salon's report panel content) once, then `readReport()`; the town no longer uses the `report` URL flag (`trip.reportDue` reads `report.unread` for the current day). `src/town/visit.ts` status in `morning`: "élan opens at 09:00 · {time}"; the header clock and `dusk()` come from `clockMinutes`. Replace `tests/town-store.test.mjs:189-199,226-231` (URL/pending assumptions) with saved-unread cases: a report due in town survives a reload; sleeping at home with a bedtime loan shows "Yesterday at élan" and the loan note at waking without visiting the salon.
- [ ] **Step 7: Demo lighting:** the town demo's `World.update` callers at `src/town/main.ts:355,359,366` pass clock minutes (today they pass 0.1 and 0.98 shift progress): day ≈ 780 (13:00) and dusk ≈ 1080 (18:00). Check both demo lighting modes live.
- [ ] **Step 7b: Build gates:** add `home` to the stops in `src/town/walk.ts:8` and to `actionLabels` in `src/town/main.ts:298` (every `Record<Place, …>`).
- [ ] **Step 8:** `npx tsc --noEmit --pretty false`, `npm test` — Expected: tsc 0, PASS. Live: walk home from élan and sleep; wake and walk to élan before 09:00; a closed Fashion door at 18:00; a 23:29 seed in the 3D map walks home at 00:00; the town and home room at 60 fps (Playwright MCP, window brought to front).

### Task 7: Landing page, docs, reviews and ship

**Files:**
- Modify: `index.html` (dated top Updates entry; features list mentions home and the day), `docs/project-log.md`, `docs/stores-town-story.md` (home and clock "built"), `TASKS.md`

- [ ] **Step 1:** Landing entry dated 2026-12-23 ("Home, and a day of your own"): wake at 07:00, the salon opens at 09:00, evenings until midnight, bed starts the next day, automatic bedtime loans, shop hours, outfits only at home. Stage `index.html` with `git hash-object -w --no-filters` + `update-index`; keep CRLF (count before and after).
- [ ] **Step 2:** Project log entry with the checks, the Codex rounds and the remaining live checks; TASKS.md checklist.
- [ ] **Step 3:** Landing gate (`verify_states.mjs` with `DS_REQUIRE_BROWSER=1`, then the receipt script) and a 390/1280 check.
- [ ] **Step 4:** Codex review of the whole diff; fix blockers with a failing test first.
- [ ] **Step 5:** Final whole-branch review by a fresh reviewer on the most capable model with this plan's Review Focus; fix Critical and Important.
- [ ] **Step 6:** `npx tsc --noEmit --pretty false`, `npm test`, `npx vite build` — Expected: 0, PASS, 0. Commit with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and push `main`.
