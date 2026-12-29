# élan

Read [the first playable brief](docs/first-playable.md) for the current milestone. Use **élan** in player-facing text and `elan` for technical identifiers.

## Cross-machine handoff

Read the [project log](docs/project-log.md) when starting a session. Record each new issue, important decision, fix, workaround and remaining verification step there in the same change. Include reproduction steps and the regression check when relevant. Link GitHub issues when available. Keep this information in tracked files with relative links so another machine can resume from a pull. The [README](README.md#codex-sessions) lists session roles and model settings.

## Branches and releases

Commit and push all development to `dev`. Never commit or push to `main`, and never merge a release yourself. Codex merges `dev` into `main` only after the owner explicitly approves that release (workflow set December 24, 2026).

### Radio music

[music/](music/README.md) is the owner's designated public distribution folder. Include every owner-cleared new or changed MP3, M4A, OGG or WAV file placed directly in that folder in each development commit and push to `dev`. Stage the individual cleared tracks by path. Before committing and pushing, check that none remains untracked or unstaged. After committing and pushing, repeat the check and verify that the tracks are included in the pushed history. Preserve recordings as supplied. Use normal Git tracking and keep this rule in the project.

## Game updates

Update the public landing page in [index.html](index.html) with every game update, in the same change. Add a dated, player-facing entry at the top of the Updates section, keeping earlier entries below it. Keep the development status, features, interactive lookbook, artwork and links accurate for the current build. Distinguish work in progress from features players can use. Check the page at phone and desktop widths before handing off the update.

Keep customer names in English across gameplay, the landing page, screenshots and examples. Preserve existing orders, bills and history when changing saved customer names. Keep the playable camera inside the salon.

## Session responsibilities and UI

The Planning session only plans, delegates and reviews work. Delegate implementation, integration edits, documentation, tests and fixes to existing specialist sessions with clear file ownership and acceptance checks. Review their work, send corrections back and keep the owner informed. Specialists implement their assigned work directly and flag difficulty to Planning immediately.

As soon as a task looks difficult or threatens the agreed scope, quality or schedule, Planning explains the problem and its impact to the owner. Offer simpler options, explain the tradeoffs and recommend a path. Keep the owner updated as the situation changes. Get agreement before changing direction or reducing scope.

For UI changes, use the shared [controls](src/ui/controls/index.ts) and [tokens](src/ui/controls/tokens.css). See [components.html](components.html). Extend shared components to fill gaps instead of creating screen-specific duplicates.

Use the Nail Salon as the baseline for new stores' look and gameplay, including shared systems and UI. Compare each new store with the Nail Salon side by side for both visuals and gameplay. Follow the [new-store review](docs/stores-town.md#new-store-review).

## Agent skills

Project skills live in [`.agents/skills/`](.agents/skills/). The selected workflows and their helpers come from [Matt Pocock's skills at 4cf254e](https://github.com/mattpocock/skills/tree/4cf254eb8ad1036500595515332f8b3030c25cce/skills). Their [MIT license](.agents/skills/LICENSE) covers those files.

### Issue tracker

Track specs and implementation tickets in [KimmNT/elan on GitHub](https://github.com/KimmNT/elan/issues). See [the issue tracker guide](docs/agents/issue-tracker.md).

### Domain docs

Use one shared `GLOSSARY.md` and keep architecture decisions in `docs/adr/`. See [the domain guide](docs/agents/domain.md).
