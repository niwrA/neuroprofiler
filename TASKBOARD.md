# Neuroprofiler work board

The structured [Capability Studio delivery-work board](.capability-studio/work-board.json) is the repository's portable work snapshot. It uses Studio's delivery-work v3 format (contextual journey references, not accepted-scope links) and the stable workspace lineage `niwra.neuroprofiler`. Open the matching project in Capability Studio, then **Work → Backlog** and preview the board restore. Restore replaces a working board, not merges it: first export any existing local board and reconcile changes. No cloud synchronization, adoption, work approval, user assignment or readiness is implied. Private repo access may require local export/import.

The board retains the original 32 items and has 24 adaptive assessment game planning items (total 56). Existing UI, verification, scientific and product work is preserved. Descriptions link to existing journey IDs and distinguish implementation evidence from remaining verification. Priority is a proposed triage based on current feedback, not an assignment or release decision. Keep manually authored board history, IDs and user edits when updating.

## Current work

- V48 compact mobile navigation, direct UI language, everyday settings, save-message lifecycle and regression coverage. Candidate changes, not merged or deployed yet.
- V46 PR #35: GitHub verification and Azure check passed; branch remains open. V47 PR #36: verify job passed; browser job failed in the new check-in selector. V48 corrects the candidate selector and requires full re-verification before consolidation.
- Read [UI review history](docs/ui-quality-backlog.md) and [UI language and density rules](docs/ui-language-and-density.md) for detailed context. UI-010 reflects V42's implementation and CI, not a claim of overall acceptance. All other board completion/verification obligations remain explicit.

## Maintaining the board

Review work and evidence at every coherent increment. Prefer stable IDs and exact evidence references; record decisions/readiness independently from progress; do not mark a card done simply because a PR exists or tests were queued. Do not duplicate delivery status in the normative functional specification. See [Capability Studio delivery work](https://github.com/niwrA/capability-studio/blob/main/docs/DELIVERY_WORK.md).

## Core game stream (GAME-000)

P0: shared measurement-aware foundation, Memory Garden and Fireflies; then Hidden Rule. P1: Shape Builder, Expedition, Rhythm Lab. P2: language and resource management. Dependencies include separate scientific validation and calibration tasks. All new cards are unassigned candidates, not accepted delivery scope or completed work. See [functional design](docs/adaptive-assessment-games.md). UI-019 is elevated to high priority and linked to this stream.

Memory Garden first candidate: runtime generation, scoring, configurable play and optional next-load suggestion. GAME-010/011/012/020/021 and GAME-031 in progress; evidence lifecycle and scientific validation remain open. No completed or approved game work inferred from implementation.

Memory Garden retention candidate: GAME-013/020/021 in progress. Scoped save/cancel, raw export, history and deletion implemented; context is optional and explicit. Reference equivalence, actual timing validation, Fireflies, calibrated selection and model integration remain open.

Challenge expansion: GAME-023 location load, GAME-024 shape/location, GAME-025 structured reconstruction, GAME-041 short rule-transfer run, and GAME-053 Magnet Workshop. These remain separate contracts and candidate work; see [progression and measurement design](docs/game-progression.md).

Fireflies first playable candidate: GAME-030/031/032 and GAME-014 in progress. GAME-013 retention PR #40 conflicts with newer Memory Garden work and needs separate reconciliation. No scientific validation or task completion inferred from code.
