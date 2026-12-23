# Phase 4: hunger, thirst and the bag

Status: approved by the owner · 2026-12-23. Codex design review: four blockers fixed, none left. Built 2026-12-23 (see the [project log](../../project-log.md)); the hosts are Henry (restaurant) and June (café).

## Why

The owner wants the trip into town to have an everyday reason, and coins to have a regular use once the salon is unlocked. The owner gets hungry and thirsty while working. Food and drinks bought in town go into a **bag**, so the owner can eat later, in the salon or in town. The bag is also the place where story items will live later: things characters give the owner or ask for. Building it now, around food, means the bag has a use from the first day.

Background: [stores, town and story](../../stores-town-story.md), sections "Hunger, thirst and the stats bar" and "The bag".

## Goals

- The owner has **hunger** and **thirst**. Both fall while salon time passes and are shown in a small **stats bar**, in the salon and in town.
- When either is low, the owner **walks slower** and shows an **unhappy face**, in the salon and in town.
- The **restaurant** sells meals and the **café** sells drinks and a pastry, for coins.
- What you buy goes into a **4 × 3 bag** of 12 slots, one item per slot, no stacking.
- From the bag, the owner can **eat or drink** an item (it is used up and the stat goes up) or **drop** it to free the slot.
- A full bag refuses a purchase with a plain message: "Your bag is full".

## Non-goals

- No story items yet. The bag can hold item kinds that cannot be dropped, but none exist until the story.
- No Stress, no traits. Stress joins the stats bar with the story.
- Hunger and thirst do not change work quality, guest mood, earnings or staff. They only slow the owner and change the face.
- Staff never get hungry.
- No cooking, no gifts, no selling items back.

## Anti-goals

- Hunger must not nag or punish. There is no fainting, no game over, no lost money, no forced trip. At zero the owner is only as slow as at "low".
- A Phase 4 change must not reopen the save problems fixed in `b8b283d`: one page plays the salon, writes go through `sharedStore`, a stopped page writes nothing.
- Existing saves keep their orders, bills, history and customer names.

## Approaches

**How food reaches the owner** (decided by the owner on 2026-12-23):

- **Into the bag (chosen).** Buying puts the item in the bag; the owner eats or drinks it later, anywhere. The bag is useful before any story exists. Costs a little more screen work: a bag to open and items to tap.
- **Eat on the spot.** Simpler and the stat refills at once, but the bag stays empty until the story starts.

**How the restaurant and café sell** (my call, the owner asked me to keep to my picks):

- **Walk-in rooms with someone behind the counter (chosen),** like the Nail supply, Fashion and Décor, because the owner asked on 2026-12-22 for the same walk-in behaviour at every store.
- A menu laid over the street, as the stores worked before December 22. Quicker to build, but it breaks that request.

## What it does

### Hunger and thirst

- Two values from 0 to 100. A new or migrated save starts both at 100.
- Both fall only while the **shift clock** moves: exactly the seconds that advance the open day (`s.elapsed`, `src/game/salon.ts` near line 618), in the salon or (in Manager mode) in town, and including "Skip wait". They do not fall after 17:00 while staff finish up or the owner stays in a closed salon, and not while the salon is paused, so before Manager mode a town trip costs nothing, as today.
- The town page ignores time spent in a hidden tab, as the salon page does: the frame-time baseline resets when the tab becomes visible again, so Manager mode does not charge a hidden interval on return.
- **Thirst** goes from full to low (25) in about **2.5 shifts** of salon time; **hunger** in about **3.5 shifts**. A shift is the 120 s open day (`balance.duration`), so: thirst falls 75 / 300 = 0.25 a second of salon time, hunger 75 / 420 ≈ 0.18. Both stop at 0.
- **Low** means below 25. Each low stat slows the owner's walk to 0.8× (both low: 0.64×), in the salon and in town, and the owner's face turns unhappy (a frown, eyes a little lower). Above 25 again, both return at once.
- The bar warns gently: when a stat first drops below 25, a short toast says "You're getting hungry" or "You're getting thirsty". Once per drop, not repeating.

### The stats bar

A small glass panel with two labelled meters, next to the existing time and wallet panels in the salon, and next to the "Your salon is paused" pill in town. A bag button sits beside it, with a count ("Bag 3/12"). The **B** key opens the bag in both places.

```
[ élan | Your salon is running ]  [ Hunger ▮▮▮▮▮▯▯  Thirst ▮▮▯▯▯▯▯ ]  [ Bag 3/12 ]
```

Low meters turn the warning colour and gain the word "Low", so colour is never the only signal.

### The bag

A panel with a 4 × 3 grid. Each slot shows the item's picture and name; empty slots are blank. Selecting an item shows its name, what it restores, and two buttons: **Eat** (or **Drink**) and **Drop**. Eating removes it and raises the stat, capped at 100. Dropping asks nothing and removes it. Keyboard: arrows move between slots, Enter opens the item, Esc closes.

The bag opens from the salon (not while painting nails or in a dialog) and from town (on the street and inside rooms, not while a talk box or catalog is open). Opening the bag does not pause the shift, like walking about, so it is its own panel, not one of the salon's regular panels (those pause the shift).

While the bag is open it owns the keyboard: **Esc** closes the bag only (it does not open the salon menu), and **E**, the movement keys and clicks on the floor do nothing, so the owner cannot walk out or into a room with the bag open. The clock keeps running.

At the end of the day: when the salon moves to its evening transition and day report, the bag closes first, cannot be reopened during the fade, and the report takes focus once, as today. In Manager mode in town, the report stays due for the owner's return, as today; the bag closing does not change that.

### The menus

| Where | Item | Price | Restores |
| --- | --- | --- | --- |
| Restaurant | Noodle soup | 8 | Hunger +60, Thirst +10 |
| Restaurant | Rice bowl | 7 | Hunger +55 |
| Restaurant | Sandwich | 5 | Hunger +35 |
| Café | Iced tea | 3 | Thirst +45 |
| Café | Coffee | 4 | Thirst +40 |
| Café | Fruit smoothie | 5 | Thirst +50, Hunger +10 |
| Café | Croissant | 3 | Hunger +20 |

Prices sit well under a manicure, so food is a steady, small cost. Buying needs the coins and a free slot; otherwise the button says why ("Not enough coins", "Your bag is full").

### The restaurant and the café

- Both become walk-in rooms, built the same way as the three stores ([store interiors design](2026-12-22-store-interiors-design.md)): **E** at the door steps inside, the owner walks around, someone behind the counter greets them, and one talk choice opens the menu. The door leads back to the street.
- Decorations fit the place. Restaurant: tables and chairs, a menu board, a pass to the kitchen, plants. Café: a pastry case, a coffee machine, small round tables, a chalkboard.
- **Lily** moves inside the café and sits at a table. Talking to her plays her current scene, unchanged. She no longer stands on the street.
- Lily is also a salon guest. While she is one of the salon's current guests (arriving, waiting, seated or paying), her café seat is empty and there is no one to talk to there. This is checked each time the owner enters the café and while inside, also for a café room kept from an earlier visit. In the demo town she is always in the café.
- Browsing a menu pauses the shift, as browsing a store catalog does.
- **Demo town** (plain `town.html`, no salon walked out of): both rooms can be entered and walked around, and the person behind the counter greets the owner. The menu shows its items and prices read-only, with a note that buying works when you walk out of your salon in élan. This path creates no salon, claims no ownership and writes nothing to the save; the counter talk uses no salon state.

### Saving

- `hunger`, `thirst` and `bag` (a list of item ids, at most 12) join the salon save under a new save version. Older saves load with 100, 100 and an empty bag; nothing else changes.
- Unknown item ids in a loaded bag are dropped, so a bad save cannot block the bag.

### Translation and text

Every new label, item name, toast and line has an English key and a Vietnamese entry in `src/i18n/vi.ts`. Player-facing text uses **élan**; identifiers use `elan`.

### Landing page

A dated Updates entry describes hunger, thirst, the bag, and the restaurant and café rooms, and the features list gains the bag.

## Calls made after the builder check

- **Slower walk in the salon is real, not just a slower animation.** The owner asked for the owner to walk slower. A slow owner reaches waiting guests a little later; guests keep 65 s of patience and the salon is a few metres across, so the effect is small. Record what a live check shows in the project log.
- **When stats fall:** see "Hunger and thirst" above (shift-clock seconds only; corrected after Codex's review, which showed `Salon.tick` also runs after 17:00).
- **Saving in town:** buying, eating and dropping each save through `sharedStore` on the page that plays the salon, also before Manager mode (today `keep()` saves only in Manager mode).
- **Lily's scene** is the café text and two replies now shown on the map card; it moves into her talk box unchanged. The old map texts ("Meals arrive when your owner gets hungry", the café's "Talk to Lily") are rewritten to match.
- The background doc's "full to low over about one day" proposal is replaced by the rates above.

## Left to the builder

- Exact stats bar layout and the bag panel's look, within the existing glass style, checked at desktop widths.
- How the unhappy face is drawn on the existing `Person` rig.
- Room layouts, shopkeeper looks and greeting lines (placeholders for the owner's story, as with the stores).
- Item pictures (small drawn icons in the house style, no emoji).
- Code layout, and tests for the stat rates, the bag rules and the save migration.
