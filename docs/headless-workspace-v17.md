# V17 — Headless local workspace runtime

## Boundary
The local workspace adapter owns the active profile, raw collection, hydrated read view, repository, clock, and capability execution. It prepares the next hydrated view before persistence and publishes a detached snapshot only after the repository accepts the write. Profile scope revisions distinguish changes of active profile from changes to its data. UI reads committed snapshots, not mutable profile records. Queries and session execution are independently callable without Vue.

The existing browser repository retains its original key and optimistic stale-write check. No atomic cross-tab lock, authentication, synchronization, external API or MCP endpoint is introduced. Existing raw records are preserved; writes to collections that contain excluded entries are refused. Explicit raw export remains the recovery path. V17 adds the momentary instrument, context setup and unsaved context preview to the discoverable capability catalog, so another client can read the original definitions and submit the same operations.

## Verification
Tests cover headless record/query/switch/reload, detached snapshots, failed storage, questionnaire retry, stale repository writes, excluded record preservation, profile preferences, and the new descriptor queries. The architecture fitness check prevents reinstating mutable durable state or repository orchestration in App.vue. Chromium regression adds a simulated quota failure and retry. Existing instruments, storage formats and interpretation rules remain unchanged.

## Refactor closure
Existing implemented functions now follow capability-first execution with a separate presentation and storage/runtime adapter. Further UI composition improvements can be incremental; automatic personalized layouts, genuine wearable parsing, validated interactive instruments and remote adapters are new feature work. Manual screen reader and broader cross-browser tests are still required; none of these architectural checks establishes scientific validity or WCAG conformance.

## Integration review
The functional model and personal learning review receive the original moment log for their existing evidence audit. Display lists still use validated records. Appending a moment preserves every existing record; mutations that would overwrite a filtered collection still fail safely.

A confirmed questionnaire completion stores one local administration record containing the instrument/version, variant and setting wording shown, and links its observations and optional context session to that record. Later context edits do not rewrite it. Older observations remain unchanged and have no inferred administration. Provenance is included only in the explicitly confirmed raw export, not UI snapshots or summary exports. No item wording, scoring, or validity claims have changed.
