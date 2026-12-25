# Tap to walk Implementation Plan

> Executed inline (owner: "approved, keep desktop as is, build it"). Steps use checkboxes.

**Goal:** Play the salon by finger on a tablet: tap the floor to walk, tap a far label to walk to it, tap it again to use it.

**Architecture:** A pure tap tracker (`src/world/tap.ts`) decides what counts as a finger tap and whether a walk survives a sync; the salon scene uses it on the canvas and the page uses it on the label buttons. Mouse, keyboard and the right-click walk are unchanged.

**Spec:** [tap-to-walk design](../specs/2026-12-25-tap-to-walk-design.md)

## Global constraints

- Finger or pen only: `pointerType` touch/pen, `isPrimary`, `button === 0`. Desktop left click, WASD and opt-in right click unchanged.
- A tap: press and release of one pointer that never strays more than 12 px.
- No tap acts or walks while painting, with a panel, card or the bag open, during a transition, while paused, or while the owner sweeps.
- `(pointer: coarse)` only changes wording. Every new line has Vietnamese.

## Tasks

### Task 1: tap rule (`src/world/tap.ts`, `tests/tap.test.mjs`)

- `fingerTap(e)`: touch/pen, primary, button 0.
- `createTap(slop = 12)`: `down(e)` starts on a finger press (a second pointer cancels), `move(e)` records the furthest stray, `up(e)` returns true only for the same pointer within the slop, `cancel()`.
- `keepPath(origin, before, after)`: a walk survives a sync unless it came from the mouse and the movement preference changed.
- Tests first: tap, out-and-back drag, second finger, cancel, mouse press, pen barrel (button 2), keepPath cases.

### Task 2: the salon scene (`src/world/scene.ts`, `src/world/index.ts`)

- Factor the right-click walk into `walkTo(point, origin)` plus `standFor(id)`; `approach(id)` walks to a thing's stand spot.
- Record each walk's origin; `sync` compares the old and new `rightClick` before replacing the state and uses `keepPath`.
- Canvas: finger taps walk to the floor point (actions go through labels); a `canTap` guard from the page blocks both press and release; blur and a guard turning false cancel a tap in progress.

### Task 3: labels and words (`src/main.ts`, `src/ui/panels.ts`, `src/town/main.ts`, `src/i18n/vi.ts`)

- Label buttons: a finger tap acts when near (through `act`, once) or approaches when far; the browser's follow-up click is swallowed. Mouse and keyboard activation unchanged.
- Touch wording: "Tap the floor" in notices and hints, "Walk outside" without the key, Settings and How to play explain tapping, a tap hint visible under 850 px, the room hint "Tap the floor to walk".

### Task 4: rings and touch comfort (`src/ui/bag.ts`, CSS)

- A tap on a stat ring shows its value for a moment.
- Canvas `touch-action: none`, no callout or selection; labels and HUD buttons at least 44 px on coarse pointers.

### Task 5: checks, records, review

- tsc, `npm test`, build. Playwright touch emulation at 1024 × 768 and 768 × 1024: Lily's whole visit by touch, a far plant, the door, a guest arriving mid-walk (both settings), crowded four-desk portrait, street and a room, bag, computer, rings. Desktop regression.
- Landing page entry and Platform line, first-playable, README, project log, TASKS; Codex review; commit and push to `dev`.
