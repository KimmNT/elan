# élan first playable

Play an opening shift in a small Vietnamese nail salon. The browser game at `game.html` runs on desktop and tablet. It uses a fixed three-quarter overhead 3D view, WASD or right-click movement and left-click interactions, or taps on a touch screen. The public preview lives at `index.html`. The room images are offline renders of the current models. The manicure screenshot shows the December 16 playtest.

## Current playable scope

On the first visit, enter a name and choose a female or male owner. Both have the full [fashion catalog](progression.md#owner-and-wardrobe). The same 3D character appears at the mirror and on the salon floor. Drag to turn and use Face, Side or Wrist for details. Choose **Start my salon** to confirm gender and begin. Returning players upgrading an older salon complete this step once with the shift paused.

![Owner creation in the fitting room](../landing/images/owner-creator.webp)

Day one has three direct requests followed by a recommendation. A full shift takes 4 minutes by default. In the salon or town, choose **Settings → Workday length** to select 4, 6 or 8 minutes. The clock keeps its current time when you switch. Skip wait and Close early remain available. Menus, manual painting and the first welcome pause the clock. A saved order resumes at its desk with clean nails. The local save keeps confirmed orders, finished designs, bills and payments. Individual strokes reset on reload.

The salon opens at 09:00. Without a cleaner, every plant in the salon dries out once a day, each at its own hour, and the hours change daily; a dry plant droops and its label reads **Water plant**. Some guests leave muddy footprints at checkout, anywhere on the floor: up to eight, ten with the second room. Each dry plant costs 25% cleanliness and each footprint 15%. Click **Cleanliness** for a checklist, then walk to the plant or a mark on the floor and click its label. Plants left dry at closing stay dry overnight. A hired cleaner prevents one in five plant wilts and one in five footprints over time. Hiring does not remove existing mess. Open **Décor** and select **Tree** for a shared look or **Pet** to name the ginger cat and adopt companions with coins. Each gives a daily heart. Standing characters start a gesture after five seconds without moving.

Click the computer on the checkout counter to buy supplies, check Storage, practice [28 specialties and Snow Paws](nail-recipes.md) or change Décor. Classic and gel share the five-nail brush. For any set, choose a swatch or mix a custom shade before adding details. For detailed orders, build each layer on the enlarged nail with the matching tool. The finished detail repeats across the set or the accent nails.

At level 4, use **Salon Update → Team** to hire technicians, a greeter, a cashier and a cleaner. A staffed salon can run visits in Manager mode. The owner opens the next shift. The second desk fits in the original room. The third comes with a new wing, with space for a fourth. A salon can have up to four technicians and three support employees. The **Staff uniform** (150 coins, bought once at the Décor store in town) lets you pick one uniform colour and one apron colour for the whole team in **Team → Uniform**; guests never wear those colours, and a honey arrow and floor ring show where the owner stands. See [progression](progression.md) for prices and prerequisites.

![Expanded salon with four desks](../landing/images/salon-wing.webp)

The starter furniture qualifies during Opening Day weeks. Equipping a different lamp or counter display breaks the matching set. Switch back for free. Other complete furniture sets, a pedicure lounge, unrestricted freehand art and technician specializations remain planned.

Use **Décor** to buy fixed floor and wall finishes or unlock custom wall paint. In town or at home, open **Bills & report** beside the coins. Expand **élan** for rent, utilities, wages and interest. The estimate becomes a closing report when service and cleaning finish. It shows the projected waking balance. Going to bed pays the bills and borrows in 500-coin increments if needed. See the [daily costs and repayment example](progression.md#daily-bills-and-loans).

Walking, gym training and Library lessons use Stamina. Below 25, the owner walks slower. Sleeping refills the whole Stamina bar. For 8 coins, buy an **Energy drink** at the café, then press **B**, select the can and choose **Drink** to restore 40 Stamina and 10 thirst, up to their limits. Buy a spare to keep in the bag for later.

In town, open **Settings → Town decorations** to preview any of [six outdoor looks](town-seasons.md) for this visit. Calendar uses UTC. Birthday appears on January 21, 2027, Tết on February 1–13, 2027 and Valentine’s Day each February 14. Other dates follow the salon season. Previews leave music, orders and saved progress alone.

Every place has its own sound under the music. Listen for room air in the salon, crowds at the restaurant and café, steel at the gym, and the river, birds and paper near the park, City Hall and Library. Piano is available from the start. Buy the **Music box** for 120 coins at Décor in town. Open **Settings → Sound** to use **élan Radio**. Play or pause the current track. Previous and Next become available when the station has at least two songs. One song and queue follow you as you walk through town, including entering and leaving buildings. Ambience changes with the location. When traveling between the salon and town loads another page, the station resumes at its saved track position. A short loading gap or a browser-required gesture may be needed. **Automatic** follows the calendar, **Everyday** plays the local station, and Christmas, Halloween and Rainy season stay selected across calendar changes. These choices affect music alone. When a seasonal video list is empty, the local station plays. Sound starts on the first click, tap or key. A speaker button appears if the browser holds it back. The Settings gear in the salon and town controls music, place sounds and effects independently.

![Custom wall color, checkerboard tiles, blush leaves and a kitten](../landing/images/custom-salon.webp)

Open **Perfume Shop** and **Massage & Spa** in either order. Enable Manager mode at each existing business, pass three Library lessons for the new service and buy its permit at City Hall. Choose any vacant shop's pin in **3D map** or **Illustrated**, then **View shop**. Confirm the lease, serve a guest and collect payment while the salon keeps running. The [other three businesses](stores-town.md#store-expansion) are planned.

Use the [shop floor controls](../README.md#working-on-the-shop-floor) to take an order, work at a mixing desk or massage table and collect payment at the register. Up to two guests stand in line in arrival order. Their patience runs on the shared clock and waiting ends at 17:00. In the Perfume Shop, pick and pour individual ingredient drops in order. Saved pours survive reload and go to one shared Gift wrapping station. The computer tracks ingredients, sells bottles and cases, and offers up to four mixing desks, finishes, the supply cabinet and staff including a cleaner. Enable Manager mode to have staff handle visits.

The Perfume tabletop presents six ingredient bottles around a central bottle. Gift wrapping offers four papers and four decorations. See the [project log](project-log.md) for desktop and Vietnamese touch verification.

## On the salon floor

![Greeting Lily beside the entrance, with the nail station and register visible](../landing/images/salon-morning.webp)

Keep the full playable view inside a present-day Vietnamese salon. Guests arrive just inside the door. Leave the exterior out of the camera view. Dress the artist in a practical apron and guests in everyday clothes. Keep the models softly stylized, with matte materials, simple silhouettes and natural proportions. Use charcoal controls, ivory labels, brass line icons and one marker for the player. Place interaction prompts above faces. Switch to cream for the nearby service action and green for care tasks. Carry the sage task lamp and dusty rose towel into the close-up.

Start with an orthographic camera approximately 55° above the floor. Cut away the roof and near walls. Keep the entrance, bench, manicure desk, till and the paths between them visible. Use muted [Opening Day](../landing/images/opening-day.webp) colors and soft lighting. Keep the scene legible when a character stands behind furniture. Use separate 3D models for swappable [room pieces](art-direction/salon-collections.md).

WASD moves relative to the screen. In **Esc → Movement**, enable right-click to walk to a floor position. The movement preference belongs to this browser. Normalize diagonal speed. Highlight the nearest usable target under the cursor, show the action on hover, and require a clear path within about 1.5 metres to act. Clicking from too far away shows where to stand. Let the player walk away from a consultation and resume it. Keep cash, time, reputation and the next pending task visible. On a tablet any finger or pen tap walks, whatever the setting: tap the floor to walk there, tap a label out of reach to walk to it, and tap a label in reach to use it. Taps on the 3D floor never act; things are used through their labels. A coarse pointer only changes the words (design: [tap to walk](superpowers/specs/2026-12-25-tap-to-walk-design.md)). Phones stay paused behind the small-screen notice.

1. **Welcome.** Lily enters. Approach and click her to greet her. She takes the next open station. Reserve the seat before she starts moving. Other arrivals wait on the bench in arrival order until a station opens. Show waiting patience, pause it for seated guests and never time out an unpaid bill. Keep the first guest patient for the tutorial.
2. **Consult.** Walk to the occupied desk and click the guest. Reveal either a direct request or three [recommendations](gameplay.md#consultations). Show the requested design, its price, the potential tip and any bonus. Confirm before starting. Keep the confirmed order fixed.
3. **Work.** Transition to the close-up below. Finishing records the quality, freezes the bill and offers to save the design. The owner can reuse a matching lookbook entry when painting a manual order.
4. **Check out.** The guest stands, frees the seat and walks to the till. A new guest can take the station. Queue bills in order of arrival at the till. Approach the register, click it and confirm the front guest’s itemized bill. Collect coins, reputation and feedback exactly once. The guest leaves with a short, specific comment.
5. **Close.** Stop arrivals at 17:00 or close early from the menu. Wait for everyone to walk out after checkout, then fade into the evening and show the [closing report](gameplay.md#closing-the-salon). Keep tomorrow’s head count hidden. Choose **Stay in salon** to clean and decorate without a timer. Use **Day report** to open the next day.

![After hours with the task lamp, blush plants and four pets](../landing/images/salon-evening.webp)

## At the desk

![A close-up rose pink manicure in progress](../landing/images/polish-play.webp)

Start with one hand representing the set. Drag from cuticle to tip on each of five nails. Track coverage inside the nail, overspill outside and the direction of the stroke. Show progress on each nail, a single-nail undo and a visible finish action. Preserve mouse capture when crossing the nail edge. A cancelled drag returns to the last completed stroke. Let players correct a rough edge before committing the service.

Use untimed input. Pause the salon clock and waiting patience while the owner is in the close-up for the first playtest. Staff jobs use service timers on the salon clock. The [gameplay plan](gameplay.md) covers drawing, magnetic polish, feedback and later systems.

## Build sequence

1. Block out the room and walk a single guest through greeting, seat reservation, consultation, polish, till and exit. Keep the Vite and TypeScript game rules independent of the renderer. Test the camera and navigation before commissioning all furniture models.
2. Add queued guests, one recommendation visit, the three favorites, success scoring, the lookbook, next-day demand and a versioned local save. Make the opening shift playable before adding more rooms.
3. Add gel and one art technique, level rewards, an equipment upgrade, a visible décor swap, one hire and the adjoining room. Use the same orders, bills and feedback rules for staff and owner.
4. Expand into the [full progression plan](progression.md), including seasonal collections, specialist staff, deliveries and VIPs.

## Acceptance checklist

- [x] The player can move, greet, consult, complete five nails, walk to the till and collect once. A finished but unpaid service changes neither balance nor reputation.
- [x] Two guests cannot reserve one seat. A waiting guest advances when the occupant leaves for checkout. A blocked path is retried without losing the guest or locking a station.
- [x] Each recommendation has a distinct price. For the same technique, an incompatible style scores below the favorite. A direct request takes priority over profile tags.
- [x] Undo, a cancelled stroke and a second click at the register never duplicate progress or rewards.
- [x] Reloading restores a pending bill and the same guest’s order. Reloading after payment cannot pay it again. Persist the receipt, payment and review together.
- [x] Opening an older save keeps élan as the first owned store. Confirmed orders, the register queue, staff, uniform colours and the owner's purchases carry over. Existing leases keep their original addresses.
- [x] Reloading a spa appointment preserves the request and oil already used. An unpaid bill survives reload until checkout. All stores settle together at bedtime.
- [x] The rental queue keeps guest order and patience across reloads. Checkout advances the queue once. Waiting guests leave at closing. See the [queue regressions](../tests/service-queue.test.mjs).
- [x] Each of five doors accepts either business. Saved perfume pours survive reload and the finished blend reaches the receipt.
- [ ] Repeat station routes, ingredient purchases and restocking, four desks, shared wrapping, cleaner, guest visits and Manager mode in the overhauled Perfume Shop. See the [project log](project-log.md) for verified coverage.
- [ ] Check the walkable shops in both languages on a physical tablet, including rotation during a visit.
- [x] Reviews and seasonal décor affect the next day. A quiet day always leaves a way to recover.
- [x] The player can save and reuse a design, buy an affordable upgrade and unlock gel. A technician and owner can work at different stations.
- [x] The desktop build works on static hosting. The public landing page remains usable at phone and desktop widths.
