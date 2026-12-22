# élan stores, town and story · December 21, 2026

Agreed with the owner in the December 21 design discussion. The [town demo](../town.html) is a standalone study of walking and fast travel. The owner asked to try controlling a character outside after seeing the map. This experiment leaves the main game and its indoor camera unchanged. The stores and story below are still planned. This replaces the room grid in the [salon expansion plan](salon-expansion.md). Record progress and changes in the [project log](project-log.md).

## Why

After a few hours a player has unlocked every pet, plant and piece of furniture, and coins come back faster than anything costs. Once Manager mode is on, a shift is two minutes of standing around while staff work. The late game needs something to grow into and something to do. The owner also wants élan to have a real story, with characters in and around the salon, replies the player chooses and a personality that differs between players.

## Decisions

### Stores, not rooms

- Expanding means renting another store on the street, not adding rooms to the current salon.
- Each new store offers a new kind of service. The candidates come from the old room list: pedicure spa, lash and brow bar, VIP suite. A hand spa could follow.
- Today's salon becomes store 1. Older saves must carry over as store 1 without losing orders, bills, payments or history.
- The owner stands in one store at a time. Staff run the others in parallel, each with its own guests, team, bills and reputation.
- The camera stays inside whichever store the owner is in, so the [playable brief](first-playable.md)'s camera rule still holds. The old sliding two-room camera and mini map are not needed.
- More stores also answer the old open question of manicure desks beyond four.

### Manager mode starts the story

- The name stays **Manager mode**.
- Turning it on asks for confirmation first, for example: "Become the manager: your staff run the floor, and your story begins. You can't go back to running the desk alone."
- Once on, it stays on for good. The switch locks. The game has no way to fire staff, so a locked Manager mode cannot end up without its required team.
- Saves that already have Manager mode on start the story the next time they load.
- The story therefore starts late: level 4 plus a technician, a greeter and a cashier. That is intended.

### The story

- Told through many small conversations and situations that put the owner in a hard spot. The player picks the owner's reply.
- Example of the feel:

  > **Mai (technician):** "I need tomorrow off. My mum's in hospital. I know it's the Saturday rush."
  > 1. "Go. Family first. We'll manage." *(Empathy up, Stress up: a technician short on a busy day)*
  > 2. "Can you come in the morning and leave at noon?" *(Composure up)*
  > 3. "I can't spare you Saturday. Take Monday." *(Authority up, Mai remembers this)*

- The story needs an **ending**. Small conversations alone are not enough; they should build towards it.
- Proposal, not yet confirmed: the salon keeps running after the ending, so no save is lost.
- Existing guests (Lily, Mia, Annie and the others) and the planned regulars should grow into the story rather than be replaced.

### Owner stats

- **Composure, Authority and Empathy** are traits. Replies nudge them over time. They change only the story: which replies are offered, how characters react and which way the story goes.
- The traits show plainly in **how staff talk** to the owner, so the player notices and can change course or not.
- They also show in **guest reviews**, for example "Lovely place, but so quiet" or "The staff act strange when the manager's around." This gives players a reason to read every review.
- **Stress** is a meter that rises and falls (hard conversations, busy days up; good days down). It is the one stat that **affects the salon business**. Proposal: high Composure makes stress rise more slowly.

### The town

- An illustrated street map. Click a place to go there: your stores, and story places such as a library, city hall, a fashion store, a rival manicure store, a restaurant or café, and a park.
- Each story place opens as an illustrated scene with its people and conversations. The original design used the map alone. The walking demo also lets the owner explore the street before choosing the final direction.
- Set aside for now: hunger, thirst and an inventory.

### Dropped for now

- Daily missions and a mission system. They were meant to fill Manager mode shifts; the story takes that role.
- VIP guests in standout outfits and mission-only wardrobe rewards went with them. The VIP suite may still return as a store, and story-only wardrobe rewards could return with the story. Wardrobe pieces can be drawn from reference pictures the owner supplies, made as original versions without brand logos.

## Next step for the demo

Connect **Walk outside** in the [main salon](../game.html) to the [town](../town.html). Keep the whole street in view while walking and return through élan’s door to the same salon. The [project log](project-log.md) records the missing button, proposed shift behaviour and checks. Renting another store and running several teams remain separate work.

## Build order

Each project stands on the one before.

1. **Several stores.** Store 1 from today's salon and its save migration, renting a second store, staff running stores in parallel, the first new service (likely pedicure).
2. **The town map.** The street screen that switches stores and holds story places.
3. **The story.** Characters, chapters, conversations, the three traits, Stress and the ending.

## Open questions

- Stores: which service the second store offers, what renting costs, levels and rent for each store, and whether stores open in a fixed order.
- Stores: whether the waiting lounge and retail corner from the old plan become upgrades inside a store.
- Stress: exactly what it does to the business, and how the owner brings it down.
- Story: who the owner is, the people in and around the salon, what happens to them, and the ending. Whether different stats and choices lead to different endings.
- Story: how often scenes come, so Manager mode shifts are not left empty between them.
- Translation: every line of dialogue needs English and Vietnamese.
