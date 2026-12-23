# Men in élan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add eight men to the guest list, mix them into each day through a saved daily roster, and draw men among guests, staff, two hosts and the street's neighbours.

**Architecture:** Profiles stay in `src/content/salon.ts` with a `man` flag. A new `src/game/roster.ts` owns the daily order (pure functions); `Salon.arrive()` reads `people[s.roster[s.arrived]]`. `Person` gets a `man` option that swaps hair, clothes and shoulders on the townsfolk rig.

**Tech Stack:** TypeScript, Three.js, node:test (`npm test`), Vite.

**Spec:** `docs/superpowers/specs/2026-12-23-men-in-elan-design.md`

## Global Constraints

- Customer names stay in English; "élan" in player text, `elan` in identifiers.
- Same menu for everyone: no men's-only services, prices or request paths.
- No save version bump; `roster` is an optional state field. Old saves keep guests, bills and history unchanged.
- At most 15 guests a day; `expected` capped at 15 in `progress.ts`, independent of `people.length`. Guest ids keep the 16-per-day reserve.
- Day 1 roster `[0, 1, 2, …]`; day 2 starts `[0, 1]` (Lily, Mia); day 3 on: seeded shuffle of all profiles.
- Lily, Margot, Celeste and June stay women; Arthur (Décor) and Henry (restaurant) become men.
- Every new player-facing string has a Vietnamese entry in `src/i18n/vi.ts`; no `t()` in `src/game` or `src/content`.
- HUD and controls keep icons over words.
- Codex (`t5q`) reviews before each commit; landing page entry at the top of Updates, checked at 390 and 1280.

## Review Focus

- A legacy mid-day save with a declined or timed-out guest: that guest never returns (Task 2 test).
- A save with its roster deleted or truncated after a shuffled first arrival: no double booking, same result after reload (Task 2 test).
- A hand-made save with `expected` 17: refused (Task 2 test).
- A day with only men or only women at the door: bodies still pose, sit at desks and walk to the till (Task 3 live check, all poses).
- A man's portrait in the consultation and checkout review dialogs (`shopImage`, `src/ui/panels.ts:112,144`): drawn as a man (Task 3 live check; the lookbook shows nail swatches only).

---

### Task 1: Eight men in the guest list

**Files:**
- Modify: `src/content/salon.ts:25-62` (`profile`, `people`)
- Modify: `src/i18n/vi.ts` (new favourites and set names)
- Test: `tests/requests.test.mjs`

**Interfaces:**
- Produces: `people[i].man: boolean` (false for the first 15); `people.length === 23`; men at indexes 15–22.

- [ ] **Step 1: Write the failing test** `every profile asks for real styles and gets three distinct recommendations`:

```js
assert.equal(people.length, 23)
assert.equal(people.filter(p => p.man).length, 8)
assert.deepEqual(people.slice(0, 15).map(p => p.man), Array(15).fill(false))
for (const p of people) {
  assert.equal(p.styles.length, 4)
  for (const id of p.styles) assert.ok(recipes.some(r => r.id === id), p.name + ' ' + id)
  for (const event of ['Christmas', 'Halloween', 'Rainy season']) {
    const picks = recommendations(p.favorites, event)
    assert.equal(new Set(picks.map(d => d.id)).size, 3)
    assert.equal(picks[0].id, p.favorite.id, p.name + ' gets their own signature set first')
  }
}
assert.equal(new Set(people.map(p => p.name)).size, 23)
assert.equal(new Set(people.map(p => p.favorite.id)).size, 23)
```

(`recipes` stores bare ids such as `minimal`; only `asDesign` adds `recipe-`.) If a man's signature set loses to an earlier profile whose `favorite.tags` are a subset of his favourites, change his favourites, not `recommendations`.

- [ ] **Step 2: Run it:** `node --experimental-transform-types --test tests/requests.test.mjs` → FAIL on length 15.

- [ ] **Step 3: Implement.** `profile(..., styles, man = false)` returns `man`. Append, in this order:

| name | favourites | favourite id, title, shade, colour | styles |
|---|---|---|---|
| Ethan | Football, Coffee, Vinyl records | espresso, Espresso Shot, Espresso, #4a3328 | matte, minimal, tortoise, marble |
| Leo | Cats, Skateboards, Comics | graphite, Graphite Line, Graphite, #55585e | chrome, matte, cat, check |
| Marcus | Jazz, Cooking, Old films | oxblood, Oxblood, Oxblood, #5e1f2a | goth, metal, matte, french |
| Owen | Dogs, Hiking, Rain | moss, Moss Trail, Moss, #6f7f55 | clean, matte, marble, micro |
| Daniel | Books, Tea, Chess | ivory, Ivory Page, Ivory, #e9e2cf | minimal, clean, glazed, french |
| Theo | Music, Concerts, Neon signs | midnight, Midnight Set, Midnight blue, #232c4a | chrome, y2k, metal, swirl |
| Jamie | Flowers, Painting, Sunsets | clay, Terracotta, Terracotta, #b9643f | ombre, bloom, aura, matte |
| Sam | Ocean waves, Surfing, Lemonade | tide, Tide Pool, Teal, #2f7f86 | jelly, glazed, ombre, chrome |

Add Vietnamese for every new favourite, title and shade not already in `vi.ts`.

- [ ] **Step 4: Run** `npm test` → all pass (day order unchanged: men are never reached yet because `expected` ≤ 15).

- [ ] **Step 5: Commit** after Codex review of Tasks 1–2 together (see Task 5); keep working.

### Task 2: The daily roster

**Files:**
- Create: `src/game/roster.ts`
- Modify: `src/game/api.ts` (`State.roster?: number[]`), `src/game/salon.ts` (`fresh`, constructor, `arrive`, `nextDay`), `src/storage/progress.ts:114` (cap)
- Test: `tests/roster.test.mjs` (new)

**Interfaces:**
- Produces:
  - `dayOrder(day: number, size = people.length): number[]` — day 1: identity; day 2: `[0, 1, ...shuffle(2..size-1, seed 2)]`; day ≥ 3: `shuffle(0..size-1, seed day)`. Seeded Fisher–Yates on mulberry32(`day * 2654435761 >>> 0`).
  - `rosterFits(s: State, roster: unknown): roster is number[]` — distinct integer indexes in `[0, people.length)`, length ≥ `max(s.arrived, s.expected)`, and every name among `s.guests` and `s.receipts` is `people[roster[i]].name` for some `i < s.arrived`.
  - `settleRoster(s: State): number[]` — returns `s.roster` if it fits; else, when `s.roster` is undefined, the legacy roster `[0 … arrived-1, ...dayOrder(day) without those]` if it fits; else the repair: prefix = `dayOrder(day).slice(0, arrived)` if it covers all known arrivals, otherwise known arrivals' indexes (guests and receipts, sorted by guest id) then `dayOrder(day)` entries not known, up to `arrived`; rest = `dayOrder(day)` without the prefix.
- `Salon.arrive()`: `const profile = people[s.roster![index]]`.

- [ ] **Step 1: Write the failing tests** in `tests/roster.test.mjs` (build saves by ticking a `Salon` with a memory store, as `tests/town-store.test.mjs` does):
  - `day orders`: `dayOrder(1).slice(0, 4)` is `[0,1,2,3]`; `dayOrder(2).slice(0, 2)` is `[0,1]`; for days 1–40 each order is a permutation of `0..22`; `dayOrder(7)` equals itself on a second call; over days 3–30, men in the first 8 slots total between 25% and 45%.
  - `a new day saves its roster and no name repeats`: run days 2–12 with `expected` from the forecast, assert `state.roster` equals `dayOrder(day)` after `nextDay()`, and the day's arrived names are distinct.
  - `a legacy day-2 save keeps its first guests and never brings a declined guest back`: day-2 save, decline Lily at slot 0 (`game.decline`), delete `roster` from the stored JSON, reload; assert the roster starts `[0, 1]` (the legacy prefix), `declined` is still 1, Lily never arrives again in the rest of the day, and a second reload gives the same `roster`.
  - `a legacy day-3+ save keeps a declined Lily in the consumed prefix`: pick the first day ≥ 3 with `0 < dayOrder(day).indexOf(0) < expected` (day 4 with a forecast of 7+ under the proposed shuffle); build an old-order fixture with Lily first (`arrived: 1`, Lily greeted then declined, or timed out; no roster; no guests or receipts left); reload; assert `roster[0] === 0`, `declined`/`missed` unchanged, Lily never arrives again that day, and a second reload gives the same roster.
  - `a roster with an arrived guest moved into a future slot is repaired`: a day-3+ save after the first arrival whose roster is a full, distinct permutation but with that guest's index swapped into slot 1, so the very next arrival would book them (guest present, and again paid); reload; that name is never booked again.
  - `a damaged shuffled roster is repaired without booking a guest twice`: find a day ≥ 3 whose `dayOrder(day)[0] !== 0`; let the first guest arrive; four variants (first guest present / paid × roster truncated to one entry / roster deleted); reload; ticking the rest of the day never books that name again; reloading again gives the same roster.
  - `expected above 15 is refused`: a valid day-2 save with `expected: 17` loads as a fresh game.
- [ ] **Step 2: Run** `node --experimental-transform-types --test tests/roster.test.mjs` → FAIL (module missing).
- [ ] **Step 3: Implement** `roster.ts`; `fresh()` sets `roster: dayOrder(1)`; `nextDay()` sets `roster: dayOrder(s.day)` after the day increments and before `arrive()`; the constructor sets `this.state.roster = settleRoster(this.state)` right after `load`, saving if it changed; `progress.ts` caps `s.expected > 15`.
- [ ] **Step 4: Run** `npm test` → all pass, including the day-2 tests in `salon`, `requests`, `storage`, `restock`, `team` unchanged.

### Task 3: Men's bodies for guests

**Files:**
- Modify: `src/world/people.ts` (`Person` constructor: `man = false` as a 6th parameter; men's hair, beard, clothes, shoulders)
- Modify: `src/world/index.ts:8` (guest `man: boolean`), `src/main.ts:53` (set `man: people[i]?.man ?? false`), `src/world/scene.ts:210` (pass `guest.man`), `src/world/shop-image.ts:8-9` (portrait `man`)
- Test: `tests/people.test.mjs` if a `Person` test exists, else a node test that builds `new Person(new T.Group(), i, 'guest', undefined, undefined, true)` for i 0–8 and asserts it has no skirt hem (`hem` undefined) and poses without throwing (`pose` for walk, sit, idle).

**Interfaces:**
- Consumes: `people[i].man` (Task 1).
- Produces: `new Person(parent, person, role, look?, uniform?, man = false)`.

- [ ] **Step 1: Write the failing test** above.
- [ ] **Step 2: Run** it → FAIL (men still get skirts and hair ties).
- [ ] **Step 3: Implement.** When `man`: torso shoulders ×1.13, hips ×0.96 (as `owner-model.ts:297-298`); five short hair styles by `index % 5` (crop, side part, curls, buzz, tied-back); stubble or beard on indexes 1, 4 and 7; no ribbons, bows or skirts; trousers, and shirt / knit / jacket details by `index % 3`; glasses rule unchanged. Guests' complexion and colours still come from `index % 9`; the scene stops folding `guest.person` with `% 9` before passing it, and `Person` folds internally.
- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit --pretty false` → pass, exit 0.
- [ ] **Step 5: Live check** (Playwright MCP, `browser_resize`, seed a day-3+ save from Node with at least two men): screenshots of men at the door, bench, desk and till; open a man's consultation and his checkout review and check the portrait (`shopImage`) is drawn as a man from his profile's flag.

### Task 4: Men among staff, hosts and neighbours

**Files:**
- Modify: `src/world/scene.ts:252-257` (technicians at odd indexes and the cashier get `man`), `src/town/interior.ts:29-35` (`theme[store].man`: decor and restaurant true), `src/town/walkers.ts:94-106` (`man` on strollers person 2, 5, 8 lanes and the first stander)
- Modify: `src/content/shopkeepers.ts`, `src/content/food-hosts.ts` only if a line about Arthur or Henry uses "she/her"
- Test: none new (rendering only); live check.

**Interfaces:**
- Consumes: `Person(…, man)` (Task 3).

- [ ] **Step 1: Implement** the flags above.
- [ ] **Step 2: Grep** `src/content src/i18n` for "she\|her" near Arthur and Henry; fix any that apply.
- [ ] **Step 3: Run** `npx tsc --noEmit --pretty false` and `npm test` → pass.
- [ ] **Step 4: Live check:** salon with a second junior, a senior and a cashier; street (strollers and stander); Décor and restaurant interiors; town fps unchanged versus before (Playwright MCP, as in the town fps memory).

### Task 5: Landing, docs, review, ship

**Files:**
- Modify: `index.html` (new top Updates entry dated 2026-12-23; lookbook/feature text if it says every guest is a woman), `docs/project-log.md` (entry), `TASKS.md` (checklist), `docs/stores-town-story.md` only if it lists guests or hosts.

- [ ] **Step 1:** Write the landing entry and log entry; keep `index.html` CRLF (stage with `git hash-object -w --no-filters` + `update-index --cacheinfo`).
- [ ] **Step 2:** Run the landing gate (`verify_states.mjs` and the receipt wrapper) → `OK` and `true`; check 390 and 1280.
- [ ] **Step 3:** Send the whole diff to Codex (`t5q`); fix blockers; repeat until none.
- [ ] **Step 4:** `npx tsc --noEmit --pretty false`, `npm test` → exit 0; commit (spec, plan and code together), push `main`.
