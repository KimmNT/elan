# Men in élan · design · December 23, 2026

## Why

The owner noticed every guest, staff member and neighbour is a woman. They want men too, ordering from the same menu as everyone else. The owner can already be a man; nobody else can.

## Goals

- About one guest in three is a man, on ordinary days, not only on the busiest ones.
- Some hired staff, two shopkeepers and some neighbours on the street are men.
- Men ask for anything on the menu, leaning towards plain, clean, matte and dark sets through their own styles.

## Non-goals

- No men's-only menu, no new services, no prices that differ by guest.
- Lily, the tutorial day and the story stay as they are.
- No new body rig: men reuse the townsfolk rig (`src/world/people.ts`) with their own hair, clothes and shoulders.

## Anti-goals

- Changing who is already waiting, or any bill or history, in a saved day.
- Men drawn as a joke or a stereotype. They are ordinary regulars.

## Approaches (picked: same menu)

- **Same menu, own tastes** (picked by the owner): men are regular `people` profiles with favourites and `styles`, so every existing request, recommendation and trend path works unchanged.
- A short men's list (buffed, clear, dark colours only): rejected; less variety and a second ordering path.

## Design

**Guests.** Add eight men to `people` in `src/content/salon.ts` after the fifteen women, each with an English name, three favourites, a signature set and four `styles` from existing recipe ids. The leaning comes from styles such as `minimal`, `clean`, `matte`, `chrome`, `goth`, `metal`, `tortoise`, `marble`, with one warmer or playful style each so they are not all alike. Each profile gets `man: true`. Proposed names: Ethan, Leo, Marcus, Owen, Daniel, Theo, Jamie, Sam.

**Who comes when.** Today guest `n` of a day is always `people[n]`, and at most 15 come a day (the forecast tops out at 15), so men appended at the end of the list would never be chosen. Instead each day has a fixed **roster**: an order of profile indexes that `arrive()` reads by `arrived` (`people[roster[arrived]]`), so a guest who was declined or walked out can never come back that day.

- Day 1: `[0, 1, 2, 3, …]` (Lily, Mia, Annie, Lucy), as today.
- Day 2 starts Lily, Mia, as today (Lily's December consultation and Mia's request depend on it), then a seeded shuffle of the other 21 profiles.
- Day 3 on: a seeded shuffle of all 23 by day, so a typical day of 6–9 guests has 2–3 men.
- The roster is built when the day opens (`nextDay`, and the new game) and saved as an optional state field. No save version bump.
- Added after code review (Codex): each day also saves an optional `rosterFrom`, the number of guests who came in the old fixed order before the day had a roster (0 for days that open with one, `arrived` when a legacy day migrates). The roster is `[0 … rosterFrom-1]` followed by the day's order without those, so a lost, truncated, swapped or non-list roster is rebuilt exactly even after guests were declined or walked out, who leave no trace in the save. A valid `rosterFrom` (an integer from 0 to `arrived`) whose rebuilt roster passes validation wins over the saved roster. A save is a legacy day only when both fields are missing.
- A save missing both `roster` and `rosterFrom` is a legacy day: on load it gets `[0 … arrived-1]` (the guests who already came, in the old order) followed by the day's order with those removed, and that roster is saved, so a reload never reinterprets later arrivals. This legacy roster must pass the same validation as a saved one; if any of today's guests or receipts falls outside its first `arrived` entries, the repair below is used instead.
- Validation: if present, the roster is a list of distinct valid profile indexes, at least `max(arrived, expected)` long, and every name among today's guests and today's receipts is in its first `arrived` entries (the guests who already came).
- A damaged roster (one that fails that check) is repaired from what the save shows, never the legacy way: the first `arrived` entries are the day's seeded order if its first `arrived` profiles include every known arrival; otherwise every known arrival (guests and today's receipts, by guest id) followed by seeded-order profiles that are not known arrivals, until there are `arrived` entries (they stand for the missed and declined guests, who don't come back). The rest is the seeded order without those. The repaired roster is saved.

**Guest cap.** `expected` gets its own cap of 15 in `progress.ts` (today it is `people.length`, which would allow 23 and collide with the 16-id-per-day reserve: guest 17 on day 2 would take day 3's first id). Guest ids keep that reserve.

**Bodies.** `Person` gets a man flag (a field on the profile, a `man` option for townsfolk and staff). A man has broader shoulders, short hair styles (crop, side part, curls, buzz, a tied-back one), stubble or a beard on some, trousers with a shirt, knit or jacket, no hair ties or skirts. `main.ts` already passes the profile index; the scene stops folding it with `% 9` and reads complexion and colours by `index % 9` while the man flag comes from the profile. Guest portraits in the shop image follow the same flag.

**Staff and town.** Every other technician hire alternates woman/man (the second junior, a senior); the cashier becomes a man; the greeter and cleaner stay. In town, Arthur (Décor, `src/content/shopkeepers.ts`) and Henry (restaurant, `src/content/food-hosts.ts`) already have men's names but are drawn with the women's body; they become men. Margot, Celeste, June and Lily stay women. Three of the seven strollers and one stander become men. Shopkeeper lines are checked for gendered words.

**Text.** Favourites and set names are new player-facing strings with Vietnamese entries. No gendered wording is added; existing strings that say "she" or "her" about any guest are checked.

**Saves.** No save version change: guests store names, `known()` accepts the longer list, and the roster and `rosterFrom` are optional fields. Old saves load with their guests, bills and history unchanged.

## Checks

- Tests: day 1 order unchanged; day 2 starts Lily, Mia (existing day-2 tests keep passing unchanged); over days 2–30 men make up about a third of arrivals and no name repeats within a day; a legacy day-2 save with Lily declined at slot 0 loads, keeps its counts, never brings Lily back, and a second reload gives the same later arrivals; a day-3+ save whose roster is truncated after the first arrival (that guest present, and again with that guest paid), or whose roster field is deleted, is repaired without booking that guest again, and reloads the same way; a save with `expected` 17 is refused; every profile has valid styles and gets three distinct recommendations.
- Live: salon screenshots with men at the door, bench, desk and till; town street and both interiors; landing page entry and lookbook at 390 and 1280.

## Left to the builder

The exact shuffle, hair and beard shapes, colours, which favourites and signature sets each man gets.
