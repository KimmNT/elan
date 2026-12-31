# élan

élan is a cozy nail salon management game. Start with one manicure desk, create sets for customers, and grow the salon through new services, equipment, and staff. Save your favorite sets in a lookbook so you and your technicians can use them again.

## Play on desktop or tablet

Use Node.js 24 and run `npm ci`, then `npm run dev`. Open the printed URL and choose **Play élan**, or go directly to `/game.html`. Use a desktop or tablet browser with WebGL 2. On a tablet, tap the floor to walk, tap a label to walk over, and tap it again to use it. Progress saves locally for that browser and address.

Enter your name and choose your owner before the clock starts. Gender stays fixed for that salon. **Esc → Wardrobe** lets you rename your owner, change features and clothing, and remove the sage apron. Try on new pieces at **Computer → Fashion**. Buying adds the piece to your Wardrobe. Select **Wear now** to put it on immediately.

Open **Settings** (the gear in the top-right corner) → **Language → Tiếng Việt** to play in Vietnamese; new player-facing text needs an entry in `src/i18n/vi.ts`. Use WASD to walk, or choose **Settings → Right-click to move**. Right-click the floor to walk there. Left-click Lily, follow her to the manicure desk, and confirm her order. Choose a swatch or **Mix a color** for the whole set. Drag down each nail until all five show check marks. Matching a direct request protects your art fee and possible tip. Finish, walk to the register and collect payment. Esc pauses the game and opens the salon menu.

Walk to the monitor on the right counter and click **Computer**. Spend coins on reusable supplies in **Polish colors**, **Nail art** and **Equipment**. Check **Storage** for what you own or open **Recipes** to practice for free. Try Magnetic jade (14 coins) and a Magnet (12 coins), then **Offer a specialty** before confirming a direct request. See the [28 recipes and Snow Paws lesson](docs/nail-recipes.md).

Press **Esc** for **Salon Update**, **Storage**, **Décor**, **Recipes**, **Lookbook**, **Bills** and **Wardrobe**. Practice stays inside Recipes. At level 4, open **Salon Update → Team** to hire junior or senior technicians, a greeter, a cashier and a cleaner. Technicians take stocked direct requests automatically. For advice, pick a design and choose **Assign technician**. Turn on **Manager mode** with a technician, a greeter and a cashier to let them run visits, including recommendations and substitutions. The owner still opens the next day.

In **Salon Update → Expansion**, add a second desk and open a wing with a third at level 5. Level 6 unlocks the fourth desk. Each desk makes room for another technician. Hiring adds a person and promotion improves one idle junior. More guests arrive from the next morning.

Older saves open the creator once and keep salon progress. Confirming **Start over** permanently clears the owner, purchased clothes and all salon progress in that browser save.

Open **Décor** and choose a type under Walls, Floor, Lamp, Display, Tree or Pet. The RGB wall package unlocks unlimited color changes with the picker or a six-digit HEX code. Floors use fixed styles. The display always sits on the checkout counter. Keep your ginger cat, name pets and adopt companions for coins. A tree style changes all leafy pots. Walk over to water each one.

**Bills** lists utilities, rent, payroll and interest. Opening tomorrow pays them once. If cash runs short at closing, choose **Bills & loan** to borrow 500 coins. Daily interest starts next shift at 2% of unpaid principal. Repay any whole amount you can spare after reserving bills. See the [prices and worked example](docs/progression.md#daily-bills-and-loans).

The salon opens at 09:00 and stops accepting guests at 17:00. Choose **Settings → Workday length** in the salon or town for a 4-minute (default), 6-minute or 8-minute shift. The clock keeps its current time when you switch. Your browser remembers the choice and automatically maps the previous 8, 12 and 16-minute options to 4, 6 and 8 minutes. Click **Cleanliness** to check the room. Sweep muddy footprints and water each plant when it wilts. A hired cleaner prevents one in five plant wilts and one in five footprints over time without removing existing mess. The closing report appears after the last guest walks out. Choose **Stay in salon** to tidy up or decorate before going home to bed.

Open **Settings** from the gear in the salon or town to switch music, place sounds and effects on or off separately. Every place has its own ambience. Piano starts on the first click, tap or keypress. Buy the **Music box** for 120 coins at Décor in town to unlock **élan Radio** under **Settings → Sound**. Choose from 21 songs in the current radio playlist. Pause, resume or use Previous and Next. The [music folder](music/README.md) is the owner's designated public distribution folder. Owner-cleared tracks are tracked with each development commit and included in the next published build. The station shows each filename as a title and shares one queue across the salon, street and all buildings. The song continues as you walk through town. Traveling between the salon and town loads another page and resumes the same track at its saved position after any loading delay or required browser gesture.

Add authorized YouTube video URLs in [the seasonal lists](src/content/seasonal.ts). Players can select a populated list free in Settings. Music box owners can save any **Music season**, follow the calendar with **Automatic**, or select **Everyday** for élan Radio. The [control preview](components.html) shows these options without spending coins. See [outdoor seasons](docs/town-seasons.md) for the six playable looks and their dates. Sound files and their provenance are in `public/assets/audio/`. See the [future investigations](docs/future-features.md) for more music sources, cross-device saves and seasonal scenery.

The **Staff uniform** (150 coins, bought once at the Décor store) dresses every employee in the uniform and apron colours you choose under Team → Uniform on the salon computer.

### Open a Perfume Shop or spa

Turn on Manager mode at every store you own and walk outside from élan. Choose your next business at the Library and pass three lessons with at least 70% each. Each completed attempt costs 15 Stamina. Select the same business at City Hall for a 100-coin permit. Visit any vacant **For rent** pin, select **View shop** and confirm the lease. It costs 250 coins upfront and 30 daily. The standalone town demo only previews storefronts.

The Perfume Shop uses a tabletop with six ingredient bottles and a central bottle. Gift wrapping offers four papers and four decorations.

#### Working on the shop floor

Move with WASD or the arrow keys. In **Settings → Movement**, select **Right-click to move** to right-click the floor or a station to walk there. Left-click a nearby label or its station, or press **E** to act. You can also press **Tab** to focus a label and **Enter** to select it. With touch or pen, tap the floor to walk. Tap a distant label to approach, then tap it again when in reach.

The shop HUD shows the day, time, opening status, needs, shop progress and shared coins. Press **B** to open the shared bag, or use the gear for **Settings**. Press **Esc** or choose the menu button for **Resume**, **Computer** and **Walk outside**.

Greet guests, take their orders, use the service station and collect payment at the register. Up to two guests can wait in line. The Perfume Shop can expand to four mixing desks, with one shared wrapping table.

At a perfume mixing desk, pick up drops from ingredient bottles and pour each into the main bottle in the requested order. You can discard held drops or confirm a restart, but used ingredients are not returned. Saved pours survive reload. Carry the blend to the shared **Gift wrapping** table, choose the requested paper and decoration, and finish the gift. In the spa, match the requested area and pressure and follow the treatment strokes.

The Perfume Shop computer tracks each ingredient in Storage. Buy 50-drop bottles or a five-bottle case for the price of four. Expansion adds mixing desks. At shop level 4, hire perfumers, a greeter and a cashier for Manager mode, or add a cleaner. Manager restock can reorder low ingredients with a delivery surcharge. The 75-coin perfume cabinet raises the daily automatic delivery limit from six to eight. The spa cabinet instead increases oil packs from six to eight treatments. Both shops offer Original, Lagoon and Honey finishes. All stores share one clock and wallet. Open **Bills & report** in town for separate totals. Hair Salon is planned.

Use `npm test` for simulation checks and `npm run build` to type-check and build the pages. Serve the contents of `dist/` on a static web host, or run `npm run preview` locally. The game uses browser modules and needs HTTP.

## Continue on another machine

Install Git and Node.js 24. On a new machine, clone [KimmNT/elan](https://github.com/KimmNT/elan) and open the repository root in Codex. For an existing checkout, push any work from your previous machine, then run `git status -sb` and `git pull --ff-only` on a clean `dev`. Development happens on `dev`; `main` changes only when Codex merges an owner-approved release (see [AGENTS.md](AGENTS.md#branches-and-releases)). Run `npm ci` on first setup and whenever the lockfile changes. Use `npm run dev` to play.

Read [AGENTS.md](AGENTS.md) and the [project log](docs/project-log.md) before resuming work. The repository includes the code, assets, instructions, project skills and development notes. Create the sessions below in the same checkout on each machine. Git does not transfer live chats, model selections, installed packages or browser saves. Keep the same local URL to reuse a save in the same browser profile.

### Shared controls

Run `npm run dev` and open `/components.html` to try Settings, Restock, Shop filters and Wardrobe in English or Vietnamese. The examples keep changes in memory and leave the game save, sound preferences and playing tab alone. Use **Show disabled** to check unavailable controls and **Reset preview** to try the confirmation dialog.

Import the builders from [controls](src/ui/controls/index.ts) and load [controls.css](src/ui/controls/controls.css) in the page head. Provide translated labels and a change handler. Panels can listen for the bubbling `elan:control` event for future sound feedback. The owner approved this design on December 25.

### Codex sessions

Start with **élan-planning**. Reserve Astra for Planning to keep usage down. When creating or resuming sessions, apply the settings below to each session individually. Check the model and effort in each status line and leave global defaults unchanged.

| Role | Session | Model | Effort | Responsibility |
| --- | --- | --- | --- | --- |
| Planning | élan-planning | `gpt-6.3-astra` | High | Game design, architecture, assignments and review |
| Engine | élan-complex-implementation | `gpt-6.2-sol` | High | Simulation, progression, storage, migrations, domain tests and complex rendering or animation |
| Gameplay | élan-implementation | `gpt-6.2-sol` | Medium | Gameplay mechanics, model integration, movement, interaction targets and routine implementation |
| UI/Layout | élan-UI/layout | `gpt-6.1-terra` | Medium | Reusable controls, responsive layouts, keyboard and touch accessibility, English and Vietnamese UI, and approved screen migrations |
| Art | élan-art-direction | `gpt-6.1-terra` | Medium | 3D characters, clothing, accessories, furniture, props, materials, lighting and the [art direction guide](docs/art-direction.md) |
| Playtest | élan-visual-verification | `gpt-6.1-terra` | Low | Independent browser playtests, screenshots, visual checks and reproduction steps |

Planning only plans, delegates and reviews work. It coordinates shared types and delegates implementation, integration edits, documentation, tests and fixes to existing specialists with clear file ownership and acceptance checks. It reviews their work, sends corrections back and keeps the owner informed. Specialists implement their assignments directly and flag difficulty to Planning immediately.

As soon as a task looks difficult or threatens the agreed scope, quality or schedule, Planning explains the problem and its impact to the owner. Offer simpler options, explain the tradeoffs and recommend a path. Keep the owner updated as the situation changes. Get agreement before changing direction or reducing scope.

For UI changes, use the shared [controls](src/ui/controls/index.ts) and [tokens](src/ui/controls/tokens.css), previewed in [components.html](components.html). Extend shared components for gaps instead of duplicating them per screen. Use the Nail Salon as the baseline for new stores' look and gameplay, shared systems and UI. Review each new store side by side with the Nail Salon for visuals and gameplay using the [new-store review](docs/stores-town.md#new-store-review). For visual changes, Art designs the asset and Gameplay integrates it. Send Playtest the Vite URL and reference images for an independent check. Record findings and fixes in the [project log](docs/project-log.md).

To set up the art session on another machine, use its row above and send this opening message.

> You are élan-art-direction. Read AGENTS.md and docs/art-direction.md, then review the linked references. Coordinate file ownership with élan-planning before editing. Maintain the guide as visual decisions are approved.

### Claude sessions

Claude Code sessions build; **élan-planning** in Codex keeps planning and reviews every change before it is committed.

| Session | herdr name | Model | Effort | Responsibility |
| --- | --- | --- | --- | --- |
| élan-build | `elan-build` | Opus 5.5 | High | Complex work: simulation, saves and migrations, multiple stores, touch input, test-first |
| élan-routine | `elan-routine` | Sonnet 5.5 | Medium | Wording, translations, landing page entries, single-file fixes and records |
| élan-playtest | `elan-playtest` | Sonnet 5.5 | Medium | Independent browser checks at desktop and tablet sizes, reproductions, screenshots and frame-rate probes |

Start each session with its herdr name, for example `hc run --name elan-build claude`, so other sessions can message it with `hc send elan-build`. Give each building session its own git worktree and branch, and merge into `dev` after Codex has reviewed it, so no two sessions edit the same file at once. Record findings and fixes in the project log.

## Project files

| Path | Purpose |
| --- | --- |
| [docs/first-playable.md](docs/first-playable.md) | Gameplay, build sequence, and acceptance checklist for Astra 6.3 |
| [docs/gameplay.md](docs/gameplay.md) | Consultations, techniques, guest feedback, trends and management |
| [docs/progression.md](docs/progression.md) | Level unlocks, prices, staffing and room bonuses |
| [src/](src/) | Browser app source |
| [public/assets/](public/assets/) | Game assets served directly by the web app |

Start with the [first playable brief](docs/first-playable.md). Use **élan** in player-facing text and `elan` in technical identifiers such as the package name and URLs.
