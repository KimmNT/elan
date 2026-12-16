# élan

élan is a cozy nail salon management game. Start with one manicure desk, create sets for customers, and grow the salon through new services, equipment, and staff. Save your favorite sets in a lookbook so you and your technicians can use them again.

## Play on desktop

Use Node.js 24 and run `npm ci`, then `npm run dev`. Open the printed URL and choose **Play élan**, or go directly to `/game.html`. Use a desktop browser with WebGL 2. Progress saves locally for that browser and address.

Use WASD to walk. Click Linh, follow her to the manicure desk, and confirm her order. Drag down each nail until all five show check marks. Finish, walk to the register and collect payment. Esc on the salon floor pauses the game and opens upgrades and the lookbook.

Use `npm test` for simulation checks and `npm run build` to type-check and build both pages. Serve the contents of `dist/` on a static web host, or run `npm run preview` locally. The game uses browser modules and needs HTTP.

| Path | Purpose |
| --- | --- |
| [docs/first-playable.md](docs/first-playable.md) | Gameplay, build sequence, and acceptance checklist for Astra 6.3 |
| [docs/gameplay.md](docs/gameplay.md) | Consultations, techniques, guest feedback, trends and management |
| [docs/progression.md](docs/progression.md) | Level unlocks, prices, staffing and room bonuses |
| [src/](src/) | Browser app source |
| [public/assets/](public/assets/) | Game assets served directly by the web app |

Start with the [first playable brief](docs/first-playable.md). Use **élan** in player-facing text and `elan` in technical identifiers such as the package name and URLs.
