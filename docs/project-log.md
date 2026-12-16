# élan project log

Read this before editing. Use the [session setup](../README.md#codex-sessions) and [playable brief](first-playable.md) on every machine. Keep entries newest first. For a new issue, record the date, status, symptom, reproduction, cause if known, fix or next action, and a repeatable check. Link a GitHub issue when one exists. Add the entry in the same commit as the change. Keep private data, local paths and browser saves out of Git.

## Open items

| Status | Issue or limitation | Next check |
| --- | --- | --- |
| Watch | The production game JavaScript bundle is about 618 kB before gzip. Vite warns above 500 kB. The landing page loads separately. | Measure game startup on a slower machine before adding more models. Keep the landing page independent of Three.js. |
| Planned | The second station is in the same interior. Gel shares the polish brush. Accent art is stamped automatically. | Separate room expansion, freehand patterns and magnetic polish are future work. See [progression](progression.md). |
| Platform | The playable build needs desktop WebGL 2, a keyboard and mouse. Phones can use the landing page. | Test the landing page on a narrow screen. Touch movement and painting need separate design work. |
| Save scope | Pulling source does not copy player progress. Each browser profile and origin has its own local save. Confirmed orders survive refresh, individual brush strokes reset. | Use a consistent local URL. Test migrations in a disposable browser profile. Never clear a player's live save to reproduce an issue. |

## 2026-12-16 · Opening hours and care

- **Fixed early closing.** Paying the last scheduled guest used to end the day immediately. Finish the fourth visit before 17:00 and check that the clock continues. Skip to close or wait until 17:00. A welcomed guest or unpaid bill must still be served. Early closing remains available in the menu.
- **Fixed the report loop.** Opening the report on every closed frame made it impossible to stay on the floor. Show it once on entering after hours, then let the player reopen it. Close early with no payments and expect zero income, zero served and “No reviews”. Stay, walk around, then choose Day report and explicitly open the next day. Reloading a closed save shows its report again without advancing time.
- **Care and forecast.** The first, third and later odd checkouts add footprints, capped at three patches. The plant dries at noon even when waiting is skipped. Check that a dry plant and two patches show 45%, sweeping twice gives 75%, and watering restores 100%. Below 80% costs one booking before the minimum is applied. Pet the cat once per day with no score change. Unfinished chores survive closing. Reopening the report clears transient action messages.
- **Save migration.** Version 3 uses English guest names. Version 2 stored names on guests, pending bills, receipts and history keys. Translate them together before validation or old saves can lose progress. Keep the previous names in migration fixtures. Run the [simulation tests](../tests/salon.test.mjs) with an unpaid bill and a paid visit. Historical version 1 purchases and designs must still load.
- **Desktop playtest.** Four paid visits earned 144 coins and a 4.8/5 average with December’s Opening Day bonus and a seasonal recommendation. At 17:00 the forecast went from five guests to six after cleanup, then seven with a current display. Opening day two, reloading, closing early with no receipts and opening day three all worked. Prices vary by trend, season, reviews and technique.

## 2026-12-16 · First playable

- **Fixed register and desk range.** A player behind the counter could see the bill but could only interact from the front. Test payment from the front, side and back and consultation beside the guest. Wait for the guest to arrive. Repeat clicks must never duplicate payment.
- **Fixed idle rendering load.** Software graphics made the first input slow. Reuse the last frame when idle. Check walking, hover rings, resize, cat hearts, dirt removal and plant changes all redraw.
- **Save and checkout.** Finish a set, reload before collection, pay once, then reload again. A single storage write holds the receipt, wallet and review. Confirm the bill is gone and the payment remains.
- **Browser verification.** Isolated sessions can be denied loopback or browser launch. Check the actual Vite URL, the browser profile and the session’s permissions. A blocked browser is an unverified check. Use an authorized local browser in a fresh profile. Live edits can trigger a Vite reload, so repeat suspected reload bugs against the production preview. Scope the Decorate button to the open dialog when automating a report.

## Before handing off

1. Pull from a clean checkout. Check the active branch, outstanding changes and assigned files. Keep independent sessions from editing the same files.
2. Run `npm ci` on initial setup or a changed lockfile, then `npm test` and `npm run build`. Use `npm run preview` to test both HTML pages over HTTP. Never rely on an untracked image or a global package.
3. Test the changed path with fresh and returning guests. For a game update, refresh [the public page](../index.html), including any screenshots with changed labels, a dated update and working phone and desktop layouts.
4. Record unresolved work, actual test outcomes and any design decisions here. Commit and push tracked changes before switching machines.
