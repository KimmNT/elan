# Tap to walk on tablets · December 25, 2026

## Why

The owner wants to play élan on a tablet. Fingers already work for anything with a label (a tap is a left click), but the owner cannot walk. Asked to choose between tap to walk, an on-screen joystick or both, the owner picked **tap to walk** (December 25).

## What exists today

- **Town street and rooms already walk on a tap.** `src/town/map.ts` `canvas.onclick` sends a tap on open ground to `pointOnStreet` (street) or `room.click` (rooms), and a tap on a building or shopkeeper approaches it first, then uses it on the next tap. The street shows "Tap the street to walk" when `(pointer: coarse)` matches.
- **The salon does not.** `src/world/scene.ts` walks the owner on WASD, or on a right click when the player picked mouse movement (`rightClick`, `rightPress`). A left click or tap only acts on labels (`pointerUp` → `hit` → `onAction`), and a label out of reach answers "Use WASD to walk closer to …". A tablet has no right click and no keys, so the owner is stuck.

## Goals

- On a touch screen the whole game is playable by tapping: walk anywhere in the salon, the street and every room, and use everything there.
- One rule everywhere: **tap open floor to walk there; tap a thing to walk to it, tap it again to use it** (the town's existing rule).
- Desktop play stays exactly as it is.

## Non-goals and anti-goals

- No joystick, no camera pan or pinch zoom in the salon (the camera stays inside the salon, AGENTS.md).
- No phone layout. Phones keep the landing page; this targets tablets (about 768 px wide and up, landscape and portrait).
- No change to the game rules or the save.
- Anti-goal: a tap that walks when the player meant to act (painting, dragging a colour, a card open) or acts when they meant to walk.

## Design

### Salon: tap to walk (the main work)

- **The switch is the pointer, not the setting.** A press from the primary finger or pen tip (`PointerEvent.pointerType` `touch` or `pen`, `isPrimary`) walks, whatever the WASD / mouse movement preference says. Desktop left click, WASD and the opt-in right click stay exactly as they are (my call, which Codex agrees with; the owner may still ask for left click to walk on desktop, as in the town). `(pointer: coarse)` only picks wording; a hybrid laptop with a touch screen keeps its mouse settings.
- **One walk for taps and right clicks.** A tap on open floor walks there. The route, the destination ring, the "walk round blocked ground" fallback and the stand spot next to furniture come from the existing right-click walk (`rightPress`): factor its body into one `walkToward(...)` used by both.
- **A tap walk survives the salon's updates.** Today `scene.ts` `sync` cancels the owner's path on every update when mouse movement is off (`if (!state.rightClick) this.cancelPath()`), and `main.ts` syncs on events such as a guest arriving or a plant wilting, so a tap walk would stop mid-route. Instead record where a path came from (keys, mouse, tap) and cancel a mouse path only when the movement preference actually changes. Test a guest arriving mid-route with both settings.
- **Labels walk too.** Labels are their own DOM buttons (`main.ts` pins, `onclick` → `act(id)`), so the canvas never sees those taps. Give `SalonWorld` (`src/world/index.ts`) an `approach(id)` that routes to the thing's real stand spot. A finger tap on a label out of reach approaches; one in reach goes through `act` exactly once. The same holds for canvas picks of unlabelled targets. After a touch gesture on a label (handled or refused), swallow the browser's follow-up click so nothing acts twice; mouse clicks and keyboard activation of labels keep working as now. Checks: the guest at the door versus "Walk outside"; a far dry plant (first tap walks, second opens its card, then Water, `panels.ts`).
- **What counts as a tap.** Track the `pointerId` and the furthest the finger strays from the press, not just where it ends: stray more than 12 px at any point (an out-and-back drag), a second finger, `pointercancel`, a window blur or an overlay opening all cancel the tap. A press and release under that is a tap.
- **When a tap does nothing.** Both the press and the release are ignored while painting, while a card or panel or the bag is open, during a page transition, while paused, and while the owner is sweeping (the cleaner's chores do not block). The bag does not pause the salon and the world update skips painting (`main.ts`), so these guards live with the tap, not in the pause.
- **Picking on a small screen.** The canvas hit radius scales with screen height (`scene.ts` `hit`: about 87 px at 768 × 1024, 58 px for care targets, unlabelled ones included), so a floor tap could pick a nearby thing instead of walking. For touch, bound picks to the thing's drawn shape, give labels priority, and treat everything else as floor. Check a crowded four-desk salon in portrait with stacked 44 px labels.

### Words on a touch screen

- Use `(pointer: coarse)` (as the street does) to pick touch wording: the salon controls hint and the "Use WASD" / "Right-click the floor" lines become "Tap the floor to walk"; "E · Walk outside" drops the key. The movement setting stays (a hybrid device may still use it) but Settings and How to play (`panels.ts`) explain tapping on a touch screen. The controls strip is hidden below 850 px (`salon.css`), so a portrait tablet needs the tap hint somewhere it shows.
- In rooms the hint still says "Tap the street to walk" (`town/main.ts`); say "Tap the floor to walk" there.
- Exact stat values (hunger, thirst, Stamina, Strength) are only in hover titles and ARIA labels (`bag.ts`); a tap on a ring shows its value.
- Every new line gets its Vietnamese translation in `src/i18n/vi.ts`.

### Touch comfort

- The game canvas gets `touch-action: none` and no long-press callout or text selection, so iPad Safari does not zoom on a double tap or show its own menu over the game. Panels and cards keep normal scrolling.
- HUD and footer buttons are at least 44 × 44 px on touch screens.
- Anything shown only on mouse hover (cursor changes, hover highlights) needs nothing on touch, but no information may exist only on hover.

### Town

- Already taps, and no route in town needs a key (the Use button covers E). Check it at tablet size and fix only what the check finds, starting with the room hint above.

## Testing

- Unit tests for the tap rule: a press and release under 12 px on open floor walks; an out-and-back drag, a second finger, a cancel or a blur does not; a mouse left click does not walk; a tap while painting, with a panel or the bag open, or while the owner sweeps does nothing; a tap walk survives a sync with WASD and with mouse movement; a far label approaches and a near one acts once.
- **Acceptance on a tablet, both orientations (1024 × 768 and 768 × 1024, Playwright touch emulation):** a whole visit for Lily by touch alone, from greeting through a set to checkout. A paid set cannot be quit (`panels.ts`), so it has to work end to end: all five nails, Finish, and the specialty gestures in practice, with no walking behind the brush and no page scrolling. Also: walk across the salon, a far plant (walk, card, Water), out through the door, the street and a room by taps, the bag and the computer, ring values by tap, hints that say "Tap".
- Desktop regression: WASD, right-click walk with mouse movement on, left click and keyboard on labels.

## Records

Landing page update (and its Platform line), first-playable brief, README, project log, TASKS.

## Notes from Codex's review (OK to plan, December 25)

- Detect a movement preference change by comparing the previous `rightClick` with the new one before `this.state = state` in `scene.ts` `sync`.
- A pen tap must also have `button === 0` as well as `isPrimary`, so a pen's barrel button cannot take the right-click walk as well.

## Left to the builder

- Exactly where `walkToward` lives in `scene.ts` and how the touch check is shared between the salon and the town hints.
- Which buttons need padding to reach 44 px.
