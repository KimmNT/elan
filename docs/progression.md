# élan progression and pricing

These are first playtest values. The [landing page](../index.html) previews the collections and pricing. The targets below guide game implementation.

## Opening shift

Start with 30 coins, zero reputation stars, one furnished room and six polish colors. Use WASD or right-click movement and left-click nearby guests to greet them. They walk to a free station. Consult each seated guest, complete the design personally and take payment at the till until the first hire. Start with Lily’s rose pink, Mia’s peach and Annie’s lavender. Offer to save each set to the lookbook.

## Owner and Wardrobe

Enter a name of up to 24 characters. The initial female look includes a high bun and pink ribbon. The male look starts with a short crop and no ribbon. Both start in a charcoal top, slate trousers, cream sneakers and a removable sage apron. All owners can use six skin tones, four eye colors, three hairstyles and six natural hair colors for free. Gender is fixed. Changing a name or an owned outfit costs nothing.

The [Fashion catalog](../src/content/wardrobe.ts) uses the salon wallet. Purchases count in the day’s spending. Try on any piece before buying, even if it unlocks later. Choose one head accessory and up to two different wrist items. These are cosmetic choices with no effect on orders or reviews.

| Slot | Level 1 · coins | Level 2 · coins | Level 3 · coins |
| --- | --- | --- | --- |
| Hair | Pixie cut 25, wavy lob 30, high ponytail 35, long straight 35, low pigtails 35, long waves 40 | Low chignon 40, curly crop 45, half-up waves 45, space buns 50 | Side braid 55, braided crown 60 |
| Hair color | Six natural shades included | Candy pink, violet, lagoon teal or coral red 30 each | |
| Head | Pearl clip 15, claw clip 18, headband 20 | Flower pin 22 | |
| Wrist | Beaded bracelet 14 | Gold bracelet 25, leather watch 30 | |
| Top | Striped shirt 40, knit sweater 45 | | Wrap blouse 55, cardigan 60 |
| Bottoms | Denim jeans 35 | Pleated skirt 40 | Wide trousers 45 |
| Shoes | Ballet flats 25, loafers 30 | Ankle boots 45 | |

The December 18 collection adds **63 purchasable choices** to the table above. Twelve additional hair colors cost 30 each at level 2. Each of the following designs comes in three colorways.

| Slot | Level 1 · coins | Level 2 · coins | Level 3 · coins |
| --- | --- | --- | --- |
| Head | Star clip 20, ribbon headband 22 | Leaf barrette 24 | |
| Wrist | Charm bracelet 18, enamel cuff 22 | | |
| Top | Collared polo 45 | Layered vest 55, soft hoodie 55 | Belted tunic 60 |
| Bottoms | Shorts or joggers 40 | Flared midi skirt 50 | Palazzo trousers 55 |
| Shoes | Sandals 30, Mary Janes 35 | High-tops 40, Chelsea boots 50 | |

## Unlocks

Reputation accumulates across visits. Reaching a level grants access to its catalog. Purchases spend coins, never stars. Each level includes earlier unlocks.

| Level | Total stars | New options | Coin prices |
| --- | ---: | --- | --- |
| 1 | 0 | Opening Day furnishings, classic polish, plain finish | Included |
| 2 | 3 | Glitter, After the Rain lamp and décor | Glitter included, lamp 45, décor 30 |
| 3 | 5 | Gel manicure, daisies, hearts, planned After the Rain pieces | Services and art included, table 90, chair 60, tools 40 |
| 4 | 8 | Team, Manager mode with required hires, faster equipment | Junior 150, senior 300, greeter 75, cashier 90, cleaner 60, equipment 80 |
| 5 | 12 | Second desk, then salon wing including a third desk | Second desk 120, wing 180 |
| 6 | 20 | Fourth desk in the wing | Desk 140 |
| 7 | 35 | Planned pedicure lounge | Proposed price 450 |

Complete After the Rain and Noir furniture sets remain planned. The proposed prices are 265 and 425 coins. The 80-coin equipment upgrade reduces automated service time to 62.5%, rounded up to a whole simulation second before applying the chosen pace. Appearance and performance are independent.

## Salon computer

Supplies are on sale from day one. Tools are permanent purchases. Polish comes in bottles of 50 units and nail art in packs of 25. A specialty set uses 5 units of each polish and art, one per nail, when the order is confirmed, so a bottle covers 10 sets and a pack 5. A case of 5 bottles or packs costs the price of 4. Storage shows each item's units and sets left and marks it **Running low** at two sets or fewer. Starter shades and event materials never run out. The starting 30 coins buy Lilac mist (12) and a Blending sponge (8) for Aura, but not Magnetic jade (28) with a Magnet (12). Players can also practice with samples before investing. Saves from before December 22 arrive with one full bottle or pack of each polish and art they had bought. See the [recipe book](nail-recipes.md) for shared tools, costs and actions. Stocking a specialty allows the owner to offer it before confirming a direct request. It adds 15 coins to the base price. Guests may request stocked specialties from day two.

At level 2, unlock a 30-coin seasonal display and a 45-coin lamp. Choose the type in Décor. The display stays on the counter. Only the current arrangement counts toward the forecast and matching collection. Pet adoptions cost 40 for the kitten, 50 for the rabbit and 65 for the puppy. Keep previously adopted pets. Garden green is included. Blush leaves and Silver blue cost 12 and 16.

Fixed wall styles cost 60, 85 or 110. The 180-coin RGB wall package accepts the color picker or six HEX digits with an optional #. Floors have fixed finishes at 90, 120 and 150. See the [catalog](../src/content/finishes.ts). Switching owned finishes is free. Walls and floors have no effect on Trending Decoration.

## Daily bills and loans

The [cost calculation](../src/game/studio.ts) uses paid visits and the salon configuration at the moment of reopening. The report and Bills show a running estimate. Staying after hours costs nothing by itself. Hiring, promotion or expanding before opening changes the bill for the day just ended.

| Cost | Daily coins |
| --- | --- |
| Water | 2 + 1 per paid visit |
| Electricity | 5 + 1 per paid gel visit |
| Rent | 25 initially, 35 from level 3, 50 with two desks, 65 with the wing |
| Technician | Each junior earns 10 + 2 per paid set they served. Each senior earns 16 + 3 per paid set they served. |
| Support | 5 each for the greeter, cashier and cleaner |
| Interest | 2% of unpaid principal from prior shifts, rounded up to a whole coin |

Only a shortfall at closing unlocks a 500-coin advance. Each requires a player click. Interest never compounds. Repayments cover older principal first, and the player must keep enough for bills after the interest adjustment. The closing report subtracts purchases and expenses from income, excluding financing. Debt carries over. Opening the next day deducts bills exactly once and resets daily borrowing and payment totals.

For example, an empty first day costs 32. Starting with 30, borrowing 500 and opening the next day leaves 498. The next interest estimate is 10. Repaying 100 lowers principal to 400 and interest to 8.

## Customer requests and earnings

From day two, one guest may ask for missing supplies. The owner can restock, offer a stocked alternative or decline for free. Once seated, guests either state a request or ask for [three recommendations](gameplay.md#consultations). Show treatment, color, accent, price and potential tip at consultation. Confirm the order and lock its bonuses when service starts. Finishing produces an unpaid bill. Pay once at the register after checkout, including when staff do the work. Guests who leave before service earn the salon nothing.

| Service | Base coins | Happy guest tip | Reputation stars | Junior seconds at the default pace |
| --- | ---: | ---: | ---: | ---: |
| Classic polish | 20 | 5 | 1 | 52 |
| Gel manicure | 35 | 10 | 2 | 68 |
| Pedicure, future lounge | 50 | 10 | 3 | Planned |

Plain is included. Requested glitter earns 10 extra coins. Requested daisies or hearts earn 15. Pay the art fee only when the delivered accent matches the request. Award the tip for a review of at least four stars. A direct order also requires a full match. An optional accent on a color-only request earns no art fee and still allows the color tip. Award the base revenue and reputation stars at checkout. Matching seasonal designs and weekly trending sets earn a single 10-coin premium. The [guest feedback rules](gameplay.md#feedback) determine review stars independently of reputation.

## Trending Decoration

Every Monday at 00:00 UTC the featured collection changes. Cycle Opening Day, After the Rain and Noir in order, starting December 14, 2026. Show the current collection, next change and how many slots match in each room.

Each room has five qualifying slots, one each for table, guest chair, tools, lamp and décor. All five must match the featured collection. The matching room earns an extra 20% of base plus earned art fees, rounded down. Exclude tips, seasonal premiums, VIP rewards and reputation from this calculation. Apply the bonus once per completed appointment. A different room’s furniture has no effect. Mixing collections costs no base earnings.

For example, a correctly completed gel manicure with daisies earns 35 + 15 + 10 = 60 coins. A fully matching featured room adds 10 for a total of 70. Four matching pieces earn 60. Swapping a lamp or crossing a weekly boundary during the appointment affects only later bookings.

## From technician to manager

At level 4 hire one technician per owned desk, up to four. At the default 8-minute pace during business hours, a junior delivers 90% technique in 52 seconds for classic or 68 for gel. A senior delivers 98% in 40 or 52 seconds. Faster tools reduce these times to 36 or 44 for juniors and 28 or 36 for seniors. The 12-minute setting multiplies those times by 1.5 and the 16-minute setting doubles them. Promote a specific idle junior for 150 coins. An idle technician takes a stocked direct request even while another guest is waiting to pay. The owner can choose a recommendation and assign it to any idle technician. Manual work already started stays with the owner.

Hire one greeter to welcome arrivals, one cashier to collect in register order and one cleaner to sweep and water the tall plant. These employees work automatically. With a technician, greeter and cashier, turn on **Manager mode** to let staff recommend favorites and substitute a stocked specialty when a request needs missing supplies or the salon has fewer than 5 units left. A swapped direct request is billed against what the guest asked for, so it loses the art fee, any seasonal or trending premium and the tip, and the review names the missing shade. The closing report lists each swap. Manager mode asks for confirmation and stays on permanently. It also adds the computer's **Restock** tab: with Auto-restock on, staff reorder polish and art that falls under each item's rule (default 2 sets) at 20% over shop price, within a daily limit (default 150 coins), and skip orders the salon can't afford. Turning Auto-restock on or changing a rule orders anything already under its rule at once. Staff keep their jobs. The owner controls opening the next day.

The [save](../src/storage/progress.ts) preserves the team, active jobs, payments, purchases and the current shift. Version 8 salons keep their existing technician and second desk. See the [gameplay plan](gameplay.md#closing-the-salon) for demand and the [future investigations](future-features.md) for account saves.
