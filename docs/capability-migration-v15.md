# V15 — Capability migration completion pass

This pass migrates the remaining existing functional areas to scoped application operations. It does not add a new measurement task, modify original questionnaire wording or assert psychometric validity.

## What moved
- All profile collection operations use explicit commands and a storage-first adapter; context setup/weights and presentation settings are committed by validated commands. Removed eight deep autosave watchers and the old synchronization path. Unfinished drafts are not persisted.
- The existing local storage key and record formats are preserved. Legacy observations are migrated once when absent; malformed collections are not automatically deleted or replaced. Excluded/duplicate records are retained in storage and included in explicitly confirmed raw export; mutations of a filtered collection are refused rather than silently discarding data. Optimistic byte comparison detects stale writes from another tab, but is not a transactional multi-tab lock.
- Legacy profile calculations (including unvalidated heuristic scores and interpretations) live in a pure module; detailed observation, model, research, evidence and export queries are registered with the same capability registry. Comparison projection returns selected legacy map codes only, not raw records. Query results are detached from source objects.
- General/context questionnaire administration has a volatile, independently callable session lifecycle (start/current/answer/previous/cancel/finish). Items are frozen for the session, stale item IDs and changed scope are rejected, and successful finish performs one durable write. A failed save keeps the session ready. Original complete-answer command remains available for batch administration, but cannot bypass an active session.
- Dashboard and full observation screen share MomentCapture. MomentObservation, FacetObservation and FocusedObservation are independently composable components; model/learning/plan screens call query capabilities rather than receiving raw moment arrays. QuestionInteraction supports keyboard focus after an item change and exposes the previous selection.
- Wearable selection preview is honestly metadata-only. The previous mock detection and fictional metric cards were removed. Real FIT/CSV/JSON/ZIP parsing was never implemented and remains future feature work, not a migrated parser.

## Remaining verification and presentation debt
The local adapter still hydrates reactive view state in App.vue; the original profile/context/comparison layouts and information pages remain in the shell. They now use shared projections and commands. Further layout extraction and accessibility accommodation variants can be done without moving scientific logic back into Vue. No external API/MCP server, cross-device synchronization, authenticated multi-user boundary, or validated interactive instrument is introduced.

Do not regard architecture fitness tests as proof of browser behavior, accessibility or scientific validity. Run the entire test suite and build; verify profile create/switch/delete/reset, legacy storage, assessment cancel/retry/finish, all observation forms, exports, dashboard configurations and keyboard/mobile interactions in an actual browser. Existing staged PRs must be merged/rebased in order before production deployment.

## Development gate
Every new capability must have an independently callable handler and versioned input/output semantics. UI must not implement scoring, analysis or storage. Different presentation and administration variants require explicit provenance and comparability review. Keep documentation and architecture fitness checks updated.
