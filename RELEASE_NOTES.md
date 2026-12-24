# Release notes

## Reconciled source evidence (2026-12-24)

The earlier candidate notes below are historical. The reviewed main commit `a7438482d240bf92cdaa8fceb58dab0202d1db2f` incorporated #40 and #47 after the V48 and game increments. The exact equivalent PR checkout tree passed 327 tests, Vite build and Chromium scenarios; main Azure push run [49530001658](https://github.com/niwrA/neuroprofiler/actions/runs/49530001658) independently passed 327 tests, built and reported successful deployment. See [source-pinned reconciliation](docs/development-coordination.md) for precise receipt and limitations. No clinical validation or physical-device acceptance is claimed.

- Completed Magnet Workshop boards distinguish the final attempt’s moves and pushes from the board session’s restarts and undos. No game data is saved.

- Magnet Workshop uses a full-viewport board, readable poles/field rays, animated movement with reduced-motion support, optional in-game help, and three additional progressive puzzles. Existing puzzle rules and no-profile-write behavior are unchanged.

## Unreleased — compact participant experience

- Candidate V48: compact section navigation on narrow screens, smaller plain headings, shared page spacing, simpler settings view, optional illustrative comparisons, shorter success feedback and plain-language presentation edits across core views.
- Added a portable Capability Studio v3 work board with contextual journey references, plus goals and taskboard conventions.
- V46 candidate PR #35 passed Verify application and Azure Static Web Apps CI/CD checks for `225ee22ef032505b27f0c5b0de6ef7d7ea4d512a`. V47 candidate PR #36 verify job passed but browser check failed for `ad05e6c17904f2fc8f4a2e75631a75b42a8ca45b` ([run](https://github.com/niwrA/neuroprofiler/actions/runs/49111845677)); V48 adjusts the failing selector. V48 results and integration/deployment not yet verified.
- Main remains at merged V45 `276db17e381956f1e950632a3f49d988f6b747f7` at this review. A successful preview pipeline is not proof of production deployment.
- No change to instrument content, task scoring, saved record schema or authorization. Scientific validity and manual accessibility checks remain outstanding.

## Earlier work

See Git history and [UI review history](docs/ui-quality-backlog.md) for incremental implementation and review evidence. V44/V45 provide purpose-led navigation, optional welcome/setup and four everyday activities. V39–V43 implement repeated measurement programmes, known exposure markers, time context, descriptive outcome series and guided snapshots. Statistical parameter recovery remains future work.

## Proposed adaptive assessment game design

Added draft functional contracts, independent expected cases, five draft participant journeys and 19 delivery-work candidates under GAME-000. No new playable games, data collection, ability estimates, application runtime changes or deployment in this planning increment. Existing V48 review status is separate.

## Memory Garden first runtime slice (candidate)

Added a local playable visual spatial recall challenge, independent generation/scoring and optional next load suggestion. Added Fireflies descriptive scorer and first two family descriptors; no playable Fireflies yet. All game queries are read-only; no profile evidence is retained. Added model terms/cases and tests; CI, scientific validation and manual accessibility checks pending. Work board history and existing items retained.

## Memory Garden round sharing

- Completed rounds offer Copy round summary with aggregate counts and game settings, plus a manual-copy fallback. No profile details, raw answers, saving or sharing by default. Scoring and game timing are unchanged.

## Higher Memory Garden loads

- Try up to 10 shapes on 4 × 4 or 12 on 5 × 5. The 3 × 3 limit is still eight. Selecting a smaller grid explains any reduction. There is no change to scoring, retention, or feedback timing.

## Pattern Rule Lab

- Discover → Recognize patterns has a separate untimed round: find a rule, apply it to new cards, and recognize the same relation on routes. Stage results are shown at the end and are not saved. Historical pattern results and protocol are unchanged.

## Fireflies first playable candidate

Generated circle/diamond catch-and-withhold challenge; independent target frequency, response window and shape size. Separate response classes and transient feedback; no retention or capacity estimates. Built on current main including other game additions. No scientific or clinical validation is implied.

## Memory Garden measurement retention (candidate)

First game foundation verification passed. Optional exploratory session lifecycle with explicit post-round save, local history, deletion, raw export, exact conditions and approximate timing. No automatic recording or portable model update. Added scenario tests and functional planning contracts; full CI and scientific/accessibility validation pending.
