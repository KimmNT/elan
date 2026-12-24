# A town in three rows Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fold the town's single 12-lot street into three rows of five lots (back, middle, front) with a lane, a canal with two bridges, the park in the front row, a gym lot and four shops for rent.

**Architecture:** A new pure module `src/town/layout.ts` becomes the one source of where every lot, row, pavement, bridge and door is. `paths.ts`, `camera.ts`, `walk.ts`, `walkers.ts`, `street.ts` and `map.ts` read it instead of their own literals. `street.ts` draws each row into its own `T.Group` (row-local coordinates, the group moved to the row's depth) with per-row materials, so `map.ts` can fade a row that covers the owner.

**Tech Stack:** TypeScript, Three.js, Vite, `node --test` (tests import `.ts` directly).

**Spec:** [docs/superpowers/specs/2026-12-24-three-row-town-design.md](../specs/2026-12-24-three-row-town-design.md)

## Global Constraints

- Layout, west to east: back `home, gym, rentBack, decor, rentNorth`; middle `supply, shop, salon, fashion, rentEast`; front `restaurant, cafe, park, cityhall, library`. (`shop` is "the shop next door", directly west of élan, and keeps its scene; `rentBack`/`rentNorth` are new "For rent" lots; `rentWest`/`rentEast` keep their ids.)
- Every row faces south (doors toward the camera) with its pavement in front. Lane = back row's pavement. Canal between middle and front rows; the arched bridge lands in the park, the second bridge in a gap between two front-row lots.
- The park keeps its fountains, benches, flower borders and lawns, about two shop lots wide, reaching further south than the shops.
- Walking view: a row fades only while it covers the owner. Map views never fade; every row's roof and sign show above the row in front.
- Camera keeps today's zoom and angle (elevation 0.545, turn 0.135).
- No save change, no new rooms, no gym gameplay. `?from=salon` arrives at élan's door, `?at=home` at home.
- Player text in English keys with Vietnamese in `src/i18n/vi.ts`; "élan" in player text. Customer names stay English.
- Edit with Edit/Write only. Work and push on `dev` only, after Codex (t5q) review. Landing entry + project log in the same change.

## Review Focus

1. Midnight walk home from the far corner of the front row (library or `rentEast`'s far side) must reach home over a bridge and round a row end, not stall: a test routes from the front row's east end to `stops.home`.
2. A click on a building in another row walks there by itself: a test routes from élan's door to every stop and back.
3. The owner on the lane behind the middle row stays visible: a test says `rowsCovering` returns the middle row there, and none at élan's door.
4. A blocked or off-map click near the new row ends lands on nearby ground or does nothing (as today): a test clicks just north of the back row and far east of the front row.
5. Phone-width map views can still reach the whole town: a test frames the overview at 390 × 844 and checks every lot's sign is inside the panned range.

---

### Task 1: The layout module

**Files:**
- Create: `src/town/layout.ts`
- Test: `tests/town-layout.test.mjs`

**Interfaces:**
- Produces:
  - `type RowId = 'back' | 'middle' | 'front'`
  - `type Place = 'home' | 'gym' | 'rentBack' | 'decor' | 'rentNorth' | 'supply' | 'shop' | 'salon' | 'fashion' | 'rentEast' | 'restaurant' | 'cafe' | 'park' | 'cityhall' | 'library'` (the old `rentWest` is renamed `rentBack`; see Step 3).
  - `rows: Record<RowId, { z: number; west: number; east: number; lots: Place[] }>`: `z` is the row's offset (middle 0, back −14, front +20), and `west`/`east` are the pavement's x extent.
  - `places: Record<Place, { x: number; y: number; z: number; row: RowId; name: string }>`: `z` is the world z of the facade, as today. `y` is the pin height. The names are today's names plus `gym: 'Gym'`, and `'For rent'` for every rental.
  - `stops: Record<Place, Point>`: each door's arrival spot on its row's pavement. Middle-row stops keep today's z, and back/front stops add their row's offset.
  - `bridges: { x: number; arched: boolean }[]`: the arched bridge at x 4, the second at −17.5.
  - `rowsCovering(owner: Point, height?: number): RowId[]`: the rows south of the owner whose highest roof projects above the owner's head on screen (camera elevation 0.545).

- [ ] **Step 1: Write the failing tests** in `tests/town-layout.test.mjs`:
  - `three rows of five, west to east, as the owner laid them out`: `rows.back.lots` equals `['home','gym','rentBack','decor','rentNorth']`; middle equals `['supply','shop','salon','fashion','rentEast']`; front equals `['restaurant','cafe','park','cityhall','library']`. The x of each row's lots strictly increases. `places.salon.x === 0`, `places.salon.row === 'middle'`.
  - `four shops for rent and the gym beside home`: four places have the name `'For rent'`; `places.gym.row === places.home.row`; `|places.gym.x - places.home.x| <= 6.5`.
  - `rows face south with the lane north of the middle row and the front row across the canal`: `rows.back.z < rows.middle.z < rows.front.z`; `rows.front.z - rows.middle.z >= 16`.
  - `rowsCovering`: `[]` at `stops.salon`; includes `'middle'` at `{ x: 0, z: rows.back.z + 2.5 }`; `[]` at `stops.library`.
  - `every stop sits on its own row's pavement`: for every place except `park`, `rows[row].z + 1.2 <= stop.z <= rows[row].z + 4.18`.

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test tests/town-layout.test.mjs`
Expected: FAIL, cannot find module `layout.ts`.

- [ ] **Step 3: Implement `src/town/layout.ts`**

Lot x values: middle and back rows at −12, −6, 0, 6, 12. Front row: restaurant −21, café −14, park centred at 0 (x −10 to 10), City Hall 14, Library 21. Front row offset +20, so its backs (about 15.8) stand on the lawns south of the canal and its roofs stay below the main pavement on screen. The park spans from the canal to the front pavement. Ruling to ledger: the west rental (`rentWest`) becomes the back row's `rentBack`. Its id is renamed, because the street's old west lot no longer exists. Grep `rentWest` and update every user.

- [ ] **Step 4: Run them to verify they pass**

Run: `node --test tests/town-layout.test.mjs`
Expected: all pass.

### Task 2: Walking ground and routes from the layout

**Files:**
- Modify: `src/town/paths.ts` (whole file)
- Modify: `tests/town-paths.test.mjs` (rewrite for three rows)

**Interfaces:**
- Consumes: `rows`, `places`, `stops`, `bridges` from Task 1.
- Produces: the same exports as today, so callers stay unchanged: `walkable(p)`, `floorHeight(p)` (arched rise on the x 4 bridge, flat planks on the second), `move`, `route`, `standing`, `streetTrees`. Remove `streetWest`/`streetEnd`, and move their users to `rows`.

Walkable ground is the union of:
- three pavements (`rows[r].z + 1.2 … + 4.18`, x from `west` to `east`);
- two row-end connectors at x ±16.5 (width 1.8), from the lane down to the middle pavement;
- both bridges and their landings;
- the park region (|x| ≤ 9, from the canal to the front pavement);
- the front-row gap path at x −17.5.

Boxes: each lot's footprint, the canal, and the lawns outside the park and the paths. The quarter-unit grid's z range covers the back row to the front pavement.

- [ ] **Step 1: Rewrite the tests** in `tests/town-paths.test.mjs` (same harness style):
  - `every door is on open ground with clearance`: `walkable(stops[p])` for every place.
  - `every building can be reached from élan's door and back`: `route(stops.salon, stops[p]).length > 0` and the reverse, for every `p`.
  - `midnight walk home from the front row's far east`: `route({ x: rows.front.east - 0.5, z: rows.front.z + 2.5 }, stops.home).length > 0`. Every leg stays walkable, sampled every 0.1.
  - `the walk from élan stays short: under 30 on this side of the canal, under 40 across it`: the summed route length from `stops.salon` to every stop, first leg included (`[stops.salon, ...route(...)]`), is < 30, or < 40 for the front row and the park. *Revised during the build:* the original < 37 for every stop omitted the first leg; the owner chose an alley beside élan, and the split limits are my ruling (see the spec).
  - `blocked and off-map clicks`: a click at `{ x: 0, z: rows.back.z - 3 }` (inside the back row) routes to nearby ground; `{ x: 60, z: 0 }` returns `[]`.
  - `both bridges carry the walker over water; railings and water do not`: `floorHeight` > 0.3 mid-span on x 4; `floorHeight` ≥ 0.08 on x −17.5 mid-span; `move` from the middle pavement straight south at x −8 stops before the canal.
- [ ] **Step 2: Run:** `node --test tests/town-paths.test.mjs`. Expected: FAIL (old ground).
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run:** `node --test tests/town-paths.test.mjs tests/town-layout.test.mjs`. Expected: all pass.

### Task 3: The camera follows the owner between rows

**Files:**
- Modify: `src/town/camera.ts`
- Modify: `tests/town-camera.test.mjs`

**Interfaces:**
- Consumes: `rows`, `places` from Task 1.
- Produces: `frameTown(camera, width, height, focus, overview, depth)`, signature unchanged. `townWest`/`townEast` come from the layout's extents. Add `export const townNorth: number, townSouth: number`.

The walking view clamps x to the town's extent, as today. The depth follows the owner's z across all three rows. The roof rule (keep roofs in view on a pavement) applies per row: it uses the roofs of the row the owner is on. The spire rule moves with City Hall, which is now in the front row. Overview:
- On wide screens it fits the whole town (x and z extents).
- On tall screens it keeps today's width.
- `map.ts` pans it in x and z.

- [ ] **Step 1: Rewrite the tests:**
  - `walking keeps the owner in view on every row`: for each of `stops.salon`, `stops.home`, `stops.library`, and a lane point, the owner's projected point is inside the frustum at 1280 × 720 and 390 × 844.
  - `walking on a wide screen still shows about four buildings`: the visible width at 1280 × 720 is between 22 and 30 units.
  - `the map views show every building's sign on wide screens`: at 1920 × 1080 overview, each `places[p]` sign point (x, 3.3, z + 0.94) projects inside the frustum.
  - `phone-width map views can pan to every sign`: at 390 × 844 overview, there is a pan position (focus, depth) that shows each sign.
- [ ] **Step 2: Run:** `node --test tests/town-camera.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** `node --test tests/town-camera.test.mjs`. Expected: pass.

### Task 4: Draw the three rows

**Files:**
- Modify: `src/town/street.ts`. Drop its `places`; re-export `places` and `type Place` from `layout.ts` so imports keep working.

**Interfaces:**
- Consumes: `rows`, `places`, `bridges`, `streetTrees` from Tasks 1–2.
- Produces: `makeStreet(scene)` also returns `rows: Record<RowId, { group: T.Group; materials: T.Material[] }>`. Each row's buildings, signs and pavement props sit in its group. Each row uses its own clones of the shared materials, so setting `opacity` and `transparent` on one row's list fades only that row.

What to draw:
- **Buildings:** each one at its layout x, with its row-local z as today (front −0.6), inside the row's group placed at `rows[r].z`. Batches are keyed by row as well as by shape and material; flush each row into its group.
- **New buildings:**
  - The gym: brick red front, large windows, a dumbbell painted on the sign. Its sign reads "Gym", and the player text says it opens soon.
  - `rentNorth`: `forRent()` in the back row.
- **Scenery:** the lane's pavement, the second bridge (flat planks with railings at x −17.5), and the front row's pavement. Lawns stay outside the park, and trees stand in the gaps between lots on every row. The neighbouring blocks frame the town on all sides.
- **The park:** fountains, borders and benches keep today's positions.
- **Ruling to ledger:** move the "shop next door" pedicure-spa preview scene from x 6 to x −6 with its lot.

- [ ] **Step 1: Verify** with `npx tsc --noEmit --pretty false` (exit 0). There's no unit test; Task 5's live check covers drawing.

### Task 5: Wire the town to the new layout, and fade covering rows

**Files:**
- Modify: `src/town/walk.ts` (stops from the layout)
- Modify: `src/town/walkers.ts` (strollers on all three pavements; standing people at their buildings)
- Modify: `src/town/map.ts` (pins at `places[p].z`; per-frame fade; overview pans in z)
- Modify: `src/town/main.ts` (pins and cards for `gym` and `rentNorth`; the card side uses the layout; `rentWest` renamed)
- Modify: `src/i18n/vi.ts` (`'Gym': 'Phòng tập'`, plus any new card text)

**Interfaces:**
- Consumes: `rowsCovering(owner)` from Task 1; the `rows` groups and materials from Task 4.

The fade:
- Each frame on foot, rows in `rowsCovering(walk.position)` ease their materials' opacity toward 0.25; other rows ease back to 1.
- When a row is fully back to 1, set `transparent = false` again, so the normal look keeps its depth sorting.
- The map views force 1 everywhere.
- Reduced motion jumps straight to the target.

- [ ] **Step 1:** `npx tsc --noEmit --pretty false` exits 0; `npm test` passes.
- [ ] **Step 2: Live check in Playwright** (`http://localhost:5173/town.html?from=salon`; bring the page to the front). Save screenshots under `.playwright-mcp/t3r-*.png`, then open each:
  - from élan, walk into every room and come back out;
  - from each row, click a building in another row and watch the owner arrive;
  - stand on the lane behind élan: the middle row fades and the owner shows;
  - seed 23:55 and stand at the library: midnight walks the owner home;
  - both map views at 1280 and 390;
  - fps in the walking view, compared with the street (`elan-town-fps-probe` method).

### Task 6: Records, review, commit

**Files:**
- Modify: `index.html` (dated Updates entry; town feature text; check at 390 and 1280; gate + receipt)
- Modify: `docs/project-log.md`, `docs/stores-town-story.md` (street order line, rentals, gym lot), `TASKS.md`

- [ ] **Step 1:** Run `npx tsc --noEmit --pretty false`, `npm test` and `npx vite build`. All must exit 0.
- [ ] **Step 2:** Codex (t5q) review of the whole diff. Fix any blockers, then commit `feat: a town in three rows` and `git push origin dev`.

Ruling: no commit per task. The town is broken between Tasks 2 and 5, and every commit on `dev` needs Codex review, so the change is one reviewed commit.
