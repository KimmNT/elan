# élan stores and town

## Direction · December 25, 2026

élan is a relaxed game about nail art and managing a salon. Players can spend time perfecting a set, learning what regulars like, arranging the salon or building a team. A good shift gives them something of their own to show for it, like a new design in their lookbook.

Keep small talk optional and easy to leave. A neighbour might suggest a polish colour or mention a favourite café. A chat ends there. Store expansion gives players a longer-term goal when they’re ready to grow.

## Decisions

### Store expansion

**Required for expansion.** Before opening another store, the player must turn on [Manager mode](#manager-mode) in every owned store. Hiring a full team still leaves this switch off until the owner confirms. Empty lots and storefront previews do not count.

**Planned, December 25.** Each new shop follows the same progression as the nail salon.

1. **Learn the service.** Before opening, the player studies the service through short mini-games like the gym activities. Hiring a specialist cannot bypass this step.
2. **Serve guests personally.** Once the doors open, the player does the actual service for guests. Study is an opening requirement only. For example, a player who studied hairdressing now cuts and styles hair at the new hair salon.
3. **Build a team.** The new shop starts with Manager mode off. As the shop grows, the player unlocks technician hiring and builds a team of its own.
4. **Prepare for the next opening.** For example, the nail salon must be in Manager mode before a hair salon can open. To open a third shop, the player must also turn on Manager mode at the hair salon.

**Expansion rules, updated December 28.** Prices are playtest values. See the [implementation tickets](../TASKS.md#implementation-in-order-tests-first-codex-review-before-each-commit).

- **Every store is a different kind of business** (owner, December 25). Each store keeps its own tools, items and supplies. Decorations can carry over. Two owner-approved exceptions are bought once for every store at the Décor store: the music box and the staff uniform unlock. Each store still picks its own uniform and apron colours, so all its staff are easy to spot in a crowd (see [TASKS.md](../TASKS.md#staff-uniforms-owner-decision-december-25-build-after-music-and-sound)). This rule governs which items carry over between stores. The same underlying game systems can serve each store’s own inventory and prices.
- **Playable stores.** The nail salon, [Perfume Shop and Massage & Spa](../README.md#open-a-perfume-shop-or-spa) can run together. Hair Salon, VIP Suite and Plant Nursery are planned.
- **Rental lots.** Each business can open once, at any of the [five lots](../src/town/layout.ts) that still show **For rent**. The sign and map pin change to match the tenant.
- **VIP Suite** (added December 28). A standalone business for private appointments. Guests have specific requests, with larger tips and a greater impact on the suite's reputation. The exact service and Library lessons are still open. The [level 5 VIP appointments](gameplay.md#planned-regulars-staff-and-new-business) are a separate idea for the nail salon.
- **Perfume Shop.** Pick drops from individual fragrance bottles and pour them in the requested order. Used drops are not returned after discard or restart. Poured mixtures survive reload and go to one shared wrapping table for paper and decoration selection. The computer tracks six ingredients separately. Each bottle holds 50 drops, and a case contains five bottles for the price of four. Manager restock can order at eight drops or fewer with a 20% delivery surcharge. The 75-coin cabinet raises the daily automatic delivery limit from six to eight. Expand to four mixing desks and hire perfumers and a cleaner as the shop grows. Prices and balance remain playtest values.
- **Perfume tabletop.** The mixing view presents six ingredient bottles around the central bottle. Wrapping offers four papers and four decorations. Existing bottle-and-ribbon receipts retain their historical packaging.
- **Plant Nursery** (added December 28). The proposed service is to grow plants, select one that suits a guest's request and arrange it in a pot.
- **Supplies.** The Nail supply store stays nail-only. The spa computer sells oil for six treatments at 18 coins. Its 75-coin cabinet increases packs to eight. Manager mode can order two deliveries a day at 22 coins each. A treatment earns 30 coins at checkout. At 70% or better the spa gains two reputation points, otherwise one.
- **Shop floor.** Follow the [floor controls](../README.md#working-on-the-shop-floor) to greet the guest, take the order, use the service station and collect payment at the register. The Perfume Shop saves the measured fragrance at the scent bar so you can resume at Gift wrapping after a reload. Choose the Original, Lagoon or Honey finish for free at the computer. Manager mode lets the team handle visits.
- **Study at the Library.** Three short mini-games per service, built like the gym stations. Each passes at 70% or more, retries are free (they cost Stamina, not coins), and a studied service stays studied.
- **Permit from City Hall.** Issued at once for 100 coins once the service is studied.
- **Rent the shop.** Opening costs 250 coins; daily rent is 30 on that store's own bill.
- **Hiring opens at that store's own level 4**, with the same reputation thresholds and hire prices as the salon. Its Manager mode needs a technician, a greeter and a cashier.
- **Shared and per store.** One wallet for the owner. Each store has its own level, reputation, Storage and restock rules, team, desks, décor, guests and bills. Look, stats, bag, pets, home, settings, studied services and permits belong to the owner.
- **One clock.** The whole town runs on the salon clock. At bedtime every store's bills are paid once for that day and listed per store on the closing report. A shortfall uses the automatic loan once for the total.

- The [earlier expansion plan](salon-expansion.md) lists additional service ideas.
- **Available now.** [Save version 21](../src/storage/save-v21.ts) keeps élan as the first owned store and records each leased business with its own address. Older saves carry over the same owner, clock and wallet, along with the salon’s team, stock, orders, unpaid bills, receipts and guest history. The staff uniform unlock stays with the owner and the chosen colours stay with the team.
- The owner stands in one store at a time. Staff run the others in parallel, each with its own guests, team, bills and reputation.
- The camera stays inside whichever store the owner is in, so the [playable brief](first-playable.md)'s camera rule still holds. The old sliding two-room camera and mini map are not needed.
- More stores also answer the old open question of manicure desks beyond four.

### Waiting and checkout at rental shops

The spa has one active visit. The Perfume Shop can expand to four mixing desks and shares one wrapping station. Each shop has room for two guests standing in line. If the line is full, the new guest leaves. The first guest still waiting moves up when a place becomes available. Moving up or reloading never extends a guest's patience.

Guests walk from greeting to the service station, register and exit. Perfume guests may browse before greeting and stop at the wrapping table before checkout. Patience follows the shared clock, including while the owner is away. Guests still waiting leave at 17:00. The current service can finish after closing, and its bill can be paid once. At midnight the shop collects unpaid bills and marks unfinished manual work as missed. Manager mode uses the same queue for staff visits. [Save version 20](adr/0001-store-progress.md#december-30-2026--waiting-guests) preserves the order of the line.

### New store review

Use the Nail Salon as the visual and gameplay reference for new businesses. The Perfume Shop and Massage & Spa share the floor systems below.

- [ ] **Frame the room.** Reuse the [indoor renderer and camera](../src/world/indoor-view.ts) and [lighting](../src/world/lighting.ts). Use the [room shell](../src/world/shop-room.ts) and [materials](../src/world/textiles.ts) to keep the view inside the shop.
- [ ] **Lay out a visit.** Set the door, waiting line, service station, computer and register in the [shop layout](../src/town/shop-layout.ts). Use [room paths](../src/town/room-paths.ts), the [shop floor](../src/town/shop-floor.ts) and [guest and staff movement](../src/town/shop-actors.ts). Check player and guest routes around the furniture.
- [ ] **Reuse the interface.** Build on the [store HUD](../src/ui/store-hud.ts), [store HUD styles](../src/ui/store-hud.css), [shared floor styles](../src/ui/floor-hud.css), [bag](../src/ui/bag.ts), [controls](../src/ui/controls/index.ts) and [tokens](../src/ui/controls/tokens.css). Check translated prompts and controls with mouse, keyboard and touch.
- [ ] **Add the business.** Register the business type separately from its [rental lot](../src/town/layout.ts). Register its service actions in the [rental visit](../src/town/rental-visit.ts) and reuse the [shared service queue and checkout](../src/game/spa.ts). Add requests, service logic, supplies and prices. See the [perfume recipe](../src/content/perfume.ts) and [spa treatment](../src/spa/treatment-session.ts) for examples. Extend [save validation](../src/storage/save-spa.ts) and [store records](../src/storage/save-v20.ts). Check manual and staff visits, paid and unpaid orders after reload, and closing.
- [ ] **Check shop hours and staff travel.** Open each rental before and after 09:00 and reload. Close Nails early while the rentals are open. At 17:00 check that new visits stop and staff finish accepted appointments and remaining scheduled chores. In a fully closed shop, staff should walk to the door and disappear. Leave and re-enter after hours to check that they stay away. Open the next day and watch the team walk back to its posts. Check an unfinished manual service and midnight settlement as well.
- [ ] **Measure idle and moving frames.** Compare empty and fully staffed rooms against Nails at the same viewport and GPU. Measure real WebGL draws while idle, walking, and during service or care animations. Keep idle gestures smooth and confirm that the final movement frame and room changes refresh shadows.
- [ ] **Check visible care work.** In a shop with care actions, let a plant wilt and a footprint appear. Watch the owner and hired cleaner reach each target, carry the matching can or broom, and complete the animation and the chore. Check cancellation, pause, reload and after-hours cleanup. Reuse the Nail Salon care tools and poses.
- [ ] **Reconcile reports across stores.** Open Bills & report from each playable shop and town. Check the combined earnings, spending, loan activity and bills against the individual store breakdowns and wallet. Unpaid visits stay out of earnings until payment. When one shop is still finishing, show an estimate and wait for all shops before final settlement. Check a shortfall, midnight with unfinished work, save retry, report receipts after waking and exactly one bedtime debit.
- [ ] **Compare a playable visit.** Walk through arrival, greeting, service and checkout in the Nail Salon and new store. Compare screenshots with the same viewport, input method, time and staffing. Report difficulties to Planning early and follow the [project instructions](../AGENTS.md).

### Manager mode

At level 4, hire a technician, a greeter and a cashier to enable Manager mode. Ask for confirmation because the switch stays on permanently. Staff handle guest visits and the owner can set [automatic restocking rules](#running-out-with-staff-and-the-restock-tab). The player can keep managing the same salon for as long as they like.

### The town

**Walk outside** at élan's door to shop or spend time in town. Return to the same salon through its front door. The [town demo](../town.html) lets visitors explore separately.

### Town buildings

- **Library** and **City Hall** are landmarks. The **park** is a place to watch the river and lanterns.
- **Restaurant** and **café** sell meals and drinks. Lily sometimes stops by the café when she’s away from the salon.
- **Fashion store**: clothes and accessories from the Fashion catalog.
- **Manicure supply store**: polish, tools, charms and nail accessories. This is a supplier, not a rival salon.
- **Décor store**: furniture, plants, pets and room finishes.
- The salon computer keeps selling everything it sells today. The stores sell the same things so players have a place to go. No store sells items the computer does not (decided December 22).
- The Nail supply store charges 15% less than the computer for the same polish, art and cases. Fashion and Décor charge computer prices.
- Anything bought in the fashion, manicure supply or décor store is delivered straight to the salon and wardrobe, as a computer purchase is. It does not go in the bag.

### The town in three rows (updated December 28)

The single long street (built December 22) became three rows, because a straight line of a dozen buildings no longer made sense (owner, December 24; [design](superpowers/specs/2026-12-24-three-row-town-design.md)). Every row faces south, with its pavement in front. Lots stand 6 units apart, west to east:

- **Back row, on the lane:** *For rent* · Home · Gym · *For rent* · Décor · *For rent*
- **Middle row, the main street:** Nail supply · *the shop next door* · **élan** · Fashion · *For rent*
- the canal, with an arched bridge into the park and a flat bridge into the gap west of the café
- **Front row:** Restaurant · Café · the park · City Hall · Library

- The fifth shop has rose shutters immediately west of Home. Walk up the alley beside élan and turn left, or select the leftmost back-row **For rent** label on either map.
- The town demo previews a spa storefront for free. Walk outside from a saved salon to rent it.
- The gym stands beside the owner’s townhouse. It is open whenever the owner is awake, with three stations and Coach Marcus (see Stamina and Strength below).
- An alley between élan and the shop next door runs straight through to the lane (owner’s pick, December 24), and footpaths round both ends of the main street join the lane to it too. With the alley, every building on this side of the canal is under 30 steps from élan’s door; the restaurant and the café, across the canal, are about 39.
- On foot, the camera follows the owner along their row. A row standing between the camera and the owner fades, so the owner stays in sight.
- The map views show all three rows. On tall screens they keep the walking width and pan with a sideways drag.
- Seven neighbours stroll the three pavements, and one stands outside each building that opens soon.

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

### Time while the owner is out

**Current build**

- **Changed December 23 (owner's request):** the salon keeps running while the owner is in town, before Manager mode too. Staff carry on and guests keep arriving; guests nobody can serve wait and leave when their patience runs out. A store's catalog or menu still pauses the shift, as the salon computer does.
- Day one's clock still waits for Lily's welcome while the owner is in the salon; if the owner walks out first, she waits like any guest and leaves when her patience runs out.
- A guest seated at the owner's own desk, or waiting to pay with no cashier, waits for the owner: élan stops seating at 17:00 but closes only once the owner is back and finishes. Their bill is kept.

### Home and the daily clock

**Agreed December 23; built December 23** ([design](superpowers/specs/2026-12-23-home-and-daily-clock-design.md), [plan](superpowers/plans/2026-12-23-home-and-daily-clock.md)). The townhouse beside the gym holds the bed, a sofa and the wardrobe. Each day starts there at 07:00 and élan opens itself at 09:00. The selected workday length sets the pace for the full day, including the morning and evening. Going to bed pays the day's bills, borrowing 500 coins at a time if short, and a short note on waking says so (the morning summary was dropped on December 24, at the owner's request; the bills are on the salon's closing report). Going to sleep fades to "Good night" (or "Time for bed" at midnight), and waking shows "Day N · Good morning". A warning comes at 23:30. At 00:00 the owner walks home on the street, or the screen fades to "Time for bed" inside a room. Stores keep 09:00–17:00 and the restaurant and café 07:00–22:00 (on a trip only). Hunger and thirst fall at half rate outside the shift. The wardrobe moved from the salon menu to home. Home furnishings from the Décor store remain planned.

- The owner wakes at **07:00** every day. The salon opens at **09:00** wherever the owner is, including before Manager mode.
- If the owner is away and no staff are available to serve guests, guests still arrive, wait, lose patience and leave when their patience runs out. The clock keeps running while the owner is away.
- After stores close at **17:00**, the player has seven in-game hours to explore town before mandatory bedtime at **00:00 (midnight)**.
- The apartment is on the existing street. The player walks home, enters the apartment and goes to bed. Closing the salon leaves the player where they are.
- The apartment has a bed for rest, a sofa and a wardrobe. Players can change outfits only at home. The Décor store will sell home furnishings and decorations that players can reposition in the apartment.

**Stamina and Strength (decided December 24; Stamina and the gym built)**

- **Stamina** is today's energy. **Walking** drains it (on the salon floor, on the street and in every room), and so do gym games and Library lesson attempts. Standing, painting, eating and time passing cost nothing. Sleeping in the bed refills it to full. An **Energy drink** restores 40 Stamina, capped at the owner's current Strength-based maximum.
- Below 25 the owner is tired: they **walk slower** and **frown**, like low hunger or thirst.
- **Strength** is how fit the owner is over time. It sets the size of the Stamina tank (100 at level 1, plus 20 per level), while every metre costs the same, so a stronger owner walks further before getting tired.
- Strength grows at the **gym** on the lane. Three short games (weight bench, jump rope, punching bag) each cost 15 Stamina and end OK, Good or Great, which fills 5, 10 or 15% of the Strength ring at level 1, less at each later level. A full ring is a level; the current Stamina rises by 20 at once. Strength tops out at level 10. The clock stops during a game. Coach Marcus at the desk explains the rules. Strength changes how the owner feels and moves, never the business (guests, staff, prices).
- Design: [the gym](superpowers/specs/2026-12-24-gym-design.md).
- **Every stat is a ring** on the stats bar: hunger, thirst, Stamina, and Strength (a dumbbell with its level as a small corner badge, filling toward the next level).
- The bag stays at 12 slots whatever the owner's Strength.
- Design: [Stamina, and the Strength ring](superpowers/specs/2026-12-24-stamina-and-strength-rings-design.md).

**Decided December 23 (built)**

- A warning at 23:30; at 00:00 the owner walks home automatically (on the street) or fades to bed (inside a room). A set being painted at the owner's desk holds the clock at 23:59 until it is finished.
- Since December 28, **Settings → Workday length** offers 4 (default), 6 and 8 minutes for 09:00–17:00. One game hour lasts 30, 45 or 60 seconds of active play respectively. A change affects future time only.
- Unpaid bills no longer block anything: bedtime borrows 500 coins at a time, and the waking report says how much.
- The day report waits on the street ("Your day report is waiting") and shows on waking as "Yesterday at élan" if it was not read. Hunger and thirst fall at half rate outside the shift.

### Hunger, thirst and the stats bar

- The owner has **hunger** and **thirst**. They are restored by food and drinks bought with coins at the restaurant and café, which also gives coins a regular use.
- Since December 29, the café also sells an **Energy drink** for 8 coins. Each can takes one bag slot. Choosing **Drink** uses the can, restores 40 Stamina and 10 thirst up to their limits, and leaves hunger unchanged. The purchase counts toward the day's spending.
- Low hunger or thirst makes the owner **walk slower** and show an **unhappy face**.
- **Rates (built December 23, playtest values).** Both fall only with shift seconds (Skip wait counts, nothing after 17:00): thirst from full to low (25) in 2.5 shifts, hunger in 3.5. Each low stat multiplies walking speed by 0.8 (0.64 with both). Prices and what each item restores are in the [Phase 4 design](superpowers/specs/2026-12-23-hunger-thirst-bag-design.md#the-menus).

### The bag

The bag has 12 slots arranged in three rows of four. Each food or drink takes one slot. The owner can use it or drop it to free up space. A full bag refuses the purchase and leaves the owner’s coins untouched.

## Open questions

- Would a waiting lounge or retail corner work better as an upgrade to the existing salon?
- Do the current hunger and thirst rates, food prices and slower walking speed leave enough time to enjoy a break?
