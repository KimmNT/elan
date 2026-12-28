# Store expansion: the main progression goal (owner decision, December 25; guide docs/stores-town.md#store-expansion)

élan stays a relaxed nail art and management game. NPC small talk stays optional and always ends with Goodbye. No storyline, no Stress.

## Confirmed rules (requirements)

- R1. Every existing store has Manager mode on before another store can open.
- R2. The player studies the new service through mini-games before opening. Hiring never bypasses study.
- R3. A new store opens with Manager mode off. The player serves its guests personally until that store unlocks technician hiring, then builds its own team.
- R4. Earlier stores keep running on their own: their own guests, team, bills and reputation (what else is shared or per store: D6 and D7).
- R5. The owner stands in one store at a time, and the camera stays inside that store.
- R6. Today's salon becomes store 1. Old saves (version 16, the music box, and every older version; each later feature that bumps the version extends the migration fixtures) carry over with no loss of orders, bills, payments, history, lookbook, staff or décor.
- R7. Each store is a different kind of business with its own tools, items and supplies. Nothing carries over between stores except decorations (owner, December 25). Owner-approved exceptions: the music box and the staff uniform unlock are owner-wide purchases; each store keeps its own uniform colours. Supplies, staff, equipment and uniform choices never transfer.

## Decisions (owner: "go with your suggestions for the open questions", December 25; prices are playtest values)

- [x] D1. The five planned rental businesses are **Massage & Spa**, **Hair Salon**, **VIP Suite**, **Perfume Shop** and **Plant Nursery**. Players choose the business at any available For rent lot. Each store has its own tools, items and supply catalog on its computer (R7). The Nail supply store stays nail-only. Build Massage & Spa first, then the Hair Salon. Offer each choice only when its service is playable.
  - [x] December 28. The fifth [rental lot](src/town/layout.ts) is west of Home. There is room for all five businesses alongside élan. All five doors can be visited. Leasing is planned.
- [x] D2. Study: **at the Library**, three short mini-games for the service (built like the three gym stations). Each passes at a score of 70% or more; a service is studied once all three have passed. Retries are free and unlimited (each try costs Stamina like a gym game, no coins). Passing is kept in the save.
- [x] D3. Permit: **yes, from City Hall**, issued at once for 100 coins when the service is studied. No level or reputation gate beyond R1 and R2. It gives City Hall a purpose without adding a wait.
- [x] D4. Rent a shop for 250 coins upfront and 30 coins daily on its own bill. The first lease will be offered at **the shop just west of élan**. Extend the same flow to the four other lots. A location does not dictate which service can open there.
- [x] D5. Hiring in a new store: **at that store's own level 4**, using today's reputation thresholds (0, 3, 5, 8, 12, 20, 35) and hire prices. Its Manager mode needs the same three roles as today: a technician, a greeter and a cashier.
- [x] D6. Shared or per store: **one shared wallet** (the owner's coins). **Per store**: level and reputation, Storage stock and restock rules, team, desks, décor, guests, bills. **Owner-wide**: look, stats, bag, pets, home, settings, studied services and permits, the music box and the uniform unlock. **Per store** also: the chosen uniform and apron colours.
- [x] D7. Days and bills: **one clock for the whole town** (the salon clock already drives it). At bedtime each store's bills are paid exactly once for that day and listed per store on the closing report; a shortfall uses the existing automatic loan once for the total. A simulation tick never charges bills.

## Implementation, in order (tests first; Codex review before each commit)

Follow [the approved expansion plan](https://github.com/KimmNT/elan/issues/2). Check each ticket for assignments and blockers. The dependencies below describe development order. Players can choose any fully implemented service.

| Work | Depends on | Player check |
| --- | --- | --- |
| [#3 Manager requirement and save migration](https://github.com/KimmNT/elan/issues/3) | Ready | Reload a v17 salon with an outstanding bill. Collect it once and keep the original team and uniforms. |
| [#4 Parallel stores](https://github.com/KimmNT/elan/issues/4) | #3 | Leave a staffed shop earning while away. Settle all shops once at bedtime. |
| [#5 Library and City Hall](https://github.com/KimmNT/elan/issues/5) | #3 | Pass three spa lessons, reload and obtain one permit. |
| [#6 Massage & Spa](https://github.com/KimmNT/elan/issues/6) | #4 and #5 | Rent the first shop, serve a guest and build a team while élan keeps running. |
| [#7 Hair Salon and all five doors](https://github.com/KimmNT/elan/issues/7) | #6 | Choose a vacant property, serve a hair appointment and return through the same door after reload. |
| [#8 VIP Suite](https://github.com/KimmNT/elan/issues/8), [#9 Perfume Shop](https://github.com/KimmNT/elan/issues/9), [#10 Plant Nursery](https://github.com/KimmNT/elan/issues/10) | #7 | Try each service as the last opening. Verify six businesses, one wallet and a report for each. |

**First implementation handoff**

- Planning coordinates the shared [game state](src/game/api.ts). Keep a business identity separate from its [rental lot](src/town/layout.ts). The existing salon keeps its `nails` identity.
- Engine starts with the Manager check on owned businesses only. Capture fixed synthetic v16 and v17 saves in their original flat format before changing the [save writer](src/storage/progress.ts). Validate legacy records before moving them into the first store. Update [knownStores](src/content/uniform.ts) with each new saved business so reloads preserve its uniform.
- Gameplay connects doors and room transitions. Before modelling the spa, agree with Art direction on the bed footprint, guest and technician positions, a clear path around the bed and a camera angle that keeps both people visible.
- UI/layout owns the bilingual opening screens. Playtest verifies migrations and stale tabs in disposable profiles.

- [ ] 1. Manager requirement, pure and with no UI: `managersReady(stores)` is true only when every store has Manager mode on (R1). It is one requirement of opening, not the whole eligibility (task 5). Tests: one store with Manager off fails it; on passes; two stores with the second off fail it.
- [ ] 2. Next save version (16 is the music box, 17 the staff uniforms), a list of stores (shape fixed by D6 and D7: shared wallet and one clock; level, reputation and stock per store). Move each salon's own parts (guests, desks, team, bills, reputation, dirt and dry plants, décor, plus whatever D6 makes per store) into `stores[0]`; keep owner-wide parts (look, stats, bag, pets, home, settings, plus whatever D6 makes shared) where they are. Accept: migration tests from v15 and the older fixtures keep every order, bill, payment and history entry; all existing tests pass, moved where needed; an old live save loads in a disposable browser profile as store 1 with nothing lost (R6).
- [ ] 3. Stores run in parallel. A staffed store the owner is not in keeps serving, earning and restocking, reusing the Manager mode tick that already runs while the owner is in town (R4). Today `Salon.advance` also drains the owner's needs (src/game/salon.ts `drain`), so ticking one copy per store could drain the owner twice or let one copy's save overwrite another's. Accept, by tests: per elapsed interval the owner's needs drain exactly once, however many stores tick; each store advances once per elapsed interval, and its daily bills are paid exactly once per store-day at the settlement point chosen in D7 (today `Salon.endDay` settles bills at bedtime), even across reloads and retries; a simulation tick never charges daily bills; nothing freezes or runs twice; covered for time spent in store 2, in town and overnight (D7 decides the day close).
- [ ] 4. Study the new service (after D1, D2). Mini-games built like the gym stations, progress saved per service, and no hire can stand in for it (R2). Accept: tests for progress, pass mark and the hiring refusal; played live by mouse and by touch.
- [ ] 5. Opening flow (after D3, D4). Order: the player chooses the service and the property first; then eligibility is checked as a whole: study passed for that service (R2), permit if one is needed, enough coins, the lot still vacant, and every store's Manager mode actually on right now (task 1). Validate everything before charging. Payment and the new store's creation are one save: a refusal, a stale tab or a failed write leaves coins and the property unchanged, and a repeated or double click cannot charge twice. Keep opening unavailable in the game until tasks 6 and 7 work (its door, its service and the initial hiring lock). Accept: a test for each refusal, for a stale tab and a failed write, for a repeat, and for a successful opening; live check.
- [ ] 6. Build each store in D1 with its own interior, guest flow, tools, computer catalog and hands-on service (R7). Players enter and leave through its door. Keep the camera inside (R5). Verify one guest visit from greeting to checkout with both mouse and touch.
  - [ ] VIP Suite. Define its signature service and Library lessons, then let the owner take a private booking, review the guest's requests and complete the appointment. Verify that checkout records the payment and review once in the suite's records.
  - [ ] Perfume Shop. Prototype blending a fragrance to match a guest's preferences and packaging the finished bottle. Check that the order reaches checkout with the chosen blend.
  - [ ] Plant Nursery. Prototype growing a plant and potting it for a guest. Check that growth survives a reload and the sale removes the selected plant from nursery stock once.
- [ ] 7. Per-store team and Manager mode (after D5). The new store opens with Manager mode off and hiring locked until its milestone (R3); then hiring, then Manager mode with the usual confirmation. Accept: tests; turning Manager on in store 2 clears only the Manager requirement for a third store, and every other eligibility check still applies.
- [ ] 8. Town and HUD. Show which store the owner is in, mark owned stores on the street and map, and list stores with their status (for example on the computer). Vietnamese for every new line.
- [ ] 9. Records. Landing page entry, guide, project log, glossary, first-playable; checks at desktop and tablet sizes.

**End-to-end acceptance.** From a store 1 save at level 4 with Manager mode on: study, open store 2, serve its guests personally while store 1 earns on its own, reach the hiring milestone, hire, turn on Manager mode there, and see the Manager requirement for a third store met (the rest of its eligibility still checked). Opening store 2 charges once even after a reload or a double click. Reloading at every step keeps progress, and a save from before version 16 still loads as store 1.

# Music and sound (owner: "alright, go!", December 25; plan reviewed by Codex; source docs/future-features.md "Sound first")

December 26 update. Piano starts free with the first input. Each place has its own ambience. Settings offers each configured YouTube list for free. The 120-coin Music box from Décor lets owners pin a music season or follow the calendar. New purchases wait until the first list is available. Confirm Sound plugin terms before a release.

- [x] Six [outdoor looks](docs/town-seasons.md) follow the UTC calendar. Preview them in town Settings independently of music preferences.
- [ ] Add authorized video URLs to [seasonal lists](src/content/seasonal.ts) and check the visible YouTube player on desktop and tablet, including autoplay, blocked embeds, room changes and return to piano.

- [x] 1. (code + tests done; live check with task 4) Music box: Décor store only (not the computer), one owner-wide unlock in the save (next save version), coins + spent + musicBox in one write with rollback; tests (store yes, computer no, double press, stale tab, throwing storage, reload, Start over)
- [x] 2. Sound settings in localStorage `elan.sound` (music, place sounds, effects: on/off + volume); tests (place sounds default 100%: Codex mixed them at -32 to -39 LUFS under the piano's -19)
- [x] 3. Playlist rule: per-place queue incl. street and home, track id + offset apart from the save, removed track, one-track continuity, skip just-heard only with an alternative; tests
- [x] 4. One player per playing top-level page (none in catalog or wardrobe frames): gesture start, stop on claim loss and pagehide, pause when hidden, ignore late loads, resume only with claim + visible, rebind after refresh, tap-to-resume; checks for two windows, Back, a purchase from a catalog frame, blocked audio, missing file
  - Code in src/audio/player.ts (+ main.ts, town/main.ts). Live-checked by t61: gesture start, salon song + sound, takeover by a second window, street → gym switch. Rest handed to the playtest session (t63), brief in the job's tmp/m-playtest-brief.md
- [x] 5. Place sounds: a loop per room, park / City Hall / Library fade by distance on the street; files from Codex (Sound plugin)
  - Files copied to public/assets/audio/ with Codex's README.txt (provenance, terms to confirm before a public release); gapless buffer loops; distance fade in code, live check with t63
- [x] 6. Salon door, checkout, cap and brush effects. Re-entry, hidden frames and bedtime leave no backlog.
- [x] 7. Sound controls use the existing Settings modal and its movement, clock, focus, bedtime and claim guards.
- [x] 8. Separate on/off switches for music, place sounds and effects. The mix levels remain internal.
- [x] 9. Records and checks: landing page entry, project log, first-playable, README; tsc, npm test, build, landing gate; desktop and tablet; Codex review before the commit

# Game settings outside the store (owner decision, December 25; build right after the music commit)

Owner: Settings controls the game, not a store, so it leaves the salon's pause menu; any setting that belongs to one store stays inside that store. A gear button in the same top-right corner on the salon and town pages.

- [x] 1. Shared Settings panel (new module) for the salon and the town: Movement, Sound (placeholder until task 8 of Music and sound), Language; titled "Settings", not "Salon settings"; tests for what the panel offers
- [x] 2. Gear icon button (Lucide, aria-label and title "Settings", translated) next to the wallet and menu in the salon, and in the same top-right corner in the town; Escape and focus return as the other panels; works with touch
- [x] 3. Remove Settings from the salon's ☰ menu; store-only settings (staff uniform colours, future restock rules) live in that store's menu
- [x] 4. Records: landing page update entry (it now says Settings is in the pause menu), project log; desktop and tablet; Codex review before the commit
  - Reviewed by the élan review session (two town blockers fixed: clock ran under the panel; panel stuck open at midnight). Live: salon and town pass (playtest), and the six follow-ups pass: clock still under the panel, a 00:00 save from another window closes the panel and bedtime runs normally (the panel writes nothing), gear refused over talk / catalog / menu / workout, Escape focus, store room keys, Play here from a second window. Not tried: the gear while the jump-rope game runs.

# Staff uniforms (owner decision, December 25; build after Music and sound)

Why: in a full room the owner can't tell their staff from customers, or find themselves. Today staff take clothes and hair from the townsfolk pool, and only the apron differs, by role (src/world/scene.ts `syncEmployees`, src/world/people.ts `uniform`).

Owner decisions: a uniform colour (top and trousers/skirt) and an apron colour per store, worn by every staff member there, whatever their role; no badges or role marks; bought once at the Décor store and then usable in every store, future ones included.
Defaults taken (owner can change): 150 coins; about 10 swatches per colour chosen to stay distinct from guests' clothes (not a free picker); the owner keeps their own wardrobe outfit; customers and townsfolk never wear the chosen uniform colours; before buying, stores look as today.

Codex design review (December 25) folded in below.

- [x] 1. Save (version after the music box's 16; coordinate with store expansion task 3 and extend R6 fixtures): owner-wide unlock + per-store `{ uniform, apron }` as stable palette ids, never hex. Unknown ids or a half pair are repaired to a valid pair, never dropping the save. Purchase sets the store's first valid pair; a new store starts on a default pair. Without the unlock, today's role aprons and clothes stay. Sleep, hire, reload and visiting another store keep the chosen pair; Start over removes the unlock. Tests for each
- [x] 2. Purchase in the Décor store only (not the computer), reusing `PurchaseCheck` (`src/ui/music-box.ts`): claim and freshness checked, coins + spent + unlock in one write with rollback. Each colour change also saves or rolls back under the same checks
- [x] 3. Palette (8 uniforms and 7 aprons after the live look): about 10 named uniform colours and a set of apron colours, reserved apart from every NPC clothing colour (jackets, skirts, trousers) and the owner's wardrobe; checked side by side with NPCs at the overhead camera, at day and dusk, and in greyscale. A rule keeps the apron readable against the uniform (no equal or too-close pair). Same staff silhouette for every role
- [x] 4. Models: `people.ts` treats `uniform` as the apron only today; resolve clothes (top, trousers or skirt, sleeves, legs) and apron separately, keeping old callers, every role and both genders. Don't mutate shared materials (`props.ts` caches by colour, so guests would change too). `scene.ts` makes employees once by key: recolour existing models on a change, keeping position, path, visibility (already away after closing), pose, serving and the cleaner's chore. Pass the pair through the `main.ts` snapshot and `WorldState`. `shop-image.ts` caches by id: key the staff preview by pair (or invalidate only it), guest portraits unchanged, no pre-rendering of every pair
- [x] 5. Finding yourself: make the owner's existing marker (salon cone, `scene.ts`; town floor ring and arrow, `walkers.ts`) clearer in a crowded salon, without recolouring the owner or adding staff badges
- [x] 6. Picker in the store's manage screen (élan: the salon computer): translated named swatches, checkmark and selected state for screen readers, visible focus, 44 px targets, arrow keys within each group, good contrast, a staff figure preview. Preview stays apart from the saved colours; "In use" shows only after a successful write. Uses existing or showcase-approved components (shared UI components)
- [x] 7. Records and checks: landing page entry, project log, first-playable; four desks, both genders, day and dusk, desktop and tablet; Codex review before the commit. Records written (landing entry, project log, first-playable, README). Still unverified live (see the project log): the Décor purchase, the Uniform tab (keyboard, touch, Vietnamese), the new owner marker, the darker emerald at dusk, a real tablet.

# Shared UI components (owner agreed December 25, relayed by Codex)

Build a small élan component library, show it in an interactive showcase the owner tries and approves, and only then move game screens onto it.

## Requirements
- Look: the cream, sage and honey palette (today's `--paper`, `--sage`, `--honey` in src/ui/salon.css), rounded edges, subtle shadows, gentle motion, Lucide icons (already a dependency).
- Stack: today's TypeScript and CSS, no framework. Reuse native control behaviour where practical (real `input`, `button`, `dialog`); a lightweight library is fine where it saves time, especially for an accessible dropdown.
- Every component: mouse, keyboard and tablet touch (44 px targets on a coarse pointer); visible focus; hover, pressed, selected and disabled states; reduced motion; English and Vietnamese; a hook for optional sound feedback later (the music plan's effects layer).

## Implementation, in order
- [x] 1. Shared [tokens](src/ui/controls/tokens.css) for colours, radii, shadows, motion and focus.
- [x] 2. [Controls](src/ui/controls/index.ts) include radio cards, checkbox, switch, dropdown, slider, stepper, tooltip and confirmation dialog.
- [x] 3. The standalone `components.html` previews Settings, Restock, shop filters and Wardrobe with language, reduced motion and disabled states. The slider filters polish by price.
- [x] 4. TypeScript, stepper tests, browser state and layout checks at 390 px and desktop, keyboard and tablet touch emulation, and Codex review. See the [project log](docs/project-log.md).
- [x] 5. Owner approved the showcase on December 25.
- [ ] 6. Move screens one at a time, each its own commit and review: Settings first (it also gets the music controls), then Restock, shop filters, Wardrobe; later screens use the library from the start (future stores, Library study, City Hall permit, music settings).
- [ ] 7. Records: landing page entry when players see the change, project log, README.

# Pending (owner put these on hold, December 25)

- [ ] Home furnishings from the Décor store
- [ ] Open live checks below that need the owner's normal browser (gym frame rate, Vietnamese screens)

# Tap to walk on tablets (owner's request, December 25; design docs/superpowers/specs/2026-12-25-tap-to-walk-design.md)

- [x] Tap rule: world/tap.ts (fingerTap, createTap, keepPath), tests/tap.test.mjs RED → GREEN, 7 tests
- [x] Scene: shared walkToward, SalonWorld.approach(id), path origin, sync cancels only a mouse path on a setting change, canvas finger taps walk, canTap guard
- [x] Labels: tap in reach uses once, out of reach walks over; follow-up click swallowed
- [x] Words: hint strip, Walk outside without E, welcome / register lines, Settings, How to play, room hint in town, Vietnamese
- [x] Rings show their value on a tap; canvas touch-action none; 44 px labels and HUD buttons on touch
- [x] Checks: tsc, npm test, Playwright touch at 1024×768 and 768×1024 (Lily's whole visit by touch in both), town street and a room, desktop regression
- [x] Codex round 1, two blockers fixed test-first: one shared tap per page (second finger, blur, cancel, bag or card anywhere ends a held press); follow-up click swallowed only for a touch on the same label (keyboard and mouse always pass). npm test 250
- [ ] Not live-checked: guest arriving mid-walk, a real tablet; the magnet practice gesture by finger was cut short when the page reloaded (Codex's edits in the same checkout)
- [x] Records: landing page entry and platform lines, first-playable, README, project log
- [x] vite build and landing gate
- [x] Codex round 2 (OK)
- [x] Commit and push to `dev` (91f9d90)

# Every plant needs care (owner's request, December 24; design docs/superpowers/specs/2026-12-24-plant-care-design.md)

- [x] Game rules: per-plant wilt times (staggered), dry list, cleanliness 100 − 15·spots − 25·dry, floor 0 (tests/plant-care.test.mjs RED → GREEN)
- [x] Wing planters (desks 3/4) as plants; plants hidden with their desk/décor never wilt
- [x] Eight floor dirt spots, two more in the wing
- [x] Cleaner waters the longest-dry plant first, then sweeps
- [x] Save version 15: dry list (wilt times come from the day, not the save); migrate old `dry`/`watered`
- [x] Older tests moved to the new rule (34 failures sorted: one shared helper, save version, a v2 migration gap, one-plant assumptions)
- [x] World: each pot shows its own wilted look; dirt spots drawn; captions
- [x] Live check (wing save: 11 pins, 10 spots, cleaner order, brown/green pots); records (landing page entry + lookbook text, first-playable, README, GLOSSARY, project log); tsc, 234 tests, build, landing gate
- [x] Codex review: round 1 four blockers (stuck closing, seasonal flowers never wilt, tick-size wilt, one-tile footprints), all fixed test-first; round 2 OK
- [x] Commit and push to `dev`

# All your pets follow you (owner's request, December 24)

- [x] Shared follower logic (tests/follow.test.mjs RED → GREEN, 7 tests)
- [x] Walking models for cat, kitten, dog, rabbit
- [x] Street and every town room show the owned pets in a line; a pet adopted in town joins
- [x] Salon: get up and follow when the owner walks, back to bed after ~4 s still, petted pet settles at once
- [x] Records: landing page entry, project log
- [x] Codex round 1 blocker: pets stacked on reset in tight spots (Home door, élan pin); fixed, two four-pet tests RED → GREEN
- [x] Codex review (OK to commit to dev), then commit and push to `dev`

# Coins in town (owner's request, December 24)

- [x] Coin chip beside the bag in the town, live with the salon's business, "+n" on a payment
- [x] Records: landing page entry, project log
- [x] Codex review (OK to commit to dev), then commit and push to `dev`

# Good night, good morning (owner's requests, December 24)

- [x] Bug: staff walk out again when the owner comes back into the closed salon (reproduced live, root cause in `commute`, fixed, re-checked live)
- [x] Night fade for every way into bed; morning card on waking
- [x] No morning summary; a bedtime loan shows as a note on waking (tests/town-store.test.mjs RED → GREEN)
- [x] Records: landing page entry and Bills copy, project log, town guide
- [x] Codex review (3 rounds: loan note visibility, reload during the card, clock and input frozen under the cards, inert page), then commit and push to `dev`

# The gym (Stamina and Strength, step 3)

[Design](docs/superpowers/specs/2026-12-24-gym-design.md) · [Plan](docs/superpowers/plans/2026-12-24-gym.md)

- [x] Design agreed with the owner; builder check (clock pauses in a game, Stamina +20 on a level-up); Codex review (five requirements, then ok)
- [x] Owner approves the design and the plan
- [x] 1. Training rules: gains, costs, scoring of the three games, Strength cap 10 (tests/gym.test.mjs, RED → GREEN)
- [x] 2. Saving a workout: `train()` with rollback and a result (tests/train.test.mjs, RED → GREEN)
- [x] 3. The room: gym interior, stations, coach (live: bench, bag, rope mat, Coach Marcus at the desk)
- [x] 4. The workout panel: three games, result, refusals (Strength ring "max" at 10: tests/stats.test.mjs RED → GREEN)
- [x] 5. Town wiring: entering, input ownership, clock pause, attempts, bedtime, reload, demo card, strings (Vietnamese: tests/gym.test.mjs RED → GREEN)
- [x] Live checks (Playwright): all three games by keyboard; bench by touch at 390; level-up with carry-over and +20 Stamina; clock held during a game; Escape stop costs nothing; B and walking keys held; tired refusal; coach; reload lands outside; another tab's claim cancels a game with nothing saved; 23:59 game holds the clock, then one fade and wake at home with progress kept; demo card
- [x] Records: landing page (Updates entry, needs and planned copy; gate OK at 390 and 1280), project log, town guide, plan copied in
- [x] Fresh reviewer: no blockers; minors fixed (Space on buttons, focus on room click, focus after refresh, card only at the station, double click on Start)
- [x] Codex round 1: three blockers fixed (Space keyup, panel owns the page, tired message and walking-only claims) plus its minors; tests RED → GREEN, suite 215/215
- [x] Codex round 2: "OK to commit to dev"
- [x] Commit "feat: the gym" and push to `dev`
- [ ] Open: rope timing by touch, frame rate in the gym, plant collision live (owner's browser)

# A town in three rows (before the gym)

[Design](docs/superpowers/specs/2026-12-24-three-row-town-design.md)

- [x] Layout agreed with the owner: three rows of five, four shops for rent, gym lot beside home
- [x] Design written; builder check answered (front row faces the camera, park keeps its props, map views keep pins and don't fade)
- [x] Owner approves the design (Library moved beside City Hall, a fourth shop for rent)
- [x] Plan and build: layout, routing, camera, three rows drawn, gym and `rentNorth` cards, row fade
- [x] Live checks: all 15 doors reached by fast travel, cross-row walks, the fade on the lane, map views at 390 and 1280; midnight walk home from the Library's end by test
- [ ] Frame rate against the previous build (the Playwright browser read 1.5 fps on both; check in a normal window)
- [ ] Entering each room on a real trip from the salon (rooms are unchanged; doors checked in the demo only)
- [x] Landing entry, project log, town guide
- [x] Reviews: fresh reviewer (lane taps, card fade) and Codex (camera cut, walk lengths, taps through faded rows), all fixed; owner chose the alley beside élan and kept every road as it is
- [x] Codex review (round 4: ok to commit), commit and push to `dev`
- Then: step 3, the gym

# Stamina, and the Strength ring (Stamina and Strength, step 2)

[Design](docs/superpowers/specs/2026-12-24-stamina-and-strength-rings-design.md)

- [x] Design written (owner: only walking drains, sleep refills, Strength sets the tank, rings for every stat)
- [x] Model: `src/content/body.ts`, `walk(metres)`, sleep refills to the tank, save version 14, tests (`tests/stamina.test.mjs`)
- [x] Walking counted on the salon floor, the street and every room (real movement only)
- [x] town guide updated
- [x] Codex commits its hunger and thirst rings (30f89d7); Codex reviews the design (no blockers)
- [x] Stamina and Strength rings on the stats bar, "You’re getting tired" note, Vietnamese strings
- [x] Live check: street and salon walking drain; the ring turns low and the note fires below 25; sleep refills to 100; rings at 390 and 1280
- [ ] Live check still open: a normal played day (shift + town trip) ends above the low line; tune 0.08/m if not
- [x] Landing entry, project log, landing gate (exit 0, receipt recorded)
- [x] Release workflow: development on `dev` (created from main at 30f89d7), recorded in AGENTS.md, README and the project log
- [x] Codex code review (ok; fixed its two notes: "below 25 points" on the landing page, the idle-drain test now steps out so the clock moves), tsc, `npm test` 178/178, build, commit and push to `dev`
- Next: step 3, the gym and Strength progress

# Home and the daily clock (Stamina and Strength, step 1)

[Design](docs/superpowers/specs/2026-12-23-home-and-daily-clock-design.md) · [plan](docs/superpowers/plans/2026-12-23-home-and-daily-clock.md)

- [x] 1 Clock and day report modules, tests
- [x] 2 Morning phase, opening at 09:00, one place for bills (`endDay`), save version 13
- [x] 3 `sleep()` in one write, automatic 500-coin loans, midnight cutoff, half-rate needs off shift
- [x] 4 Bedtime gate against another tab and failed saves
- [x] 5 Salon page: morning HUD, 23:30 warning, bedtime from the salon, Fashion shows Owned, wardrobe only at home
- [x] 6 Town: townhouse, home room, shop hours, midnight walk or fade, waking at home with "Yesterday at élan"; live checks at 1280 and 390
- [x] Fixed from the live run: midnight crash before the map is built, stale door button after closing time, stale bills wording (Bills, Team, landing)
- [x] Landing entry, project log, town guide
- [x] Landing gate and receipt (185 states, WCAG AA); 390 and 1280 check
- [x] Codex review round 1: 5 blockers and 4 findings fixed (every-frame sleep, input during bedtime, stale save during the walk, midnight snap save, missing WebGL vs map not built yet, header clock, report read again, salon light after an early close, landing caption)
- [x] Final fresh review: no Critical or Important open; minors deferred in the ledger
- [x] Codex rounds 2 and 3: wordmark, bag and lost-claim reload fixed; "ok to commit"
- [x] tsc, `npm test` 167/167, build, landing gate; commit and push (the ring work stays out, Codex's own)
- [x] Delete `public/__seed/` before committing (test saves, not ignored)
- [ ] Not played live: a midnight while painting at the owner's desk; the full evening in Vietnamese
- Next: step 2 Stamina, step 3 gym and Strength

# Men in élan

[Design](docs/superpowers/specs/2026-12-23-men-in-elan-design.md) · [plan](docs/superpowers/plans/2026-12-23-men-in-elan.md)

- [x] Eight male guest profiles, same menu, Vietnamese strings
- [x] Daily roster with legacy and damaged-roster repair; 15-guest cap
- [x] Men's bodies for guests and their portraits
- [x] Men among technicians, the cashier, Arthur, Henry and neighbours
- [x] Landing entry, project log
- [x] Codex review (3 rounds), final review, commit and push
- [ ] Owner to rule: Lily "never misses a manicure" shopkeeper line; "Clean Girl" offered to men; hire panel picture always a woman

# Smooth owner model

Move the smooth trial owner (`spike-smooth.html`, `src/spike/`) into the game. Guests and staff stay as they are.

- [x] Trial fixes: stale comments, cached hair cap, smooth hairline, project log entry
- [x] Shared shape helpers in `src/world/owner-shapes.ts` (materials cache, lathe, tapered lock, skinned limb)
- [x] Rig that `Person.pose` already drives: body, head, hem, leg and knee bones, arm and elbow bones, blinking eyes
- [x] Skinned legs and arms that bend at knee and elbow without seams
- [x] Hair: bun, crop, bob, pony, waves, curls, braid
- [x] Head pieces: bow, pearl, claw, band, flower
- [x] Tops: charcoal, stripes, knit, wrap, cardigan
- [x] Bottoms: slate, denim, skirt, wide
- [x] Shoes: cream sneakers, flats, loafers, boots
- [x] Wrist: beads, gold, watch
- [x] Apron on and off
- [x] Male and female body shapes
- [x] Plug into `Person` for the owner only, so the room and Wardrobe preview both use it
- [x] Remove the old box-and-ball owner code and unused `owner-style.ts` helpers
- [x] Typecheck and production build
- [x] Live check: eight looks side by side, every pose, salon floor walking, console clean
- [x] Fix: spun outlines drawn top-down faced inwards (ghost hand)
- [x] Fix: trouser seat looked like a belt bag without the apron
- [x] Fix: bracelets hidden under long sleeves
- [x] Project log entry and landing page update entry, checked at phone and desktop widths
- [ ] Clipping against chair and desk during a real manicure
- [ ] Wardrobe Side and Wrist views for every item
- [ ] Owner next to the guest lineup from the salon camera (owner is slimmer than guests)
- [ ] Retake `landing/images/owner-creator.webp` and `landing/images/wardrobe.webp`
- [ ] Landing page contrast check reports 26 failures in the top menu (same on the committed page; the checker reads the menu as cream on cream, while it sits on the dark header)

## Varied requests, trending, Decline, brush handles (2026-12-17)

- [x] Game logic: requests by taste/trend, dream request, Decline, handles, save v8
- [x] Consultation UI: Decline, Trending label, missing supplies + Buy supplies
- [x] Brushes shop tab, Brush switcher at the table, HUD trending badge
- [x] Tests written (tests/requests.test.mjs, version 8 asserts)
- [x] Live check: decline, dream request, buying supplies, brush switch, handle art
- [x] Landing page update entry
- [x] Run `npm test`: 80 of 80 pass after the timing-test update (2026-12-22)
- [ ] Live check: trend premium, technician skipping a dream request, declined count in the closing report (declined count seen 2026-12-18)

## 2026-12-18 playtest feedback
- [x] Owner walks backwards after a look change (copy yaw only)
- [x] Right-click walk starts on press, not release
- [x] Staff walk out at closing, walk in at opening
- [x] Settings menu: Movement, Sound (disabled), Language (disabled)
- [x] Typecheck, build, landing and game gates, log and landing entries
- [ ] User picks: customer-count model, 3x3 expansion and camera
- [x] Commit and push (a9f12cd)

## Vietnamese language
- [x] Translation module, English context table, missing-text list in dev
- [x] Language switch in Settings (saves, reloads)
- [x] Vietnamese font subsets for game and landing page
- [x] All UI files, game.html, content names, saved reviews
- [x] 708 extracted strings covered, slots match; live pass with nothing untranslated
- [x] Typecheck, build, gates, landing entry at phone and desktop width, log, README
- [ ] Native speaker read; full manicure, checkout and closing report in Vietnamese; creator on a fresh save
- [x] Commit and push

## Slower technicians (+5 s per job)
- [x] Service times, shop text, Vietnamese, progression doc, landing and log entries
- [x] Update test expectations after an approved `npm test` run, then commit and push

## Salon expansion
- [x] Plan agreed and written to docs/salon-expansion.md
- [ ] Open questions: manicure desks beyond four, room levels and prices, slot order
- [ ] Step 1 implementation plan
- Replaced 2026-12-21 by docs/stores-town.md (separate stores, town map, Manager mode)

## Walk outside from the main salon (2026-12-22)
- [x] Walk outside label and E at élan's door; save and open the town with the owner's look
- [x] Town: saved owner, "Your salon is paused", élan's door returns to the paused shift
- [x] After-hours return skips the report already seen; standalone town demo unchanged
- [x] English and Vietnamese text, landing update entry, project log entry
- [x] Typecheck, build, live round trip (shift and after hours), landing at 390 and 1280
- [x] Right-click mode, unpaid bill and set in progress across the trip, reload after returning, Vietnamese (2026-12-22)
- [x] Fixed: the town header's élan link reopened a closing report already seen; it now returns like the door
- [x] Commit and push (pushed in cfd0882)

## Phase 1 · Storage quantities (2026-12-22)
- [x] Content: doubled polish/art prices, bottle 50 / pack 25 units, 5 per set, case of 5 for 4, use and stock helpers
- [x] Game: `units` counts, buy bottle or case, use stock when a set is confirmed (owner and technician)
- [x] Staff make do when out of stock (stocked set from the same group, else any stocked set; Minimalist is always free); substitutes recorded for the report
- [x] Save version 10: migrate owned consumables to one full bottle or pack, validate stock
- [x] UI: shop buy bottle / case, Storage counts with sets, Running low and Out of stock, closing report substitutes, Vietnamese
- [x] Tests written: new `tests/storage.test.mjs`, version asserts 9 → 10, supplies test rewritten; values checked with probes
- [x] Run `npm test`: 80 of 80 pass (2026-12-22)
- [x] Docs: progression, nail recipes, glossary, landing entry and computer screenshot, project log; typecheck, build, live check, landing gate
- [ ] Not checked live: Vietnamese Storage tab, a technician's swap through the real UI (checked by script only)
- [x] Codex review (`t5q`, 2026-12-22): fixed two stale tests, swap billing (request kept, mismatch bill), no refill of damaged version 10 saves, Running low at two sets; added tests for each
- [x] Commit and push together with Walk outside and the owner's slower-technicians work (owner said yes on 2026-12-22)

## Phase 2 · Manager mode lock and Restock tab (2026-12-22)
- [x] Design approved by the owner (defaults: every bought item starts on at 2 sets and 1 bottle or pack; check after each set's use and before staff pick a set; report line)
- [x] Game: `setManager` only turns on and locks; `setRestock`, `setRestockRule`, `reorder()` with 20% delivery, daily limit and wallet check; daily reset
- [x] Save version 11 with `restock`; older saves get Auto-restock off and default rules; rules validated
- [x] UI: in-panel confirmation with focus handling, "On for good" badge, Restock tab (Manager mode only), report line, Vietnamese; tab row fits one line at 1280
- [x] Tests: new `tests/restock.test.mjs` (6), team lock test, version asserts 10 → 11; reorder mutation makes the technician test fail
- [x] `npm test` 86 of 86, typecheck, build, live check at 1280 (English) and 960 (Vietnamese)
- [x] Landing entry and team text, glossary, project log; landing at 390 and 1280, page gate
- [x] Commit and push
- [x] Codex review (`t5q`): stuck consultation after Buy supplies → Manager mode → Back; rule with a missing value broke the save; focus after confirm; checkbox names; "orders right away" and Manager mode wording; tests 86 of 86
- [ ] Drive Buy supplies → Manager mode → Back live (probe confirmed the state only)

## Phase 3a · Paint the whole town (2026-12-22)
Owner decisions: one long street that scrolls (option A); 3 shops for rent, spread apart; more NPCs; Manicure supply store 15% cheaper than the computer, no store-only items.
Layout west → east, 6 units apart: Décor −31 · Library −24 · For rent −18 · Restaurant −12 · Café −6 · élan 0 · For rent 6 · Nail supply 12 · Fashion 18 · City Hall 24 · For rent 30. (City Hall moved east because its tower was cut off at the high west end.)
- [x] Street: new buildings with their own look, signs and front props; background row, lawns and scenery widened
- [x] Walking area and routes widened to the whole street; new props blocked
- [x] Camera follows the owner when walking; map views zoom out to the whole street; shadows follow
- [x] Places, pins, walk stops and cards for every building ("opening soon" where the inside comes later)
- [x] More NPCs: seven strollers along the street and a figure outside each store
- [x] Tall screens: the map pans with a sideways drag; hint says so
- [x] Tests: paths and camera tests updated for the long street
- [x] Typecheck, build, `npm test` 88/88, live check (1442 desktop, 390 phone, dusk, Vietnamese)
- [x] Landing entry (gate passed at 390 and 1280), project log, commit and push
- [x] Owner feedback: walking view closer, about 4 shops wide; camera follows the owner's depth into the park; bank trees moved back
- [x] Phase 3b next: see below

## Phase 3b · Shop in town (2026-12-22)
My calls: each store reuses the computer's catalog. Nail supply sells polish, art, tools and brush handles at 15% off (cases too); Fashion sells the wardrobe and Décor sells walls, floors, lamp, display, trees and pets at computer prices. Desks, staff and bills stay on the computer. The town demo without a save keeps "opening soon".
- [x] Store price: 15% off, rounded, for single bottles, cases, tools and handles (`buySupply`/`buyHandle` with an at-store flag)
- [x] Catalog styles: instead of splitting studio.css, the store opens as its own page (`store.html`) in a frame over the town, so the town's global styles never touch the catalog
- [x] Catalog panel takes a store: title, label, tabs (one-department stores hide the tab row) and store prices
- [x] Town: the salon's save loads when walking out; E at the three stores opens their catalog; purchases go straight to the salon
- [x] Manager mode: the shift keeps running in town (header shows the time, a pill on narrow screens); before it, the shift stays paused
- [x] 17:00 while out: staff close, and the closing report opens on return (`?from=town&report`)
- [x] Vietnamese text, tests (town-store.test.mjs), typecheck, build, `npm test` 94/94
- [x] Live check: buy in each store, Manager mode clock, closing while out and report on return, 390 phone (header reflowed), Vietnamese
- [x] Landing entry (gate passed, 390 and 1442), project log, plan doc
- [x] Commit and push (`2add7e8`, pushed before review by mistake; Codex review is now asked before every commit)
- [x] Codex review fixes: save rollback (stale-save guard, Back-from-cache reload), report kept through a town reload, waiting owner set shown, shift paused inside stores; 3 tests, `npm test` 97/97, live checks
- [x] Codex re-review 1: two more save-loss paths (salon tab saving its old copy when hidden; store purchase between frames). Fixed with `sharedStore` guarding every write, salon reload on an old copy, store reopened on the fresh save; test for two pages on one save, `npm test` 98/98, live two-tab check
- [x] Codex re-review 2: two pages running one shift interrupt each other; Start over elsewhere leaves the town on an ownerless save. Fixed with one playing page at a time (`playHere`, "élan is open in another tab" / Play here); live two-tab check at 1442 and 390, `npm test` 98/98
- [x] Codex re-review 3: a day change mid-fade still ran on the page that lost the salon. Writes closed on loss, fade and report guarded; test, `npm test` 99/99, live Open day check
- [x] Codex re-review 4: no blocking findings; committed and pushed (`b8b283d`)

## Store interiors (design: docs/superpowers/specs/2026-12-22-store-interiors-design.md)

- [x] Design approved; Codex reviewed design and plan (3 findings built in)
- [x] Shopkeepers and lines (src/content/shopkeepers.ts), Vietnamese, tests
- [x] Rooms with store-fitting decorations (src/town/interior.ts)
- [x] Scene switch, room-first clicks, room walking (src/town/map.ts)
- [x] Talk box (src/town/talk.ts, town.css)
- [x] Town wiring: enter/leave, silent vs player catalog close, keys blocked while talking/shopping, `at` reload landing
- [x] Catalog: "Back to {name}", Back always leaves in a store (fixes Décor category Back)
- [x] Typecheck, build, `npm test` 102/102; live checks at 1442 and 390, Vietnamese, Dusk
- [x] Landing entry, project log
- [x] Gate; Codex code review (4 rounds: door route, Escape off the talk box, new look not shown, corner starts and pot strip) fixed, no remaining blockers
- [x] Commit and push
- [ ] Phase 4 next: hunger, thirst and the bag
  - [x] Design written and builder-checked: docs/superpowers/specs/2026-12-23-hunger-thirst-bag-design.md
  - [x] Owner approves the design
  - [x] Build plan (owner OK), Codex plan review: six findings + one correction folded in
  - [x] 1 Food content and tests
  - [x] 2 State, save v12 migration, buy/eat/drop with immediate saves, drain on shift clock only; tests
  - [x] 3 Slower walk and frown in salon, street and rooms (frown seen in a head render; walk speed live check pending)
  - [x] 4 Stats bar, bag panel, input ownership, evening transition, refresh/ownership loss (B/Esc/E/eat checked live in salon; B mid-walk in town; evening + other-tab cases in step 7)
  - [x] 5 Restaurant and café rooms, menus, Lily in the café, demo town, map texts (live: Lily scene, June's menu, buy saves at once, shift waits on the menu, demo menu read-only and no writes, Lily away while a guest; routing probe 5 rooms, restaurant tables moved after 2 door fails)
  - [x] 6 Vietnamese, landing page, project log, docs (landing checked at 1280 and 390, gate receipt recorded)
  - [x] 7 Live checks, gate, Codex code review (3 rounds, all findings fixed), commit and push
  - [ ] Not confirmed live: walk speed in salon and street (window throttled), frown after Wear now while low
