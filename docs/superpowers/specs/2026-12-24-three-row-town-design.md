# A town in three rows

Agreed with the owner on December 24, 2026; the owner approved this design ("Its great, lets implement it") after swapping the Library into the front row. It comes before step 3 of Stamina and Strength (the gym), because the gym needs a lot in the new layout.

## Intent

The town has grown to thirteen buildings and a park. Standing in one straight line of twelve lots, it no longer feels like a place: the far ends are a long walk apart, and nothing faces anything else. The owner asked to fold the town into three rows, like a small neighbourhood, so the town reads as a place with a centre (élan) and short walks between the things you visit together.

## The layout (owner's)

```
 back row    [ Home ][ Gym ][ For rent ][ Décor ][ For rent ]               ← your own life
             ─────────────────── lane ───────────────────
 middle row  [ Supply ][ For rent ][ élan ][ Fashion ][ For rent ]          ← work and shopping
             ═════════════ canal, two bridges ═════════════
 front row   [ Restaurant ][ Café ][ park ][ City Hall ][ Library ]         ← eat, rest, paperwork, reading
```

- Three rows of five lots, west to east as drawn. The park takes one lot of the front row.
- **Four shops for rent.** The owner added a fourth, then swapped the Library into the front row beside City Hall, so its back-row lot is for rent. The one directly west of élan is "the shop next door", which keeps its existing scene and its story ([A house for rent or sale](../../story.md#1-a-house-for-rent-or-sale)). The other three say they open soon, as today.
- The **gym** gets the back-row lot beside home. Until step 3 it is a building that says it opens soon, like the other buildings without rooms.
- élan sits in the middle of the town. A lane separates the back and middle rows; the canal, crossed by two bridges, separates the middle and front rows.

## Goals

- Every building, room and walk that works today still works: entering a room, the bed and the midnight walk home, the café and restaurant, the shop next door, the map views, the bag and the stats rings.
- Walking from élan to any building stays short. *Revised during the build:* counted properly, five walks were longer than today's walk to the far end of the street (about 37). **The owner chose to add an alley** between élan and the shop next door, straight through to the lane, rather than accept them. **My ruling** on the remaining target: under 30 on élan's side of the canal, under 40 across it, because the restaurant (39) and the café (38.5) depend on the bridges, which the alley cannot shorten. The owner keeps every road as it is (no more alleys or bridges).
- The owner can always see themselves. A row of buildings standing between the camera and the owner never hides them.
- The town stays smooth: the walking view holds the frame rate the street has today on the owner's machine (60 frames a second in Playwright).
- It works at phone width (390 px) and on desktop, like the street does.

## Non-goals

- No gym gameplay (step 3), no new rooms or interiors, no new story for the new rental shops.
- No change to stores, prices, the clock, Stamina or the save. Walking still drains Stamina by the metre.
- No multi-store simulation.

## Anti-goals (a failure even if it works)

- The owner walks behind a row and disappears, or a door can't be seen or clicked.
- Getting from one row to another feels like a maze: a click on a building in another row must walk there by itself, over a bridge or along the lane, as clicks do today.
- The map views show only part of the town, or the town no longer looks like the same warm riverside neighbourhood.
- A frame-rate drop in the walking view (the owner noticed one before, see the town frame-rate note in the project log).

## Constraints

- The camera rule in the [playable brief](../../first-playable.md) is about the salon. The town camera already follows the owner along the street and down into the park; it now follows them between rows too.
- The camera looks north and down (0.545 rad) from the south. A building about 6.5 units tall hides roughly 11 units of ground behind it, so any row in front of the owner can cover the street the owner is on.
- Customer names stay in English; player-facing text says élan.
- Every change ships with a dated landing page entry, a project log entry and Codex review, and goes to `dev` only.

## Approaches

The owner chose the shape in the conversation: one long street (today), two rows across the canal (the December 18 grid applied to the town), or **three rows** (chosen). Three rows keep each row to five lots, so the ends come closest, at the price of more walking up and down and rows that can hide each other. Grouping the rows by purpose (your life, work, eating and paperwork) was my proposal, and the owner approved it with the fourth rental added.

For rows hiding each other, I considered:

1. **Space the rows far apart** (more than 11 units of street between them). Nothing ever hides, but the town grows tall, walks between rows get long, and the view shows a lot of empty street.
2. **Fade the row in front** while the owner is behind it: its buildings turn see-through (or drop their upper floors) so the owner and the doors behind stay visible. The rows stay close.
3. **Turn the camera** to look along a row instead. That changes the look the owner likes.

**My call: 2**, with rows spaced so the street in front of each row is clear at normal walking depth, and the row in front fades only while the owner is behind it in the walking view. The front row has no row in front of it, so it never needs to fade.

## Decided how

- Each row faces south (doors toward the camera), as the street does today, with its own pavement in front. The back row's pavement is the lane; the middle row's is today's main street along the canal's north bank. The front row's pavement runs along the front of its buildings, south of them, with the canal behind the row. *(My call, from the builder check: a pavement on the canal's south bank would turn the front row's backs to the camera and hide every door.)*
- **The park keeps its fountains, benches, flower borders and lawns.** Its lot is wider than a shop lot (about two shop lots) and reaches further south than the shops. Both bridges come down on the front row's side of the canal: the arched bridge into the park, and a second bridge into a gap between two front-row lots. Paths through the park and the gap join the front row's pavement. The canal stays the town's water, so Lily's "look across the water" still holds. *(My call.)*
- Clicks and the midnight walk home route across rows by themselves, using the lane and the two bridges. The walk home starts from wherever the owner is.
- Neighbours stroll all three pavements, and the people who stand still move with their buildings (outside Décor, on the library steps, at a restaurant table, at the polish racks, by the mannequins, at City Hall).
- The map views (3D map and Illustrated) show the whole town on wide screens. On tall screens they pan with a sideways or up-down drag, as the street does now. **The map views do not fade rows.** Every building keeps its pin and sign, and the rows sit far enough apart that each row's roof and sign show above the row in front, so every building can be seen and picked from its pin. Doors are a walking-view concern; the map picks buildings by pin. *(My call: permanently see-through rows would lose the warm look the anti-goals protect.)*
- The camera keeps today's zoom and angle. It follows the owner along a row and moves to the next row when the owner crosses.
- Town URLs keep working (`?from=salon`, `?at=home`): arriving from the salon puts the owner at élan's door, and `at=home` at home.

## Left to the builder

- Exact lot coordinates, row spacing, where the bridges and the lane's ends sit, and how far each row's fade goes, within the goals above.
- Whether the path finder is a grid search over free ground (as rooms use) or a small graph of pavement, lane and bridges.
- How the existing street props (trees, lamps, flower beds, the bicycle, the boat) are spread over the new rows.
- Which views each test covers. The street tests (`tests/town-paths.test.mjs`, `tests/town-camera.test.mjs`) change with the layout.

## Checks before handing over

- Walk to and into every room from élan; sleep at home; let midnight walk the owner home from the far corner of the front row.
- Click a building in another row from each row and watch the owner arrive.
- Stand behind each row: the owner and the doors stay visible.
- Frame rate in the walking view on the owner's machine (Playwright), compared with today's street.
- Both map views at 1280 and 390 px.
