# élan progression and pricing

These are first playtest values. The [landing page](../index.html) previews the collections and pricing. The targets below guide game implementation.

## Opening shift

Start with 30 coins, zero reputation stars, one furnished room and six polish colors. The player seats each guest, chooses a design and finishes the service personally until the first hire. Start with Linh’s rose pink, Mai’s peach and An’s lavender. Offer to save each set to the lookbook. Repeat a saved request soon after the first hire so the player can see how delegation works.

## Unlocks

Reputation accumulates across visits. Reaching a level grants access to its catalog. Purchases spend coins, never stars. Each level includes earlier unlocks.

| Level | Total stars | New options | Coin prices |
| --- | ---: | --- | --- |
| 1 | 0 | Opening Day furnishings, classic polish, plain finish | Included |
| 2 | 3 | Glitter, After the Rain lamp and décor | Glitter included, lamp 45, décor 30 |
| 3 | 5 | Gel manicure, daisies, hearts, remaining After the Rain pieces | Services and art included, table 90, chair 60, tools 40 |
| 4 | 8 | First technician and faster equipment | Hire 150, equipment 80 |
| 5 | 12 | Open the adjoining room with a second desk, and unlock Noir | Room 120, table 140, chair 95, tools 65, lamp 75, décor 50 |
| 6 | 20 | Team management, independent service training, second technician | Training included, hire 240 |
| 7 | 35 | Open a pedicure lounge with a staffed-service slot | Room 450 |

After the Rain costs 265 coins and Noir costs 425 from scratch. Deduct owned pieces from a set purchase. Players can equip owned finishes across rooms. The 80-coin equipment upgrade reduces service time to 62.5%, rounded up to a whole second. Appearance and performance are independent.

## Customer requests and earnings

Only offer requests the salon can fulfill. Show treatment, color, requested accent, base price and potential tip before seating. Lock the request and room bonus when service starts. Pay once on completion, including when staff do the work. Guests who leave before service earn the salon nothing.

| Service | Base coins | Perfect match tip | Stars | Seconds |
| --- | ---: | ---: | ---: | ---: |
| Classic polish | 20 | 5 | 1 | 8 |
| Gel manicure | 35 | 10 | 2 | 12 |
| Pedicure, future lounge | 50 | 10 | 3 | 16 |

Plain is included. Requested glitter earns 10 extra coins. Requested daisies or hearts earn 15. Pay the art fee only when the delivered accent matches the request. Award the tip only when both color and accent match. An optional accent on a color-only request earns no art fee and still allows the color tip. Award base revenue and stars for any completed treatment.

## Trending Decoration

Every Monday at 00:00 UTC the featured collection changes. Cycle Opening Day, After the Rain and Noir in order, starting December 14, 2026. Show the current collection, next change and how many slots match in each room.

Each room has five qualifying slots, one each for table, guest chair, tools, lamp and décor. All five must match the featured collection. The matching room earns an extra 20% of base plus earned art fees, rounded down. Tips and reputation stay separate. Apply the bonus once per completed appointment. A different room’s furniture has no effect. Mixing collections costs no base earnings.

For example, a correctly completed gel manicure with daisies earns 35 + 15 + 10 = 60 coins. A fully matching featured room adds 10 for a total of 70. Four matching pieces earn 60. Swapping a lamp or crossing a weekly boundary during the appointment affects only later bookings.

## From technician to manager

Each person can serve one guest at a time. Hiring the first technician lets the player delegate saved combinations. Offer the next eligible guest to an idle technician with a free station. Reserve the guest, staff member and station together. Keep the owner free to handle new requests. With one room they take turns. With two rooms they can work simultaneously.

At level 6, train technicians to handle unfamiliar requests for unlocked services. Management mode lets the player assign staff, prioritize guests, set room styles and plan expansion while staff run the queue. Players can switch back to manual service at any time. Each hire has a one-time price with no recurring wage in the first playtest.

Save coins, stars, staff, opened rooms, owned pieces, each room’s equipped pieces, equipment upgrades and saved designs. Derive the level and weekly feature on load. Preserve purchases from the early prototype, mapping a second desk to the adjoining room and existing décor to an owned decoration.
