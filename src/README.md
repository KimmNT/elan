# Web app source

`main.ts` connects the simulation, the indoor 3D view, and the player controls in `game.html`.

| Folder | Responsibility |
| --- | --- |
| `game/` | Appointment rules, queue and station state, payouts, purchases, and unlocks |
| `world/` | Three.js models, camera, walking, interaction targets and guest movement |
| `ui/` | Salon screen, customer cards, design picker, lookbook, and shop controls |
| `content/` | Service definitions, customer requests, polish options, and balance settings |
| `storage/` | Browser save loading, validation, and versioning |

Keep appointment and economy rules independent of UI rendering. The UI sends player actions and displays the resulting state. Share the same service and payout logic between manual appointments and staff automation.
