# Store interiors: walk in, talk to the shopkeeper, then shop

Status: approved by the owner and built · 2026-12-22. Built differences: shopkeepers use townsfolk looks (the staff look shares one hairstyle), and Margot's news names one trending style at a time.

## Why

Today, pressing **E** at the Nail supply, Fashion or Décor door lays the catalog straight over the street. The owner wants going into a store to feel like entering a real place: step inside, walk up to the shopkeeper, talk, and only then see the catalog. The stores are also where the town's story will grow, so the talk should be a conversation with choices, not a one-line greeting.

## Goals

- Each of the three stores has its own inside: a small room the owner walks around, with decorations that fit what the store sells.
- A shopkeeper stands behind a counter. Walking up and pressing **E** (or clicking them) opens a talk box: a greeting, then choices.
- One choice opens the existing catalog for that store, exactly as today (prices, 15% off at the Nail supply, delivery to élan).
- The same behaviour in all three stores.
- Leaving by the door returns the owner to the street outside that store.

## Non-goals

- No insides for the library, restaurant, café, city hall or the rentable shops. They stay as they are today.
- No stat changes, story branches or relationship tracking from conversations yet. The talk is built so story lines can be added later.
- No change to what the stores sell or their prices.

## Anti-goals

- A store visit must not reopen any of the save problems fixed in `b8b283d`: one page plays the salon, writes go through `sharedStore`, a stopped page writes nothing.
- The catalog must not look or behave differently from the salon computer's.

## What the owner decided

- **Approach: the street turns into the store's inside** on the same town page (chosen over a separate page per store, and over a painted picture with no walking).
- **Talk:** a greeting plus choices ("some conversation is better, with greeting").
- **Decorations that fit the store's purpose.**

## Proposed content (my calls, open to change)

Shopkeepers have English names (house rule).

| Store | Shopkeeper | Greeting | Decorations |
|---|---|---|---|
| Nail supply | Margot | "Welcome in! Fresh shades came in this morning." | Polish racks by colour, charm drawers, a nail-art display hand, a counter with a till |
| Fashion | Celeste | "Oh, you have an eye. Have a look around." | Clothes rails, a full-length mirror, two mannequins, a shoe shelf |
| Décor | Arthur | "Mind the vases. Everything here is one of a kind." | Lamps, a rug stack, potted plants, framed prints, an armchair |

Choices in every store:

1. **Show me what you have**: closes the talk and opens that store's catalog. Closing the catalog returns to the store's inside, not the street.
2. **What's new?**: one line, store-specific. At the Nail supply it names one of this week's trending styles (from the existing trend data); Fashion and Décor pick from a few short lines.
3. **Ask about the town**: one line of town talk from a small list per shopkeeper. This is the slot the story fills later.
4. **Goodbye**: closes the talk. The owner can keep looking around or walk out.

After a one-line answer (2 or 3) the choices show again. Escape closes the talk. All text goes through `t()` with Vietnamese strings added.

## How it works

- **Scene.** The town page keeps one renderer and one `Salon`. Entering a store hides the street and shows that store's room, built from the salon's prop pieces (`src/world/props.ts`: `box`, `cylinder`, `oval`, finishes) in the town's camera style, framed close on a room roughly the salon's size. Rooms are built on first entry and kept.
- **Walking inside.** The same keys, click-to-walk and owner model as on the street, limited to the room's floor and kept out of the counter and furniture. Near the shopkeeper, the street's "E to …" prompt reads "Talk to Margot"; near the door it reads "Back to the street".
- **Shopkeeper.** A `Person` (`src/world/people.ts`) in the staff role, idling behind the counter and turning towards the owner when near.
- **Talk box.** An HTML panel at the bottom of the screen, over the room (not a full-screen dialog), showing the shopkeeper's name, the line, and the choices as buttons. Keyboard: arrows or Tab between choices, Enter to choose, Escape to close. Focus moves into it on open and back to the page on close.
- **Catalog.** "Show me what you have" opens the existing store frame (`store.html` with `shopPanel`), unchanged except its Back button: in a store it now reads "Back to {name}" (e.g. "Back to Margot") instead of "Back to the street". Back and Escape close the catalog and reopen the talk box on its choices, with focus on "Show me what you have"; Escape there closes the talk and leaves the owner free in the room. *(My call: the talk is the way into the catalog, so it is also the way back out.)*
- **Town controls inside.** While in a store, the footer's Walk / Model / Paper views, the M key, the place pins and fast travel are hidden or ignored; they return on the street. The Dusk / Morning button stays and dims the room's lights the same way. *(My call: the map views are built around the whole street, and a store visit is on foot.)*
- **Landing after a reload.** The town keeps the store in its URL (as it keeps `report`), so a reload while inside starts the owner on the pavement outside that store.
- **Clock.** In Manager mode, walking inside uses shift time like the street. The shift pauses while the talk box or the catalog is open (today it pauses whenever a store is open).
- **Ownership and saves.** Unchanged code paths. If another page takes the salon while the owner is inside, the room stays behind the "élan is open in another tab" notice; Play here reloads the town onto the street outside the store.
- **The town header and status line** stay as they are; the header link back to élan still works from inside.
- **Demo town** (no `?from=salon`) keeps today's cards; stores cannot be entered there.

## Checks

- Unit tests for the talk content (every store has a greeting, the four choices, Vietnamese strings) and for the clock pausing only while talking or shopping.
- Live: walk into each store, talk, open the catalog, buy, close back to the room, walk out; at 1442 and 390 wide; Vietnamese; keyboard only.
- Codex review before commit (standing rule), landing page Updates entry and project log in the same change.

## Left to the builder

- Exact room sizes, prop placement and colours, within the store's theme and the game's art direction (`docs/art-direction.md`).
- How the scene switch is drawn (a short fade is fine).
- The exact extra lines for "What's new?" and "Ask about the town".
