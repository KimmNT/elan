# élan gameplay plan

The [first playable](first-playable.md) follows one guest from the salon entrance to checkout. These rules describe how the salon grows after that first visit. Numbers are initial playtest settings. See [progression and prices](progression.md) for equipment, hires and collections.

## Consultations

Give each guest a persistent name, three favorite tags and a short visit history. Show the tags and portrait during consultation. Each guest has a signature recommendation, such as Mia’s Peach Blossom or Hannah’s Matcha Picnic. Lily likes cats, quiet afternoons and sweet treats. She can still order plain rose pink. Always honor an explicit request over guessed preferences.

The first shift has three direct orders and one request for advice. From day two most direct orders reflect the weekly trend or the guest’s tastes. One guest per day may request missing supplies. Offer a stocked specialty, shop and return, or decline without losing reputation. Declines are counted separately from missed visits. In Manager mode the team offers a stocked replacement. Outside Manager mode the owner handles this choice.

Start with a guided direct order. Once the three choices are available, alternate direct requests and advice, aiming for about one consultation in three asking for advice. Keep the same choices if the player leaves the desk or reloads. Provide all three prices up front. Require the player to select one and confirm it with the guest.

| Offer | Selection rule | Lily’s December example | Price |
| --- | --- | --- | ---: |
| Favorite | Use at least two liked tags and a familiar finish | Milk Tea, a calm caramel nude inspired by dessert | 20 |
| Wild card | Draw a distinct mid-price set from the unlocked catalog | Neon Pop, electric glitter with no matching tags | 30 |
| Seasonal | Feature a design from the active event | Snow Paws, silver paw prints matching her love of cats | 45 |

These are classic polish prices in coins, before tips and furniture bonuses. Charge the service base plus 0, 10 or 25 respectively. The seasonal 25 includes 15 for detailed art and a 10-coin seasonal premium. Use the corresponding service base for gel. Never add the same accent fee twice. If three distinct feasible choices are unavailable, offer a direct request. Provide a beginner-friendly seasonal stencil during events. A wild card can be an excellent match by chance.

## Hands-on techniques

- **Polish.** Drag from base to tip. Score each nail from 0 to 100 using 70% coverage, 20% clean edges and 10% stroke direction. Unpainted nails score zero. Average the five scores.
- **Details.** Pick any swatch or mix a custom base for the whole set, paint five nails and open Add details. Choose a tool for each layer, then trace, tap or drag on the enlarged nail. Use Undo to correct a mark. The finished detail repeats on the accent nails or across the set. [Recipes](nail-recipes.md) gives each sequence and its shopping list.
- **Cat-eye.** Drag the magnet diagonally through wet Magnetic jade, then use the lamp and Glass top. Snow Paws takes a different path. Set Silver blue before dotting the pad and three toes.
- **Scoring.** Round the average polish score, then subtract two points per wrong tool, up to ten. An incomplete gesture can be retried. Manual work is untimed. Practice offers free samples without paying out a guest order.

## Feedback

For recommendations, style fit is 100 for two or three favorite tags, 60 for one and 0 for none. For direct requests, use 100 for a full match, 60 for the requested shade with the wrong accent and 0 for the wrong shade. Always show why the guest reacted that way.

Review score = round(0.55 × manicure success + 0.45 × style fit).

| Score | Review | Guest reaction |
| --- | --- | --- |
| 90–100 | 5 stars | Delighted |
| 75–89 | 4 stars | Happy |
| 60–74 | 3 stars | Mixed |
| 40–59 | 2 stars | Disappointed |
| 0–39 | 1 star | Unhappy |

At 90% success, Milk Tea earns 95 points and five stars. Neon Pop earns 50 points and two stars. Snow Paws earns 77 points and four stars. A perfectly applied design with zero matching favorites still scores only 55. Show feedback about taste and technique separately. A poor recommendation should suggest what to try on the next visit.

## Trends and seasons

Select the row of style icons under the salon clock to see this week’s collection, the three matching nail styles and the coin bonus. Select it again to close the details.

Three systems affect different decisions.

- **Weekly nail trend.** Three styles rotate with the featured collection every Monday and earn 10 extra coins for a matching order. A later challenge could rotate a requested color and technique. Give the player a practice pattern. Complete three matching sets at 75% success or better to permanently unlock that pattern. A beginner version uses already available tools. Carry unfinished progress forward when the trend returns.
- **Seasonal collection.** Introduce limited designs, ingredients and decorative accents. The featured nail set earns a 10-coin premium during its event. Owned designs remain available afterward at their normal art price. Start with October Halloween and December Christmas. Use rainy-season collections during quieter months.
- **Trending Decoration.** Matching five room slots to the featured furniture collection earns the [weekly 20% bonus](progression.md#trending-decoration). A separate seasonal window display affects foot traffic. A player can keep Noir furniture and hang Christmas lights together.

Use the current UTC calendar for weekly and seasonal changes. Snapshot the active premiums at service confirmation. Check the current event under Décor and replace expired decorations before opening.

## Salon care

Select the cleanliness ring under the clock to see the checklist. The ring turns amber below 80%. Move within reach of a task and click its label or the object itself. These actions are available before and after closing. The clock advances only during open floor play, including skipped waits.

| Event | Effect | Recovery |
| --- | --- | --- |
| First, third and subsequent odd-numbered payments each day | A muddy patch appears at the first free spot, up to three. Each costs 15 cleanliness points. | Sweep a patch to restore 15. |
| Clock reaches noon | The tall plant wilts once and costs 25 points while dry. | Water it to restore 25. |
| Visit a pet | Name each animal under Décor → Pet. Each can show one heart per day. | Optional, with no cleanliness effect. |
| Visit a small pot or display | Water it independently once per day. | Optional, with no cleanliness effect. |

Cleanliness starts at 100. Unfinished cleaning and dry soil carry into the next day. A healthy plant and a spotless floor always restore 100. Choosing a plant style changes the foliage and pots throughout the room. Seasonal blooms keep their event colors. Cleaning changes the internal booking forecast immediately. Completed guest ratings and payments stay fixed.

## Closing the salon

Open from 09:00 to 17:00. The final scheduled guest may leave early, giving the player time to clean or skip to close. Early closing and 17:00 both stop new arrivals. Guests still at the entrance leave. Finish guests already welcomed and settle unpaid bills. Wait until the last departing character has walked out, then play the evening transition and show the report. The chosen pace continues after hours until bedtime. The salon and town share one clock.

Total income sums paid receipts including tips and bonuses. Served counts those receipts. Average feedback uses their star ratings to one decimal place, or shows “No reviews” on an empty day. List seasonal premiums, room bonuses, purchases, bills, income after costs, guest comments, missed guests, staff orders and progress toward the next level. Players can return to the floor to clean or decorate. Cover the [daily bills](progression.md#daily-bills-and-loans) before starting a new day with a sunrise transition. Keep the following demand calculation internal.

1. Keep four guests for the tutorial. For subsequent shifts, start with six guests and add two per additional desk.
2. Average the day’s checked-out guest reviews, round to the nearest whole star with halves up and subtract three. This gives a change of −2 to +2 guests. With no reviews, use zero change.
3. Add one guest for a current seasonal display, zero for everyday décor, or subtract one for an expired event display. For example, Halloween pumpkins in December cost one guest. Apply this once per salon.
4. Subtract one guest if cleanliness is below 80%. Remove that penalty if the player tidies up before opening.
5. Add the changes to the baseline and clamp the result between two guests and three above baseline. Fix the group size at opening to the number of desks. Space groups evenly across the shift, with one second between guests in a group. The tutorial and shifts migrated in progress keep their original spacing. Recalculate from baseline each day so a rough shift is recoverable.

For a one-room salon with only Lily’s review, a five-star Milk Tea visit and Christmas lights bring nine guests. Two-star Neon Pop and Halloween pumpkins bring four. Keep a quiet shift playable by offering practice, decorating and early closing.

## Planned regulars, staff and new business

- **Loyalty.** After two happy visits, a guest becomes a regular. Remember their last design and preferred artist. After four happy visits they may request an occasion booking. Show one short personal detail on return.
- **VIP appointments.** From level 5, reserve a time and desk for an occasion such as Lily’s wedding. A preview of the brief lets players prepare supplies. Four or five stars earn a 25-coin bonus and a keepsake pattern. Let players decline without penalty.
- **Specialists.** Give each technician one specialty. Speed shortens staff timers by 15%. Fine detail adds 10 technique points up to 100. Guest care adds 15 seconds of waiting patience to guests they welcome. Keep learned designs and assignments visible in the staff roster.
- **Supplier deliveries.** Every third in-game morning, offer three optional items from rare shades, alternate tools and limited furniture. Show price and next delivery. Keep basic supplies free and keep the daily unstocked request as the only exception.
- **Offline earnings.** From manager mode, trained staff at equipped stations earn 10 coins per staffed station per full hour away, capped at four hours. Show a single itemized claim on return. Store the claim and new time together, ignore negative elapsed time and preserve partial hours below the cap. Offline credits produce no reviews, VIP rewards or simulated missed customers.

## First playtests

Check whether players can find the register without directions after the tutorial, whether painting five nails stays enjoyable over several visits, and whether they ever pick the middle offer. Measure the time to first hire. If every player chooses the most expensive set, test guests who return specifically because an affordable favorite made them happy.
