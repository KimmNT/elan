# Web app source

Place the browser entry module and app shell here. Introduce folders as the implementation needs them.

| Folder | Responsibility |
| --- | --- |
| `game/` | Appointment rules, queue and station state, payouts, purchases, and unlocks |
| `ui/` | Salon screen, customer cards, design picker, lookbook, and shop controls |
| `content/` | Service definitions, customer requests, polish options, and balance settings |
| `storage/` | Browser save loading, validation, and versioning |

Keep appointment and economy rules independent of UI rendering. The UI sends player actions and displays the resulting state. Share the same service and payout logic between manual appointments and staff automation.
