# élan · Outdoor seasons

**Proposed first milestone.** Give the existing three-row, riverside town a distinct seasonal appearance. Keep its small Vietnamese neighbourhood character, softly stylized houses, matte materials and warm window light. Walking through town should feel familiar in every season, with new details around the same landmarks. See the [town layout](stores-town.md#the-town-in-three-rows-built-december-24) and [art direction](art-direction/salon-collections.md).

## Shopfront study

[Compare all six views](art-direction/town-seasons/index.html) locally. Each still uses the existing 3D street and the same camera. Start with Tết 2027 and use the arrow keys or tap a label to compare decorations. All six are concept renders.

| Tết 2027 | Valentine’s Day | Birthday |
| --- | --- | --- |
| ![Red lanterns, yellow mai blossoms and a potted kumquat tree](art-direction/town-seasons/tet-2027.png) | ![Rose heart and red letterbox](art-direction/town-seasons/valentine.png) | ![Tiered cake and balloon bouquets](art-direction/town-seasons/birthday.png) |

| Christmas | Halloween | Rainy season |
| --- | --- | --- |
| ![Red bows and warm lights](art-direction/town-seasons/christmas.png) | ![Paper bats and pumpkins](art-direction/town-seasons/halloween.png) | ![Blue hydrangeas and wet paving](art-direction/town-seasons/rainy.png) |

## Celebrations

Treat special occasions as temporary decorations over the current outdoor season. Keep the player’s music selection independent. The gallery does not set dates or collect a birthday.

| Occasion | At élan | Around town |
| --- | --- | --- |
| Tết • Lunar New Year 2027 | A gold-lettered Tết 2027 plaque above the salon sign, yellow mai blossoms hung with lucky envelopes and a kumquat tree in a red pot. | Strings of red silk lanterns between the shop windows carry the warm evening light down the street. |
| Valentine’s Day | Roses form a heart along the eaves. A small red letterbox holds sealed valentines beside the pink awning. | Carry the heart garlands onto neighbouring balconies and scatter rose petals along the curb. |
| Birthday | A tiered cake with piped icing, candles and tiny wrapped gifts sits on a skirted table. Balloon bouquets frame the entrance. | Repeat the colours in the flags above the shops. Leave a little confetti along the pavement. |

For a playable pass, move the cake table, letterbox, larger trees, gifts, umbrellas and pumpkins into existing non-walkable areas. Keep the rain still or omit it for comfort. Before scheduling celebrations, decide whose birthday is celebrated, how players opt in and which decorations take priority on overlapping dates.

## Seasonal looks

| Season | Daylight | Dusk |
| --- | --- | --- |
| Rainy season | A just-after-rain afternoon. Sage and deeper leaf greens, blue-grey paving with a few still puddles, mauve and pink flowers, soft cloudy daylight. The canal stays jade. | Warm amber lanterns and windows contrast with cool blue-green banks. Puddles carry soft, fixed highlights. |
| Halloween | Friendly and playful. Marigold, muted pumpkin orange, plum and deep green. Small painted pumpkins, cat silhouettes and paper bats on shopfronts. Keep tropical foliage. | Steady golden pumpkin and purple lantern details beneath the existing warm street lights. |
| Christmas | A Vietnamese Christmas streetscape with red ribbons, evergreen garlands, cream stars and warm brass. Keep the greenery, terracotta roofs and clear pavements. | Soft gold and warm white bulbs on garlands, a star and decorated trees. All lights remain steady. |

Use restrained accents with the existing building-specific colours. The three looks should remain identifiable from the high illustrated view as well as beside a shop on foot. Avoid simulated snowfall, decorative ice or autumnal bare trees that would suggest a different climate.

## Where the decorations go

Use [layout.ts](../src/town/layout.ts) for row offsets and landmark positions, and make props at consistent heights relative to the existing models.

| Landmark | Rainy season | Halloween | Christmas |
| --- | --- | --- | --- |
| **élan**, middle row (`x=0`) | Blue-green trim in the existing planter flowers and small damp paving patches beside the entrance. | One tiny carved pumpkin inside each existing planter footprint, with paper bats above the shop windows. | A wreath beside the sign and cream-and-gold garland along the sage awning. |
| **Café**, front row (`x=-14`) | A deeper teal parasol and damp paving around the terrace edges. | Pumpkin motif on the café sign or window boxes and plum parasol trim. | Red ribbon around the parasol pole and little golden stars above the windows. |
| **Park**, around the west fountain (`x=-4.1, z=14.51`) | Lush fern-green beds and a few shallow, flat puddle decals near the existing flower border. | Low pumpkins and ochre flowers within the fountain's existing flower border. | One decorated tree at an existing park tree position, with red bows or gold stars around the fountain border. |

Later, repeat a small neighbourhood motif at the Décor and Fashion storefronts, the City Hall columns and Library windows. Both bridges may have small accents attached to the outside of their existing rails. Leave signs, doors, sidewalks, landings and the view of the canal clear.

## Implementation and comfort

- [The game's calendar](../src/content/salon.ts) currently resolves October UTC to `Halloween`, December UTC to `Christmas` and all other months to `Rainy season`. During a trip, display `game.state.season` and update after a calendar change or save refresh. The standalone no-save demo can use the same `season(Date.now())` helper. Keep the audio lists, selected music source and Music box ownership independent of the outdoor appearance. No new save fields or purchases are needed for the first three seasons.
- Model the seasonal additions as small, reusable geometry and per-season palettes near the existing [street builder](../src/town/street.ts). Give `makeStreet` a season setter and let [map.ts](../src/town/map.ts) invalidate the view when it changes. Separate outdoor palettes from the interior lighting. Reuse the same scene for Walk, 3D and Illustrated modes, while applying the existing dusk fraction independently of season. The [outing clock](../src/town/visit.ts) already fades from dawn to day by 09:00 and from about 15:20 to night by 17:00.
- Build static decorations first. Preserve existing camera framing and follow speed. No extra camera motion, shake, zoom pulses, lightning, flashing bulbs, full-screen rain or moving reflection effects. Use small, world-space details and a softened palette to suggest wet weather. If weather animation is proposed later, make it optional, and fully suppress it when `prefers-reduced-motion` is enabled. Keep the existing reduced-motion treatment for camera transitions and row fades.
- Reuse the street's seeded placements, instanced geometry, materials and district culling. Let decorations on façades fade with the parent row, including their materials, so the owner stays visible. Avoid new shadow-casting lights and expensive reflections. Static lights can use emissive materials and existing dusk updates. When the season changes, update visibility or colours, invalidate the static sun shadow map once if necessary, and reuse the existing dirty-frame rendering. No extra idle render loop or per-frame geometry creation.
- [Navigation](../src/town/paths.ts) already defines the walkable paving, alley (`x=-3.6`), side connectors, canal crossings, furniture and park obstructions. Keep physical decorations inside existing blocked footprints or on the building surfaces. Flat decals must not change floor height. Preserve the arched bridge (`x=4`) and flat bridge (`x=-17.5`) clearance, route stops, labels, and the owner's and cat's visibility.

## First milestone and acceptance

Implement only the three landmark treatments in the table and the outdoor palette/dusk variation, using current procedural assets. No costume changes or new interactive objects in this first pass. Expand to the rest of town after the owner reviews this sample.

- [ ] In a disposable preview, exercise all three season values, day and dusk, in Walk, 3D and Illustrated. Capture the same landmark viewpoints for comparison. Changing a season twice restores the original geometry and palette without duplicates or stale glow.
- [ ] Verify a trip from élan and a standalone town visit. Reload and cross a calendar boundary using a controlled clock fixture. Switch music sources, disable Music and check Music box ownership under the same game season. The outdoor scene stays consistent in every case.
- [ ] Walk or tap from the salon to the back lane, the café and the park using both bridges where appropriate. Check the cat and NPC paths, doors, map pins, proximity labels and row fade. Keep the same route clearance and walking controls.
- [ ] Check desktop and tablet in the normal and reduced-motion modes, plus the existing standalone map on a narrow screen. The season is readable at the café, élan and park without camera changes or moving overlays. At dusk the owner marker and interaction labels are still clear.
- [ ] Compare renderer calls, geometry count and walking/idle frame times with the unmodified town on the same device and route. Investigate persistent frame-time increases or visible stutter. Idle rendering and the static shadow update cadence should stay comparable. Run `npm test` (including the town layout, path, hit, camera, calendar and seasonal tests) and `npm run build`.

Update the public landing page and project log when the first outdoor seasonal treatment ships, with matched shots and remaining verification.
