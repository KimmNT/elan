# élan first playable

## Player experience

Run a small neighborhood nail salon. Turn a customer's request into a finished set, then invest the earnings in the studio. The lookbook connects the creative and management sides of the game. A design you save can later help your technician serve a customer with the same taste.

Use a readable portrait-first salon view grounded in the [Opening Day artwork](../landing/images/opening-day.webp). The design picker should show a close-up preview with named colors and accents. Keep the queue, station status, and cash visible during play. See [progression and prices](progression.md) for the planned balance and [salon collections](art-direction/salon-collections.md) for art direction.

## Core loop

1. A walk-in requests an available service and a polish color. Show the request and patience in the queue. A customer can leave if their patience runs out before seating.
2. Seat the customer at an open station. Choose a color and optional accent or reuse an eligible design from the lookbook.
3. Start the service. Show a short countdown while the player manages the queue. On completion, award the base fee, any earned art fee, room bonus, tip and reputation once. The tip requires a match on all requested design details.
4. Offer to save the finished design to the lookbook. Keep the color and accent available for future requests.
5. Handle every guest personally before hiring a technician at level 4. Staff can serve saved requests. Opening the adjoining room at level 5 adds a second station. Players can continue taking appointments while staff work.

Start with classic polish. Use a small palette and a few accents. Make the first walk-in easy to serve and tune the early economy so several appointments unlock a meaningful purchase. Keep service times, prices, rewards, and unlock thresholds together for playtesting.

## Build order for Astra 6.3

1. Set up a single browser app at the repository root. Vite and TypeScript are the proposed starting point, with the product and gameplay boundaries in [src/README.md](../src/README.md). Add the package manifest, lockfile, entry point, and local run and build instructions when implementing the app.
2. Build a full manual appointment from walk-in to payout. Add the nail preview, the tip calculation, and the lookbook before expanding the economy.
3. Add the station and equipment purchases, gel unlock, décor, and technician automation. Route manual and automatic appointments through the same game rules.
4. Add a versioned browser save for cash, reputation, purchases, unlocks, and lookbook designs. For the first build, restart the active queue on reload and pay only for completed appointments. Add original placeholder assets and verify the milestone on a narrow viewport.

## Acceptance checklist

- [ ] A new player can seat a customer, pick a design, complete a service, and collect the payout exactly once. Matching the request earns a tip.
- [ ] The player can save a finished design and use it for another appointment.
- [ ] An available station can serve one customer at a time. The player can buy and use a second station.
- [ ] Purchases respect the player's available cash. Buying the speed upgrade shortens subsequent services.
- [ ] Earning the required reputation unlocks gel manicures, and purchasing décor updates the salon.
- [ ] A hired technician can finish an eligible appointment from the lookbook while the player runs another station.
- [ ] Reloading restores earned cash, reputation, purchases, unlocks, and designs without paying twice for a completed appointment.
- [ ] The core loop can be played on a phone-width screen, and the app builds for static hosting.

## Later milestones

Expand the first décor swap into full collections and weekly Trending Decoration. Add manager mode and a pedicure lounge, then explore press-on sets, extensions, retail, regulars, scheduled appointments and staff specialties.
