# Neuroprofiler work board

**Current coordination authority:** the existing CaSt Cloud project `niwra.neuroprofiler` / `niwra.neuroprofiler.work`. The [repository Work JSON](.capability-studio/work-board.json) is a historical portable snapshot, not an active second board. See [the working loop and reconciled exact evidence](docs/development-coordination.md). Never restore this snapshot over Cloud.

The board retains the original 32 items and has 24 adaptive assessment game planning items (total 56). Existing UI, verification, scientific and product work is preserved. Descriptions link to existing journey IDs and distinguish implementation evidence from remaining verification. Priority is a proposed triage based on current feedback, not an assignment or release decision. Keep manually authored board history, IDs and user edits when updating.

## Current work

See CaSt Cloud for current claims, task status, priority, prerequisites and evidence. The [reconciliation record](docs/development-coordination.md) identifies current integrated source and deployment, without editing historical board records or implying scientific acceptance.

## Maintaining the board

Review work and evidence at every coherent increment. Prefer stable IDs and exact evidence references; record decisions/readiness independently from progress; do not mark a card done simply because a PR exists or tests were queued. Do not duplicate delivery status in the normative functional specification. See [Capability Studio delivery work](https://github.com/niwrA/capability-studio/blob/main/docs/DELIVERY_WORK.md).

## Core game stream (GAME-000)

P0: shared measurement-aware foundation, Memory Garden and Fireflies; then Hidden Rule. P1: Shape Builder, Expedition, Rhythm Lab. P2: language and resource management. Dependencies include separate scientific validation and calibration tasks. All new cards are unassigned candidates, not accepted delivery scope or completed work. See [functional design](docs/adaptive-assessment-games.md). UI-019 is elevated to high priority and linked to this stream.

Memory Garden first candidate: runtime generation, scoring, configurable play and optional next-load suggestion. GAME-010/011/012/020/021 and GAME-031 in progress; evidence lifecycle and scientific validation remain open. No completed or approved game work inferred from implementation.

Memory Garden retention candidate: GAME-013/020/021 in progress. Scoped save/cancel, raw export, history and deletion implemented; context is optional and explicit. Reference equivalence, actual timing validation, Fireflies, calibrated selection and model integration remain open.

Challenge expansion: GAME-023 location load, GAME-024 shape/location, GAME-025 structured reconstruction, GAME-041 short rule-transfer run, and GAME-053 Magnet Workshop. These remain separate contracts and candidate work; see [progression and measurement design](docs/game-progression.md).

Fireflies first playable candidate: GAME-030/031/032 and GAME-014 in progress. GAME-013 retention PR #40 conflicts with newer Memory Garden work and needs separate reconciliation. No scientific validation or task completion inferred from code.
