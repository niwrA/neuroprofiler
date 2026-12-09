# V43 — Guided measurement snapshots

## Contract

The user chooses a programme occurrence and a specific required anchor. A scoped, read-only guidance query determines current launch eligibility and the state of each required anchor. No automatic task start, saving, linkage, or replacement of a deleted or unresolved linked result.

- A new guided attempt can start only for an active programme with a valid, unskipped occurrence, after its window opens and before the next unique window opens (or the final occurrence cutoff). Use the same time and lifecycle constraints as attachment, including programme creation and clock rollback. An already-linked anchor, even with missing source evidence, cannot be replaced implicitly. A currently eligible late attempt is labelled as potentially late, not on time. No promise of eligibility at completion.
- A guided launch opens the exact required protocol variant, rather than a generic task chooser. Administration and optional context remain user choices. The existing independent task start/save/cancel operations remain authoritative; recheck guidance immediately before starting. Task completion remains explicitly confirmed.
- The UI remembers the programme/occurrence and exact newly saved result in transient, active-profile-scoped navigation state. Return to the selected occurrence after save, preselect the saved result only if it is still an eligible candidate, and require separate explicit attachment. If eligibility has changed, retain the saved task and explain why it was not selected. No automatic retry with another result.
- Cancel or back returns to the selected occurrence without selecting a result. Leaving the guided flow, reload or profile change discards the navigation state. No durable new session metadata, raw export field or portable export change. Guided context does not replace the independently available ordinary task routes.
- Filter the occurrence selector by actionable, future, history, or all; default all and never hide the currently selected occurrence. Group options by planned date, label statuses, maintain keyboard/native-select access to all. Filters are presentation only, not eligibility rules.
- Guidance and candidate queries are read-only and the confirmed attachment command revalidates independently. Invalid programme collections disable guided launch, without blocking ordinary task access.

## Independent cases

Before opening, paused/stopped, skipped, already linked (including unresolved), clock rollback and at/after cutoff: no new guided start. During eligible interval: exact missing required variant can be started. After nominal close but before cutoff: launch allowed with late warning. Completion after cutoff: task saved independently, attachment refused; no replacement record. Profile switch: no guided state follows the user. No new psychometric, clinical or causal claim.

This is a guided navigation slice, not a fully durable multi-task session or atomic save-and-attach workflow. Full visual and assistive-technology review remains necessary.
