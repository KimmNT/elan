# Every plant needs care

**Owner's request (December 24, 2026).** "every tree in my current store and future stores is interactable, which mean they can dry out, need watering, add more dirty spots."

## Owner's answers

- **Drying.** Staggered: each plant wilts at its own time of the shop day, so one or two are thirsty at a time.
- **Weights.** Keep today's: each dry plant costs 25 cleanliness, each dirty spot 15.
- **Dirt.** More spots, spread over the whole floor, still added as guests pay.

## Today

- Only the tall plant dries, once a day at noon (−25).
- The other nine pots have a daily "give it a drink" touch with no effect.
- Dirt has three fixed spots, and one is added for every second payment (−15 each).
- Cleanliness is `100 − 15·spots − 25·dry`. Below 80 costs one guest tomorrow.

## Design

- **Every plant is a care spot.** This covers every pot the salon shows:
  - the tall plant, window, bench, floor, shelf, cabinet, counter and desk plants;
  - the second desk's plant, once that desk is owned;
  - the display, while décor is on;
  - the planters on desks 3 and 4, once the wing is owned (new spots).
- **Each plant gets its own wilt time each shop day.** Times are spread evenly between opening and closing, with a small daily shuffle, the same after a reload.
  - A wilting plant shows the wilted look, and its caption reads "Water plant".
  - Watering keeps it fresh until the next day.
  - A plant whose desk or décor isn't shown never wilts.
- **Cleanliness** becomes `max(0, 100 − 15·spots − 25·dry plants)`.
  - A consequence of keeping today's weights: one thirsty plant at closing already drops cleanliness to 75%, which costs a guest tomorrow.
- **Dirt spots.** About eight spots across the floor: by the door, the bench, the desks, the till and the rug, plus two in the wing once it is owned. One is still added for every second payment.
- **The cleaner** waters the plant that has been dry longest first, then sweeps the oldest spot, as today.
  - Closing waits for the cleaner while anything is dry or dirty, as today.
- **The plant card** keeps its words: "The leaves are wilting. Water to restore 25% cleanliness." for a dry plant, "The soil is still damp." otherwise.
- **The save** holds the list of dry plants and the day's wilt times in place of `dry`/`watered`. Old saves migrate by reading `dry` as the tall plant being dry.

## Future stores

- Plants and dirt spots come from the store's own layout list.
- Any store the owner runs later gets the same care by listing its plants and spots.
- The town's shops belong to other people and stay as they are.

## Left to the builder

- Exact spot positions, and the shuffle.
- The Vietnamese strings.
- The landing page entry and the project log.
