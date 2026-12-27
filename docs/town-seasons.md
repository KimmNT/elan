# élan · Outdoor seasons

Visit [town](../town.html) on a trip or in the standalone demo. Open **Settings → Town decorations** to preview any of the six looks. Choose **Calendar** to follow the date again. Leaving the page or reloading clears a preview. Entering a shop in the same town page keeps it.

## Calendar and art direction

[The outdoor calendar](../src/town/events/calendar.ts) reads UTC on entry, at midnight and on returning to a hidden tab. Birthday and Tết are one-time events in 2027. The owner chose the Birthday date and the Tết start. The end of Tết allows Valentine’s Day to follow it directly. No player birthday is collected.

| When | Look | At élan and around town |
| --- | --- | --- |
| January 21, 2027 | Birthday | A cake with candles, wrapped gifts, balloons, bunting and confetti. |
| February 1–13, 2027 | Tết 2027 | A red and gold plaque, mai blossoms, lucky envelopes, kumquats and strings of lanterns. |
| February 14 each year | Valentine’s Day | A rose heart, sealed valentines, a letterbox, heart garlands and petals. |
| October | Halloween | Painted pumpkins, paper bats, plum flags and orange foliage. |
| December | Christmas | A decorated tree, gifts, red bows, evergreen garlands and a door wreath. |
| Remaining days | Rainy season | Umbrellas, hydrangeas, blue paving and still puddles with rings of reflected light. |

[Compare the original shopfront studies](art-direction/town-seasons/index.html) locally. The playable version fits the props around the walkable pavement and uses the existing town camera. The preview changes neither the [salon season](../src/content/salon.ts) nor orders, the Music box, selected music or the save format.

## Implementation and comfort

- [The street](../src/town/street.ts) reuses the existing three rows, paths, landmarks and interiors. [Seasonal dressing](../src/town/events/street.ts) uses the positions in [layout.ts](../src/town/layout.ts). Each row gets separate trim that inherits its current fade. Park decorations sit along the existing fountain borders. Old groups and GPU buffers are released when the look changes.
- [The renderer](../src/town/map.ts) shares these decorations between Walk, 3D map and Illustrated. Switching looks refreshes the lighting at the current time of day. The camera, reduced-motion behaviour and frame loop stay the same. Bulbs, puddles and raindrops stay still.
- Keep the [walking routes](../src/town/paths.ts), alley beside élan, both bridge landings, door labels and owner marker clear. Solid bases stay against the buildings or inside fountain beds. Flat petals and puddles do not change floor height.

## Regression checks

1. Run [the date and scene tests](../tests/town-events.test.mjs). Check UTC boundaries in 2027 and the same dates the following year. Preview each look twice. Check the original colours return and faded rows do not leave floating decorations.
2. In town Settings on a trip and in the demo, select a look, resume and switch between Walk, 3D map and Illustrated. Switch to dusk and back. Choose Calendar and reload. Check the English and Vietnamese choices and the door back to élan.
3. On a disposable save, check that changing outdoor decorations leaves music and orders alone. Change the music preference and check the street stays the same. Cross midnight both with and without a manual preview.
4. Walk the back lane and both bridges. Inspect the café, park, salon, pins, pets, neighbours and the two shop-next-door states. Repeat on tablet and desktop with normal and reduced motion. Check that the narrow standalone view can still pan.
5. For device performance work, compare renderer calls, geometry and walking frame times on the same hardware and route. Check for stutter on a slower tablet. See the [project log](project-log.md) for completed checks and open items.
