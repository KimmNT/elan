# élan stores, town and story · December 21, 2026

Agreed with the owner in the December 21 design discussion and extended on December 22 (town buildings, shopping, time while out, hunger and thirst, the bag). The [town demo](../town.html) is a standalone study of walking and fast travel. The owner asked to try controlling a character outside after seeing the map. This experiment leaves the main game and its indoor camera unchanged. The stores and story below are still planned. This replaces the room grid in the [salon expansion plan](salon-expansion.md). Record progress and changes in the [project log](project-log.md).

## Why

After a few hours a player has unlocked every pet, plant and piece of furniture, and coins come back faster than anything costs. Once Manager mode is on, a shift is two minutes of standing around while staff work. The late game needs something to grow into and something to do. The owner also wants élan to have a real story, with characters in and around the salon, replies the player chooses and a personality that differs between players.

## Decisions

### Stores, not rooms

- Expansion happens in separate properties around town. Each opportunity has its own story.
- When the player buys a house or shop, they choose which kind of store to open there. Possible services include a pedicure spa, lash and brow bar, VIP suite and hand spa.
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

Collect scenes, dialogue and possible endings in the [story notebook](story.md).

- Told through many small conversations and situations that put the owner in a hard spot. The player picks the owner's reply.
- Example of the feel:

  > **Mai (technician):** "I need tomorrow off. My mum's in hospital. I know it's the Saturday rush."
  > 1. "Go. Family first. We'll manage." *(Stress up: a technician short on a busy day; Mai remembers your kindness)*
  > 2. "Can you come in the morning and leave at noon?" *(Mai is grateful, Saturday stays covered)*
  > 3. "I can't spare you Saturday. Take Monday." *(Mai remembers this)*

- The story needs an **ending**. Small conversations alone are not enough; they should build towards it.
- Proposal, not yet confirmed: the salon keeps running after the ending, so no save is lost.
- Existing guests (Lily, Mia, Annie and the others) and the planned regulars should grow into the story rather than be replaced.

### Owner stats

- **Decided December 23 (owner):** Composure, Authority and Empathy are dropped, as too confusing for this game. **Stress** is the only story stat.
- Replies change Stress and what each character **remembers** about the owner. People react to what the owner actually said, not to hidden traits.
- What they remember shows plainly in **how staff talk** to the owner, so the player notices and can change course or not.
- It also shows in **guest reviews**, for example "Lovely place, but so quiet" or "The staff act strange when the manager's around." This gives players a reason to read every review.
- **Stress** rises with hard conversations and busy days and falls on good days. It affects daily salon operations and joins the stats bar once the story starts.
- **Renting a store:** the price an old owner asks depends on the owner's conversations with them and on the salon's reputation.
- **Stamina** and **Strength** are body stats (see [Home and the daily clock](#home-and-the-daily-clock)). They change how the owner feels and moves, never the business.

### The town

- An illustrated street map. Click a place to go there: your stores and the town's buildings.
- Each story place opens as an illustrated scene with its people and conversations. The original design used the map alone. The walking demo also lets the owner explore the street before choosing the final direction.
- Since December 22, **Walk outside** at élan's door takes the player's own owner into the town and back to the same salon.

### Town buildings (agreed December 22)

- **Library**, **city hall** and **park**: story places.
- **Restaurant** and **café**: food and drinks for hunger and thirst, and story places.
- **Fashion store**: clothes and accessories from the Fashion catalog.
- **Manicure supply store**: polish, tools, charms and nail accessories. This is a supplier, not a rival salon.
- **Décor store**: furniture, plants, pets and room finishes.
- The salon computer keeps selling everything it sells today. The stores sell the same things so players have a place to go. No store sells items the computer does not (decided December 22).
- The Nail supply store charges 15% less than the computer for the same polish, art and cases. Fashion and Décor charge computer prices.
- Anything bought in the fashion, manicure supply or décor store is delivered straight to the salon and wardrobe, as a computer purchase is. It does not go in the bag.

### The town in three rows (built December 24)

The single long street (built December 22) became three rows, because a straight line of a dozen buildings no longer made sense (owner, December 24; [design](superpowers/specs/2026-12-24-three-row-town-design.md)). Every row faces south, with its pavement in front. Lots stand 6 units apart, west to east:

- **Back row, on the lane:** Home · Gym · *For rent* · Décor · *For rent*
- **Middle row, the main street:** Nail supply · *the shop next door* · **élan** · Fashion · *For rent*
- the canal, with an arched bridge into the park and a flat bridge into the gap west of the café
- **Front row:** Restaurant · Café · the park · City Hall · Library

- The owner picked the order, and moved the Library from the back row to the front, beside City Hall, so the back row holds a fourth shop for rent.
- The shop next door keeps its scene and its pedicure spa preview; it now stands west of élan.
- The gym stands beside the owner’s townhouse. It is open whenever the owner is awake, with three stations and Coach Marcus (see Stamina and Strength below).
- An alley between élan and the shop next door runs straight through to the lane (owner’s pick, December 24), and footpaths round both ends of the main street join the lane to it too. With the alley, every building on this side of the canal is under 30 steps from élan’s door; the restaurant and the café, across the canal, are about 39.
- On foot, the camera follows the owner along their row. A row standing between the camera and the owner fades, so the owner stays in sight.
- The map views show all three rows. On tall screens they keep the walking width and pan with a sideways drag.
- Seven neighbours stroll the three pavements, and one stands outside each building that opens soon.

### The shopkeeper’s house

In [A house for rent or sale](story.md#1-a-house-for-rent-or-sale), the player’s personal stats influence prices and the number of negotiation attempts. The shopkeeper returns after two days for the City Hall paperwork. Only players who chose to rent hear about a competing buyer. Declining closes this opportunity permanently.

### Storage holds quantities (agreed December 22)

Built in Phase 1 on December 22 (see the [project log](project-log.md)). Paid art appears only in specialty sets, which decorate all five nails, so every paid set uses 5 units of art; the 2-nail case below has no paid art yet. Before this, supplies were permanent unlocks and Storage listed what was owned. That changed: buying polish or charms buys a **quantity**, Storage shows what is left, and work uses it up. This also gives coins a steady use.

- **Polish** comes in bottles of 50 units. A set uses one unit per finger, 5 per set. Storage shows the real count and the sets it covers, for example "Rose pink · 35 left (7 sets)".
- **Charms and nail art** are used per decorated nail: art on 2 accent nails uses 2, art on all five uses 5.
- **Tools** (brushes, magnets, sponges and similar) stay one-time purchases. Only what goes onto the nail runs out.
- Technicians use the same Storage. Practice uses free samples and takes nothing.
- When a request needs something that has run out, it follows the dream-request flow: restock, offer something in stock, or decline.
- The six starter colours stay free and unlimited, so a player with no coins can always paint plain sets. This keeps the rule that a quiet day always leaves a way to recover.
- Existing saves receive a full bottle or pack of everything they already own.
- Charms and art come in packs of 25 units: 5 fully decorated sets, more for accent-only designs.

#### Prices (playtest values)

A bottle or pack costs **double today's unlock price**, so materials take about 10–15% of a specialty set's price.

- Polish, bottle of 50: Milk white 10, Lilac mist 12, Shell blush 14, Amber jelly 16, Midnight ink 16, Berry syrup 18, Magnetic jade 28.
- Charms and art, pack of 25: Matte top 12, Pressed petals 12, Star charms 14, Silk bows 18, Pearl powder 18, Crystal set 20, Mirror powder 24, Blooming gel 24, Sculpting gel 28.
- Free and unlimited (today's starter kit): Rose pink, Bare pink, Silver blue, the basic colours, White detail gel, Fine glitter, Glass top.
- Tools, one-time at today's prices: Fine liner 6, Applicator 7, Blending sponge 8, Magnet 12, Tweezers 5. Dotting pen and Curing lamp stay free.
- Bulk: a case of 5 bottles or packs costs the price of 4.
- Examples per set: Chrome about 6.4 coins of a 50-coin gel specialty (13%), Cat-eye about 2.8 (6%), Junk · Maximalist about 6.8 (14%). Four desks doing about 20 specialty sets a day spend roughly 60–130 coins a day.
- If coins still pile up in playtests, raise the multiplier (for example triple).

#### Running out with staff, and the Restock tab

- By default staff make do: they offer a similar stocked design, or a plain set in a free colour if nothing fits. The bill and possibly the review are lower.
- Storage warns early: a **Running low** marker at 2 sets left, and the closing report lists guests who got a substitute.
- A new **Restock** tab on the computer, next to Storage, appears once Manager mode is on. Storage shows what is left; Restock holds the rules.
- Restock has one master **Auto-restock** switch, and per item: on or off, "reorder when under" (default 2 sets), and the amount (1 bottle or pack, or a case of 5).
- Automatic reorders cost **20% more** for delivery, rounded to whole coins (Magnetic jade 34, Midnight ink 19, Star charms 17), and arrive before the next set starts.
- A **daily limit** in coins (default 150) caps automatic spending. Past it, staff make do again.
- Free starter items and tools do not appear, because they never run out.
- With the story, running out could add a little Stress.

### Time while the owner is out

**Current build**

- **Changed December 23 (owner's request):** the salon keeps running while the owner is in town, before Manager mode too. Staff carry on and guests keep arriving; guests nobody can serve wait and leave when their patience runs out. A store's catalog or menu still pauses the shift, as the salon computer does.
- Day one's clock still waits for Lily's welcome while the owner is in the salon; if the owner walks out first, she waits like any guest and leaves when her patience runs out.
- A guest seated at the owner's own desk, or waiting to pay with no cashier, waits for the owner: élan stops seating at 17:00 but closes only once the owner is back and finishes. Their bill is kept.

### Home and the daily clock

**Agreed December 23; built December 23** ([design](superpowers/specs/2026-12-23-home-and-daily-clock-design.md), [plan](superpowers/plans/2026-12-23-home-and-daily-clock.md)). A townhouse at the west end of the street (x = −37) holds the bed, a sofa and the wardrobe. Each day starts there at 07:00 and élan opens itself at 09:00. Outside the shift the clock runs at 3.5 game minutes a second (07:00–09:00 in about 34 s, 17:00–midnight in 2 minutes). Going to bed pays the day's bills, borrowing 500 coins at a time if short, and a short note on waking says so (the morning summary was dropped on December 24, at the owner's request; the bills are on the salon's closing report). Going to sleep fades to "Good night" (or "Time for bed" at midnight), and waking shows "Day N · Good morning". A warning comes at 23:30. At 00:00 the owner walks home on the street, or the screen fades to "Time for bed" inside a room. Stores keep 09:00–17:00 and the restaurant and café 07:00–22:00 (on a trip only). Hunger and thirst fall at half rate outside the shift. The wardrobe moved from the salon menu to home. Home furnishings from the Décor store remain planned.

- The owner wakes at **07:00** every day. The salon opens at **09:00** wherever the owner is, including before Manager mode.
- If the owner is away and no staff are available to serve guests, guests still arrive, wait, lose patience and leave when their patience runs out. The clock keeps running while the owner is away.
- After stores close at **17:00**, the player has seven in-game hours to explore town before mandatory bedtime at **00:00 (midnight)**. The clock moves more slowly outside working hours.
- The apartment is on the existing street. The player walks home, enters the apartment and goes to bed. Closing the salon leaves the player where they are.
- The apartment has a bed for rest, a sofa and a wardrobe. Players can change outfits only at home. The Décor store will sell home furnishings and decorations that players can reposition in the apartment.

**Stamina and Strength (decided December 24; Stamina and the gym built)**

- **Stamina** is today's energy. **Walking** drains it (on the salon floor, on the street and in every room), and so does each game at the gym. Standing, painting, eating and time passing cost nothing. Only sleeping in the bed refills it, to full.
- Below 25 the owner is tired: they **walk slower** and **frown**, like low hunger or thirst.
- **Strength** is how fit the owner is over time. It sets the size of the Stamina tank (100 at level 1, plus 20 per level), while every metre costs the same, so a stronger owner walks further before getting tired.
- Strength grows at the **gym** on the lane. Three short games (weight bench, jump rope, punching bag) each cost 15 Stamina and end OK, Good or Great, which fills 5, 10 or 15% of the Strength ring at level 1, less at each later level. A full ring is a level; the current Stamina rises by 20 at once. Strength tops out at level 10. The clock stops during a game. Coach Marcus at the desk explains the rules. Strength changes how the owner feels and moves, never the business (guests, staff, prices).
- Design: [the gym](superpowers/specs/2026-12-24-gym-design.md).
- **Every stat is a ring** on the stats bar: hunger, thirst, Stamina, and Strength (a dumbbell with its level as a small corner badge, filling toward the next level).
- The bag stays at 12 slots whatever the owner's Strength.
- Design: [Stamina, and the Strength ring](superpowers/specs/2026-12-24-stamina-and-strength-rings-design.md).

**Decided December 23 (built)**

- A warning at 23:30; at 00:00 the owner walks home automatically (on the street) or fades to bed (inside a room). A set being painted at the owner's desk holds the clock at 23:59 until it is finished.
- Outside working hours the clock runs at 3.5 game minutes per second.
- Unpaid bills no longer block anything: bedtime borrows 500 coins at a time, and the waking report says how much.
- The day report waits on the street ("Your day report is waiting") and shows on waking as "Yesterday at élan" if it was not read. Hunger and thirst fall at half rate outside the shift.

### Hunger, thirst and the stats bar

- The owner has **hunger** and **thirst**. They are restored by food and drinks bought with coins at the restaurant and café, which also gives coins a regular use.
- Low hunger or thirst makes the owner **walk slower** and show an **unhappy face**.
- A **stats bar** shows the owner's stats. Proposal: Stress joins it once the story starts.
- **Rates (built December 23, playtest values).** Both fall only with shift seconds (Skip wait counts, nothing after 17:00): thirst from full to low (25) in 2.5 shifts, hunger in 3.5. Each low stat multiplies walking speed by 0.8 (0.64 with both). Prices and what each item restores are in the [Phase 4 design](superpowers/specs/2026-12-23-hunger-thirst-bag-design.md#the-menus).

### The bag

- A **4 × 3 bag** with 12 slots. Each item takes one slot, whatever it is: a meal, a note, a pot, a small tree. No stacking.
- The bag is meant to be an important part of the story: things characters give the owner or ask for.
- **Built December 23:** food and drinks are used up and can be dropped to free a slot; a full bag refuses a purchase with "Your bag is full". Still a proposal: story items cannot be dropped or sold.

### Dropped for now

- Daily missions and a mission system. They were meant to fill Manager mode shifts; the story takes that role.
- VIP guests in standout outfits and mission-only wardrobe rewards went with them. The VIP suite may still return as a store, and story-only wardrobe rewards could return with the story. Wardrobe pieces can be drawn from reference pictures the owner supplies, made as original versions without brand logos.

## Next step for the demo

The stores are open (Phase 3b, built December 22): the Nail supply, Fashion and Décor stores sell the computer's catalog with deliveries straight to the salon, the Nail supply at 15% off. In Manager mode the salon keeps running while the owner is out, and if 17:00 passes, the closing report waits for the owner's return. Phase 4 (built December 23) adds hunger, thirst and the 12-slot bag, and opens the restaurant (Henry) and the café (June, with Lily at her table) as walk-in rooms. Renting another store and running several teams remain separate work.

## Build order

Each project stands on the one before.

1. **Several stores.** Store 1 from today's salon and its save migration, acquiring another property, choosing its service and running teams in parallel.
2. **The town map.** The street screen that switches stores and holds story places.
3. **The story.** Characters, chapters, conversations, the three traits, Stress and the ending.

## Open questions

- Stores: which services are available at each level, how prices and negotiation attempts depend on stats, and how other properties become available.
- Stores: whether the waiting lounge and retail corner from the old plan become upgrades inside a store.
- Stress: exactly what it does to the business, and how the owner brings it down.
- Story: who the owner is, the people in and around the salon, what happens to them, and the ending. Whether different stats and choices lead to different endings.
- Story: how often scenes come, so Manager mode shifts are not left empty between them.
- Translation: every line of dialogue needs English and Vietnamese.
- Town: what each building's people are like and what happens there in the story.
- Hunger and thirst: whether the December 23 playtest rates, prices and the 0.8 walking factor feel right in real play.
- Bag: how story items arrive and are used, and whether replies can depend on what the owner carries.
- Build order: where the town buildings, hunger, thirst and the bag fit among stores, town map and story.
