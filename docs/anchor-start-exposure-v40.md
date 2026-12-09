# V40 — Consent-based anchor start evidence

A started session is not a completed test, a practice trial or verified stimulus delivery. Optional local start markers cover the four V39 visual anchors. Declining retention never blocks a task.

- Retain only session ID, protocol variant/version, UTC time and reported administration, with explicit per-attempt opt-in before publishing any task state. No answers, stimuli, performance or physiology data in the marker. It may survive discard, reload and result deletion. Clear separately with confirmation.
- Validate the candidate task before writing; storage failure publishes no session. Refuse append to malformed or duplicate marker collections; allow confirmed clearing even if malformed.
- Scope all reads/writes to active profile. Private raw export includes markers; portable export excludes them. No backfill.
- Show markers separately from saved completed attempts. Exact kind, ID, version, variant, time and administration match identifies an available saved result. Missing result is not proof of abortion. Never sum the two counts as independent exposures or infer trial counts.
- No learning-curve fit, clinical or causal interpretation. External/preview, non-anchor and non-opted-in exposures remain unknown. Later work includes actual stimulus-level evidence and learning curves.

Independent expectations: no opt-in leaves the collection unchanged; opt-in writes before task state is returned; failed writes leave no session; duplicate markers are rejected; cancel and reload preserve only the marker; profile switching isolates markers; clearing removes markers but not results or programmes. Accessibility and scientific validity require further review.
