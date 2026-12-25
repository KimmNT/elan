# The gym

Step 3 of Stamina and Strength. Step 1 was [home and the daily clock](2026-12-23-home-and-daily-clock-design.md); step 2 was [Stamina, and the Strength ring](2026-12-24-stamina-and-strength-rings-design.md). Agreed with the owner on December 24, 2026.

## Why

Strength is how fit the owner is. Each level adds 20 to the Stamina tank, so a stronger owner walks further before getting tired. Until now nothing raises it: the gym on the lane says "opens soon". This step opens it, so the evening after élan closes has something to do besides shopping and walking home, and the Strength ring finally moves.

Strength changes how the owner feels and moves, never the business (guests, staff, prices). The gym keeps to that.

## What the owner decided

- **Mini-games.** Training is a mini-game. Each finished game fills the Strength ring by a percentage; a better result fills more. At 100% Strength goes up a level and the ring starts again from empty.
- **Three stations, one game each**, every game about 15–20 seconds and played with one key or one tap:
  - **Bench:** hold to lift, let go while the moving marker is in the green band. Five lifts per set.
  - **Jump rope:** tap on the beat as the rope comes round. Each hit counts, and each tap off the beat cancels one hit (as built; the score is total hits less strays, not a streak).
  - **Punching bag:** tap as fast as you can for 10 seconds.
- **Results:** each game ends with **OK, Good or Great** and the percentage it gave.
- **Stamina is the limit.** Each game costs Stamina, and a tired owner cannot start one. No daily cap and no coin fee.
- **Later levels are slower:** the percentage a result gives shrinks as Strength rises.
- **A walk-in room**, like the Fashion and Décor rooms: walk to a station, press E (or tap), and the game opens in a panel while the owner stands at the station.

## Goals

- Entering the gym from the lane works like entering any other room: door prompt, walk-in room, back to the street by the door.
- Each station starts its game from the keyboard (E, then Space) and from touch (tap the station, then tap the game), at 390 px and on desktop.
- A finished game adds Strength progress and costs Stamina in one save write; a level-up shows on the Strength ring and with a short line from the coach.
- A refused start (too tired, or Strength at its top level) says why inside the workout panel (see Refusals below).
- Everything already in town still works: midnight bedtime from inside the gym fades to bed like the other rooms, and another tab's save during a game is handled the way a store visit handles it.

## Non-goals

- Games that get harder at higher levels (the owner chose fixed difficulty).
- A membership, fees, or opening hours beyond the owner's waking day.
- The owner animating the exercise in 3D. They stand at the station; the game is in the panel.
- Coach conversations beyond a greeting and a level-up line.
- Strength affecting the bag (it stays at 12 slots), guests, staff or prices.

## Anti-goals

- A gym that feels like a chore: a game longer than about 20 seconds, or a result screen that needs more than one press to dismiss.
- Grinding Strength to the top in one evening.
- A game that a phone player cannot win at 390 px.

## The numbers (my calls, agreed in outline by the owner)

| Value | Setting |
|---|---|
| Stamina per game | 15, paid when the game finishes (a game left early costs nothing and gives nothing) |
| Start allowed | Stamina at least 25 (not tired). A game may end with the owner tired |
| Result gains at Strength 1 | OK 5%, Good 10%, Great 15% |
| Slowing | gain = base ÷ (1 + 0.25 × (level − 1)): level 5 gives half the level-1 gain |
| Top level | 10 (Stamina tank 280). At 10 the stations say Strength is at its best and do not start |
| Opening hours | whenever the owner is awake (07:00 to midnight); free |
| Overflow | progress past 100% carries into the next level (so a Great at 95% is not wasted), clamped at the top level |
| Level-up and Stamina | current Stamina rises by 20 with the tank (owner's choice), so the ring does not look emptier at the moment of reward |
| The clock | stops while a game's panel is open, like browsing a catalog (owner's choice); walking about the gym uses time as in any room. Midnight therefore never lands mid-game |

Scoring thresholds for OK / Good / Great per game, and the band width and beat speed, are left to the builder, tuned so a first-time player on a phone usually gets Good and an attentive one gets Great.

## Approaches considered

1. **A walk-in room like the shops (chosen).** A 3D room with three stations and the coach; the game in a DOM panel. Matches every other building, keeps the games accessible, adds little to the 3D scene.
2. A card with three buttons and no room. Quickest, but unlike every other building.
3. Games played in the 3D scene with the owner animated. Prettiest, most work, and more load on a scene whose frame rate cannot be measured in the test browser.

## How it fits the code

- **Room.** `gym` joins `Room` in [interior.ts](../../../src/town/interior.ts), with a theme (wall, floor, trim, the coach's look) and three new `Spot`s: `bench`, `rope`, `bag`, plus `keeper` for the coach at a desk. The room reuses the store room's size, door and walk rules.
- **Game logic** in a new `src/content/gym.ts`, pure and tested: the three games' scoring (input times in, result out), `gymGain(result, strength)`, the costs and the top level.
- **State.** `SalonGame.train(result)` in [salon.ts](../../../src/game/salon.ts) applies the gain and the Stamina cost in one write, refuses when tired or at the top, and levels up with carry-over. No save-version change: `strength` and `strengthProgress` already exist (v14).
- **Panel.** A new `src/ui/workout.ts` draws each game, the result and the refusal, with keyboard and touch input and reduced-motion support (the moving marker and the rope still move, but without easing flourishes).
- **Clock.** The shift-pause check in [main.ts](../../../src/town/main.ts) (today `talk.open || menu.open || iframe.store`) also pauses while the workout panel is open.
- **Town.** [main.ts](../../../src/town/main.ts) opens the gym like a store visit; the "opens soon" card and its Vietnamese strings go, replaced by the room and its strings in [vi.ts](../../../src/i18n/vi.ts).
- **Records.** Landing page Updates entry, project log, town guide, TASKS.

## Requirements from Codex's review (December 24)

Codex reviewed this design against the code; each point below is binding on the build.

1. **Demo and reload.** The demo town (no salon save) has no game, claim or stats, so its gym keeps a card, now explaining how training works and that it needs a salon day. On a real trip the gym is accepted both as a visit and on an `?at=gym` reload; a reload lands outside the gym door with no game in progress and no reward. `gym` stays separate from the catalog `Store` type, and it opens whenever the owner is awake, including 07:00–09:00 and after 17:00.
2. **No shop fallbacks.** Every place that assumes a non-home room has a shop or food host branches for the gym: room decoration, station nearness and click targets, labels and actions. The coach has a greeting-only path that never calls `hostOf` or opens a catalog. Every station, the coach and the door work by touch and by E.
3. **The panel owns input.** From a game's start until its result is dismissed the panel holds all input: the room's walking, room clicks, B (the bag, even through capture) and E do nothing, and the room stops the owner on start. Closing the panel restores the door or station prompt and focus. Before checking the start rule, pending walked metres are settled through `needs()`. A start is refused when `bedLocked()`. A game started at 23:59 holds the clock at 23:59 through its result; dismissing the result lets the clock run on, and at 00:00 the normal gym fade to bed runs once.
4. **One attempt, one game.** An attempt belongs to the `SalonGame` instance and day it started on. Leaving early, leaving the room, a refresh from another tab (before the game is swapped), losing the claim and bedtime all cancel its timers and invalidate its completion; a save loaded from another tab at midnight cancels it at once. At finish it checks, synchronously, that the trip still owns the save and that it is current (both `stillHere()` and `!stale()`), that it is the same game and day, and that no cutoff has started. A late or repeated finish never applies to a refreshed game.
5. **Rewards only after a saved write.** `train()` stages or rolls back `stamina`, `strength` and `strengthProgress` together (today's `keepOrUndo` snapshots only food and money) and returns `'trained' | 'refused-tired' | 'refused-top' | 'unsaved'` (exact names the builder's). The result screen shows a reward only after the one write succeeds; a failed write leaves no level behind, even after a later autosave and reload.

Also from the review, the builder's to settle within these lines:

- **Repair.** `withBody` caps Strength at 10 before computing the tank, and at 10 the ring shows full and "Max".
- **Fractions.** Gains are fractions with a small tolerance at the threshold (ten 10% gains reach a level). Check: at level 1 with 95% progress and 25 Stamina, a Great (15%) gives level 2 with 10% progress (95 + 15 = 110, and the extra 10% carries over as it is) and 30/120 Stamina (25 − 15 + 20); sleeping then gives 120/120 with progress kept.
- **Input hygiene.** A hidden tab or lost focus ends the game with no result and no cost. Key repeat and duplicate synthetic clicks are ignored. A game with no input gives no result (no passive OK). A bench lift held without release ends after a bound.
- **Refusals** show inside the workout panel, which stays visible at every height (the footer `#hint` hides below 520 px).
- **Records** include the landing page's current town copy and the town guide's Stamina and Strength section, not only a new Updates entry.

## Left to the builder

- Station props and the room's look (a bench with a bar, a rope area on a mat, a hanging bag, a desk for the coach), in the town's low-poly style.
- Exact scoring thresholds and timings, within the goals above.
- The coach's name and look (a townsfolk look, English name).
- Panel layout, as long as it fits 390 px, uses icons where the HUD does, and passes the landing gate's contrast rules where it applies.
