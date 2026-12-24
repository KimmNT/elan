# Stamina, and the Strength ring

Step 2 of Stamina and Strength. Step 1 was [home and the daily clock](2026-12-23-home-and-daily-clock-design.md). Step 3 is the gym.

## Intent

The owner gets tired from walking, and a night's sleep gives the energy back. This makes walking around town feel like it costs something small, and gives the bed a reason to matter. Strength is how fit the owner is over time. In step 3 the gym raises it, and a stronger owner can walk further before getting tired. Like hunger and thirst, both stats change how the owner feels and moves, never the business: guests, staff and prices stay the same.

The owner decided on December 24:

- Only walking drains Stamina. Standing, painting and time passing do not.
- Sleeping refills Stamina to full.
- Every step costs the same. Strength sets the size of the Stamina tank, so a stronger owner takes longer to get tired.
- Every stat shows as a ring, in the style of the hunger and thirst rings. This applies to Stamina and Strength now, and to any later stat.

This replaces the earlier plan in [the stores and town story](../../stores-town-story.md#home-and-the-daily-clock). That plan had Stamina draining through the day and Strength slowing the drain.

## Goals

- A Stamina stat with a ring on the stats bar, in the salon and in town.
- Walking anywhere costs Stamina: the salon floor, the street and every room.
- Below the low line the owner walks slower and frowns, like low hunger or thirst. A one-time note says "You’re getting tired".
- Going to bed refills Stamina to the maximum.
- A Strength ring that shows the level in its centre and fills toward the next level. It starts at level 1, empty.
- Save version 14, with older saves starting at full Stamina and Strength 1.

## Non-goals

- The gym building and its workout. Step 3 adds them and gives Strength its first way to grow.
- A separate tired face. Low Stamina uses the existing frown.
- Any effect on the business: guests, staff, prices, ratings.
- A different bag size. The bag stays at 12 slots.

## Anti-goals

- Getting tired just by running a normal shift and a shopping trip, so the owner is always slow. A usual day should end tired, not reach low by noon.
- The owner stopping, fainting, or being refused actions at 0. Low only slows and frowns.

## Numbers (my calls; tune in the live check)

| | Value | Why |
|---|---|---|
| Stamina maximum | 100 + 20 per Strength level above 1 | Level 1 holds 100, level 3 holds 140 (the example the owner agreed to) |
| Low line | below 25 points, the same for every maximum | Same drop speed with a bigger tank means a longer walk before low |
| Drain | 0.08 Stamina per metre walked | At street pace (3.65 m/s), full to low takes about 4.3 minutes of nonstop walking, about 12 lengths of the street |
| Slower walk | ×0.8 when low, stacking with hunger and thirst | Same rule as the other stats |
| Strength | level 1, with progress 0 toward level 2 | Step 3 decides how the gym fills it |

The drain counts the owner's real movement. A blocked step or standing still costs nothing.

## Approach

**Considered:**

1. **Count distance walked, reported by each page (chosen).** Each walker (salon floor, street, rooms) already moves the owner's position each frame. Each one adds up how far the owner moved. Every frame the page passes that distance to `game.walk(metres)`, which drains Stamina and lets the normal autosave keep it. This is accurate wherever the owner walks, and the game model stays the single place that changes a stat.
2. **Drain per second while a walk key or path is active.** This is simpler, but it charges the owner for walking into a wall and needs its own rule for each speed.
3. **Drain per trip (leaving the salon, entering a store).** This is cheap, but walking around the salon floor would cost nothing, which goes against "just walking".

## Design

- **State.** Add `stamina` (0 to the maximum), `strength` (a whole level, at least 1) and `strengthProgress` (0 to 1) next to `hunger` and `thirst`. Loading clamps damaged values and fills in defaults, in the way `withNeeds` does today.
- **Content.** In `food.ts` (or a new `body.ts` beside it): `staminaMax(strength)`, `staminaPerMetre`, `isTired(stamina)`. `walkFactor` and `unhappy` also take Stamina into account.
- **Game.** `walk(metres)` lowers Stamina, never below 0, and only for a positive finite distance. `sleep()` sets Stamina to `staminaMax(strength)` in the same single write it already makes.
- **Pages.** The salon scene, the street walker and the room walkers each report the distance the owner moved. `main.ts` (the salon) and `town/main.ts` pass it to `game.walk`, but not while the owner is away, asleep, or in another page's tab.
- **Rings.** The stats bar draws its rings from one list: hunger, thirst, Stamina and Strength. The Stamina ring uses a lightning-bolt icon and the same low warning as the others. The Strength ring uses a dumbbell icon, shows the level number in its centre, and fills with `strengthProgress`. The words go in `aria-label` and `title`, such as "Stamina 62 of 100" and "Strength level 1". Vietnamese strings are added for each.
- **Docs.** The story doc gets the decided rules. The landing page gets an Updates entry and the stats card. The project log gets an entry.

## Left to the builder

- The exact icons, from lucide (already in use).
- Whether the Strength ring's centre number replaces its icon or sits under it. It has to fit at the current ring size, 390 px included.
- The final drain value, after the live check. Measure a normal day (one shift plus a town trip), which should end above the low line.

## Depends on

The hunger and thirst ring work in `src/ui/bag.ts` and `src/ui/bag.css` belongs to Codex and is not committed yet. Codex commits it first, and the Stamina and Strength rings are built on top of it.
