# élan feature investigations · December 18, 2026

The game saves in this browser. Piano and place sounds are playable. Seasonal playlists await their first videos. The decisions below describe planned features.

## Sound first

### One playlist for every store

**Updated December 28.** Piano is free after the first input. The Music box unlocks élan Radio in salon and town Settings. The build collects licensed local songs from the [music folder](../music/README.md). The owner can pause, resume and step through the current place’s order. Developers add authorized, embeddable HTTPS video URLs to [the seasonal lists](../src/content/seasonal.ts), one per entry. Every populated list is freely available. The Music box adds five choices in the salon and town. Automatic follows the calendar. Everyday selects élan Radio. Christmas, Halloween and Rainy season stay selected year-round. A missing or unavailable list falls back to the local music without erasing the choice. No player URL field.

For the selected source, every player-owned store and every other business in town uses the same tracks in a different order. This includes élan, future player shops, Nail supply, Fashion, Décor, the restaurant, the café and the gym. A new business uses the shared playlist automatically.

**Controls.** Offer the source choice in Sound settings alongside separate on/off switches for music, place sounds and effects. Stop the previous source before starting another. Muting music leaves the salon sounds available.

**YouTube playback.** A YouTube player must remain visible while playing. Pause playback when the player is hidden, including when leaving the page. Keep the video and audio together, as required by [YouTube’s developer policies](https://developers.google.com/youtube/terms/developer-policies). Players can switch back to local music below the video. If all entries fail, the game resumes local music.

**Playback.** Each location shuffles the list and remembers its position in the tab. Only the place the player visits should be audible, even while staff run other stores. Avoid replaying the song the player just heard on entering a different store when another track is available.

**Playtest.** With several tracks, compare a full cycle at élan, the café and Décor. Each should play every track once in a different sequence. With a single preview track, every location can play it without waiting for a different order.

### Sound preview

The player prefers airy piano with very little rhythm. The standalone preview pairs that sound with a door chime, polish cap, brush stroke and checkout coins.

Give every player gentle feedback from day one. Try a door chime, the click of a polish cap, a soft brush stroke, the lamp switch and a short two-note till sound. Trigger a stroke sound once on contact and a payment sound once per receipt. Lower the mix when a busy team handles several guests. Keep all visual feedback and allow players to mute each layer independently before a purchase.

Test a wind-up music box on the counter. Buying it with coins unlocks the chill playlist, a winding animation and a choice of track. Let the player hear a sample before buying. Compare with a free starter track and a box that unlocks more music. Listen for fatigue across three two-minute shifts. Start audio on a player gesture, offer a play button on a returning save and pause when the tab is hidden. See the [browser autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay).

Use pre-rendered audio files with documented permission for game distribution. Save the generation date, original files and applicable license with the asset record. For example, [Suno’s plan guidance](https://help.suno.com/en/articles/2416769) distinguishes songs made while on a paid plan from free-tier songs. Check the actual terms and any samples before choosing release music.

## One salon across devices

Keep anonymous local play. Offer “Link my salon” with a passwordless email code. A small prototype could use [Supabase email codes](https://supabase.com/docs/guides/auth/auth-email-passwordless) and [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) for each signed-in player’s own row. The current static site would need a remote service. Keep privileged keys off the client.

Reuse the [versioned save](../src/storage/progress.ts) as a single snapshot. Load and validate it before starting the clock. Keep a local recovery copy per account, show sync status and send a revision number with each upload. Save locally on the existing schedule. Upload at meaningful actions such as payment, hiring and reopening, with a short debounce for clock changes. Refresh the remote revision before continuing on another device.

If both copies changed, pause and show day, owner, wallet and last sync for each. Keep a backup of the displaced copy. Mixing two ledgers risks duplicate receipts and loan payments. A reset should explicitly say which salon it erases and invalidate stale devices. Keep controls and audio volume device-specific.

Prove the handoff with two browsers. Finish a set on A, pay on B, then reconnect an offline A and confirm the guest cannot pay again. Repeat with an active technician, an older save, a failed upload, sign-out on a shared machine and an attempt to read another account’s row.

## Outdoor seasons

The [six town looks](town-seasons.md) are playable. Town decorations follow the UTC calendar and allow previews independently of music. Further checks include the two bridge routes and performance on physical tablets.

## A seasonal garden

Try a shallow strip of planted land beyond the salon windows, seen from the existing indoor camera. Keep the playable floor, paths, interaction markers and the expanded wing clear. An exterior establishing view before opening could show more land without changing indoor movement.

| Season | Window view | Sound cue |
| --- | --- | --- |
| Spring | A pair of butterflies near flowering branches and a bird landing on the sill | Two short chirps |
| Summer | Red flamboyant blossoms, moving leaf shadows and a brief sun shower that leaves puddles | Rain tapping the awning |
| Autumn | Amber leaves drifting down and collecting at the curb | A light rustle |
| Winter | Soft snow beyond the glass for a festive fantasy, or cool mist and lanterns for a local setting | A distant bell |

Start with summer and winter in the same scene to check contrast. Keep weather separate from the weekly nail trend and paid décor bonuses. Offer a still view for reduced motion, cap particles, avoid extra shadow lights and compare frame times with four desks and a full team. Check readability at both morning and closing.
