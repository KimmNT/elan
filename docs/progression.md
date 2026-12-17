# élan progression and pricing

These are first playtest values. The [landing page](../index.html) previews the collections and pricing. The targets below guide game implementation.

## Opening shift

Start with 30 coins, zero reputation stars, one furnished room and six polish colors. Use WASD to walk and click nearby guests to greet them. They walk to a free station. Consult each seated guest, complete the design personally and take payment at the till until the first hire. Start with Lily’s rose pink, Mia’s peach and Annie’s lavender. Offer to save each set to the lookbook.

## Owner and Wardrobe

Enter a name of up to 24 characters. The initial female look includes a high bun and pink ribbon. The male look starts with a short crop and no ribbon. Both start in a charcoal top, slate trousers, cream sneakers and a removable sage apron. All owners can use six skin tones, four eye colors, three hairstyles and six natural hair colors for free. Gender is fixed. Changing a name or an owned outfit costs nothing.

The [Fashion catalog](../src/content/wardrobe.ts) uses the salon wallet. Purchases count in the day’s spending. Try on any piece before buying, even if it unlocks later. Choose one head accessory and up to two different wrist items. These are cosmetic choices with no effect on orders or reviews.

| Slot | Level 1 · coins | Level 2 · coins | Level 3 · coins |
| --- | --- | --- | --- |
| Hair | High ponytail 35, long waves 40 | Curly crop 45 | Braided crown 60 |
| Hair color | Six natural shades included | Candy pink, violet, lagoon teal or coral red 30 each | |
| Head | Pearl clip 15, claw clip 18, headband 20 | Flower pin 22 | |
| Wrist | Beaded bracelet 14 | Gold bracelet 25, leather watch 30 | |
| Top | Striped shirt 40, knit sweater 45 | | Wrap blouse 55, cardigan 60 |
| Bottoms | Denim jeans 35 | Pleated skirt 40 | Wide trousers 45 |
| Shoes | Ballet flats 25, loafers 30 | Ankle boots 45 | |

## Unlocks

Reputation accumulates across visits. Reaching a level grants access to its catalog. Purchases spend coins, never stars. Each level includes earlier unlocks.

| Level | Total stars | New options | Coin prices |
| --- | ---: | --- | --- |
| 1 | 0 | Opening Day furnishings, classic polish, plain finish | Included |
| 2 | 3 | Glitter, After the Rain lamp and décor | Glitter included, lamp 45, décor 30 |
| 3 | 5 | Gel manicure, daisies, hearts, remaining After the Rain pieces | Services and art included, table 90, chair 60, tools 40 |
| 4 | 8 | One junior or senior technician and faster equipment | Junior 150, senior 300, equipment 80 |
| 5 | 12 | Open the adjoining room with a second desk, and unlock Noir | Room 120, table 140, chair 95, tools 65, lamp 75, décor 50 |
| 6 | 20 | Team management, independent service training, second technician | Training included, hire 240 |
| 7 | 35 | Open a pedicure lounge with a staffed-service slot | Room 450 |

After the Rain costs 265 coins and Noir costs 425 from scratch. Deduct owned pieces from a set purchase. Players can equip owned finishes across rooms. The 80-coin equipment upgrade reduces automated service time to 62.5%, rounded up to a whole second. Appearance and performance are independent.

## Salon computer

Supplies are permanent purchases available from day one. Players can spend 26 of their starting 30 coins on Magnetic jade and a Magnet, or practice with samples before investing. See the [recipe book](nail-recipes.md) for shared tools, costs and actions. Stocking a specialty allows the owner to offer it before confirming a direct request. It adds 15 coins to the base price. Guests may request stocked specialties from day two.

At level 2, unlock a 30-coin seasonal display and a 45-coin lamp. Choose the type in Décor. The display stays on the counter. Only the current arrangement counts toward the forecast and matching collection. Pet adoptions cost 40 for the kitten, 50 for the rabbit and 65 for the puppy. Keep previously adopted pets. Garden green is included. Blush leaves and Silver blue cost 12 and 16.

Fixed wall styles cost 60, 85 or 110. The 180-coin RGB wall package accepts the color picker or six HEX digits with an optional #. Floors have fixed finishes at 90, 120 and 150. See the [catalog](../src/content/finishes.ts). Switching owned finishes is free. Walls and floors have no effect on Trending Decoration.

## Daily bills and loans

The [cost calculation](../src/game/studio.ts) uses paid visits and the salon configuration at the moment of reopening. The report and Bills show a running estimate. Staying after hours costs nothing by itself. Hiring, promotion or adding a second station before opening changes the bill for the day just ended.

| Cost | Daily coins |
| --- | --- |
| Water | 4 + 2 per paid visit |
| Electricity | 10 + 3 per paid gel visit |
| Rent | 50 initially, 75 from level 3, 120 with a second station |
| Employee | 0 without staff, 25 + 5 per staff visit for a junior, 40 + 7 per staff visit for a senior |
| Interest | 2% of unpaid principal from prior shifts, rounded up to a whole coin |

Only a shortfall at closing unlocks a 500-coin advance. Each requires a player click. Interest never compounds. Repayments cover older principal first, and the player must keep enough for bills after the interest adjustment. The closing report subtracts purchases and expenses from income, excluding financing. Debt carries over. Opening the next day deducts bills exactly once and resets daily borrowing and payment totals.

For example, an empty first day costs 64. Starting with 30, borrowing 500 and opening the next day leaves 466. The next interest estimate is 10. Repaying 100 lowers principal to 400 and interest to 8.

## Customer requests and earnings

Only offer requests the salon can fulfill. Once seated, guests either state a request or ask for [three recommendations](gameplay.md#consultations). Show treatment, color, accent, price and potential tip at consultation. Confirm the order and lock its bonuses when service starts. Finishing produces an unpaid bill. Pay once at the register after checkout, including when staff do the work. Guests who leave before service earn the salon nothing.

| Service | Base coins | Happy guest tip | Reputation stars | Staff seconds |
| --- | ---: | ---: | ---: | ---: |
| Classic polish | 20 | 5 | 1 | 8 |
| Gel manicure | 35 | 10 | 2 | 12 |
| Pedicure, future lounge | 50 | 10 | 3 | 16 |

Plain is included. Requested glitter earns 10 extra coins. Requested daisies or hearts earn 15. Pay the art fee only when the delivered accent matches the request. Award the tip for a review of at least four stars. A direct order also requires a full match. An optional accent on a color-only request earns no art fee and still allows the color tip. Award the base revenue and reputation stars at checkout. Collect the 10-coin seasonal premium only on a completed seasonal design. The [guest feedback rules](gameplay.md#feedback) determine review stars independently of reputation.

## Trending Decoration

Every Monday at 00:00 UTC the featured collection changes. Cycle Opening Day, After the Rain and Noir in order, starting December 14, 2026. Show the current collection, next change and how many slots match in each room.

Each room has five qualifying slots, one each for table, guest chair, tools, lamp and décor. All five must match the featured collection. The matching room earns an extra 20% of base plus earned art fees, rounded down. Exclude tips, seasonal premiums, VIP rewards and reputation from this calculation. Apply the bonus once per completed appointment. A different room’s furniture has no effect. Mixing collections costs no base earnings.

For example, a correctly completed gel manicure with daisies earns 35 + 15 + 10 = 60 coins. A fully matching featured room adds 10 for a total of 70. Four matching pieces earn 60. Swapping a lamp or crossing a weekly boundary during the appointment affects only later bookings.

## From technician to manager

Hire one technician at level 4. A junior delivers 90% technique in 8 seconds for classic or 12 for gel. A senior delivers 98% in 5 or 8 seconds. Faster tools reduce these times to 5 or 8 for juniors and 4 or 5 for seniors. Promote an idle junior for 150 coins. An idle technician takes the next seated direct order even while another guest is waiting to pay. For advice, the owner selects the design and can hand it to an idle technician. Manual work already started stays with the owner. The owner greets and collects. Two stations let the owner and technician work together.

Planned for later levels, manager mode would let trained staff greet, recommend and check out guests. Players could assign staff, prioritize guests and plan expansion while staff run the queue.

Save coins, stars, staff, opened rooms, owned pieces, each room’s equipped pieces, equipment upgrades, saved designs, guest loyalty, trend progress, active orders, reserved seats, unpaid bills, claimed earnings and the daily ledger. Derive the level and weekly feature on load. Preserve purchases from the early prototype, mapping a second desk to the adjoining room and existing décor to an owned decoration.
