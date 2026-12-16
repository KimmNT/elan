# élan first playable

Build one complete opening shift in a small Vietnamese nail salon. The first milestone is a desktop browser game with a fixed three-quarter overhead 3D view, WASD movement and mouse interactions. Keep the page at `index.html` as the public preview and give the game a separate entry point. The two images below are concept art for the proposed interaction.

## On the salon floor

![Greeting Linh beside the entrance, with the nail station and register visible](../landing/images/salon-floor.webp)

Set the game in a present-day Vietnamese neighborhood. Use a glass storefront, a sidewalk coffee cart, parked scooters and rain on concrete to locate the shop. Dress the artist in a practical apron and guests in everyday clothes. Keep the models softly stylized, with matte materials, simple silhouettes and natural proportions. Use plain charcoal controls, clear white sans-serif labels and a single marker for the player. Carry the sage task lamp and dusty rose towel into the close-up.

Start with an orthographic camera approximately 55° above the floor. Cut away the roof and near walls. Keep the entrance, bench, manicure desk, till and the paths between them visible. Use muted [Opening Day](../landing/images/opening-day.webp) colors and soft lighting. Keep the scene legible when a character stands behind furniture. Use separate 3D models for swappable [room pieces](art-direction/salon-collections.md).

WASD moves relative to the screen. Normalize diagonal speed. Highlight the nearest usable target under the cursor, show the action on hover, and require a clear path within about 1.5 metres to act. Clicking from too far away shows where to stand. Let the player walk away from a consultation and resume it. Keep cash, time, reputation and the next pending task visible. Add touch movement and tap controls in a later mobile pass.

1. **Welcome.** Linh enters. Approach and click her to greet her. She takes the next open station. Reserve the seat before she starts moving. Other arrivals wait on the bench in arrival order until a station opens. Show waiting patience, pause it for seated guests and never time out an unpaid bill. Keep the first guest patient for the tutorial.
2. **Consult.** Walk to the occupied desk and click the guest. Reveal either a direct request or three [recommendations](gameplay.md#consultations). Show the requested design, its price, the potential tip and any bonus. Confirm before starting. Keep the confirmed order fixed.
3. **Work.** Transition to the close-up below. Finishing records the quality, freezes the bill and offers to save the design. A lookbook entry helps choose a design and later trains staff. The owner still paints each manual order.
4. **Check out.** The guest stands, frees the seat and walks to the till. A new guest can take the station. Queue bills in order of arrival at the till. Approach the register, click it and confirm the front guest’s itemized bill. Collect coins, reputation and feedback exactly once. The guest leaves with a short, specific comment.
5. **Close.** Stop accepting new guests at closing time. Finish everyone already welcomed, including unpaid checkouts. Show the [closing report and tomorrow’s forecast](gameplay.md#closing-the-salon). Reinvest in furniture, tools, another room or training.

## At the desk

![A close-up rose pink manicure in progress](../landing/images/manicure.webp)

Start with one hand representing the set. Drag from cuticle to tip on each of five nails. Track coverage inside the nail, overspill outside and the direction of the stroke. Show progress on each nail, a single-nail undo and a visible finish action. Preserve mouse capture when crossing the nail edge. A cancelled drag returns to the last completed stroke. Let players correct a rough edge before committing the service.

Use untimed input. Pause the salon clock and waiting patience while the owner is in the close-up for the first playtest. Staff jobs use service timers on the salon clock. The [gameplay plan](gameplay.md) covers drawing, magnetic polish, feedback and later systems.

## Build sequence

1. Block out the room and walk a single guest through greeting, seat reservation, consultation, polish, till and exit. Keep the Vite and TypeScript game rules independent of the renderer. Test the camera and navigation before commissioning all furniture models.
2. Add queued guests, one recommendation visit, the three favorites, success scoring, the lookbook, next-day demand and a versioned local save. Make the opening shift playable before adding more rooms.
3. Add gel and one art technique, level rewards, an equipment upgrade, a visible décor swap, one hire and the adjoining room. Use the same orders, bills and feedback rules for staff and owner.
4. Expand into the [full progression plan](progression.md), including manager mode, seasonal collections, specialist staff, deliveries and VIPs.

## Acceptance checklist

- [ ] The player can move, greet, consult, complete five nails, walk to the till and collect once. A finished but unpaid service changes neither balance nor reputation.
- [ ] Two guests cannot reserve one seat. A waiting guest advances when the occupant leaves for checkout. A blocked path is retried without losing the guest or locking a station.
- [ ] Each recommendation has a distinct price. For the same technique, an incompatible style scores below the favorite. A direct request takes priority over profile tags.
- [ ] Undo, a cancelled stroke and a second click at the register never duplicate progress or rewards.
- [ ] Reloading restores a pending bill and the same guest’s order. Reloading after payment cannot pay it again. Persist the receipt, payment and review together.
- [ ] Reviews and seasonal décor affect the next day. A quiet day always leaves a way to recover.
- [ ] The player can save and reuse a design, buy an affordable upgrade and unlock gel. A technician and owner can work at different stations.
- [ ] The desktop build works on static hosting. The public landing page remains usable at phone and desktop widths.
