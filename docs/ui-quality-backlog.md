# UI quality and cleanup backlog

This is a living, implementation-side review register, separate from the normative Capability Studio model. Do not equate source inspection, automated browser tests and actual human accessibility review. No personal records in examples.

## Cadence

At every feature increment, inspect affected views and shared components and update this register when a new finding or resolution is identified. At least every three substantial functional increments (and before consolidating stacked releases), perform a cross-view review on desktop/mobile, light/dark, keyboard, 200% zoom, reduced motion and screen-reader semantics. Check profile switching, empty/failed states and cancellation. Verify actual interactions where possible; record untested cases explicitly. Prioritize task integrity, privacy and accessibility over visual polish. Do not let presentation debt stall the longitudinal core; fix blocking regressions immediately and group nonblocking work into coherent passes. When a finding changes functional behavior, refine the canonical workspace before implementation.

## Active findings (initial V40 source review; not a visual/browser audit)

| ID | Priority | Area | Finding / desired improvement | Acceptance / verification | Status |
| --- | --- | --- | --- | --- | --- |
| UI-001 | High | Longitudinal | Occurrence selector can contain 96 or more entries; make current/due, upcoming, missed and history easier to discover, with explicit access to every occurrence. | Navigate a 12-week programme on a small touch screen and keyboard; no inaccessible hidden slots; no silent selection or scheduling changes. | Partly addressed V43; grouped/filterable native selector, browser verification pending |
| UI-002 | High | Measurement flow | Opening an anchor and returning to manually attach a result requires extra navigation; design a guided snapshot with explicit linkage/confirmation, no automatic save or silent reuse. | Preserve explicit record provenance, refusal paths and access to independent task modes. | Partly addressed V43; exact anchor navigation and explicit return/attachment, browser verification pending |
| UI-003 | High | Time and place | Distinguish programme civil time/timezone from actual task local time and display zone, especially during travel/DST. | Clearly labelled zones; ambiguous/unavailable times visible; no silent conversion of intended schedule. | Partly addressed V41; browser and travel audit pending |
| UI-004 | Medium | Shared task controls | Optional pre-task report linking, start consent, task progress and cancel/save affordances are implemented across multiple views; consolidate compatible presentation only. | Keep every task-specific administration constraint and keyboard/focus behavior; use semantic capability contracts. | Open; source-based |
| UI-005 | Medium | Consent and information | Keep local start retention, answer retention and private/portable export distinctions readable without lengthy default explanation. | Explicit separate opt-in, readable compact layout on mobile, clear/delete discoverable, no defaults that retain extra evidence. | UI implementation candidate: separate per-attempt context/start choices, portable confirmation, early private exports/deletion access; focused browser verification required |
| UI-006 | Medium | Navigation | Review Measure / Understand / Research entry points and task vs programme navigation against the V38 functional application model; reduce duplicated routes and unclear labels. | Core tasks reachable consistently; preserved deep links or migration; scope-aware navigation. | Open; requires interactive audit |
| UI-007 | Medium | Dashboard | Review default widget hierarchy, preference editor, dark-mode contrast, density, responsive overflow and empty state after the longitudinal changes. | Check desktop/mobile, light/dark, 200% zoom and persisted preferences; verify no overlap or clipped controls. | Open; audit candidate, not confirmed defect |
| UI-008 | Medium | Evidence vocabulary | Make known evidence, missing information, observed variability and hypotheses consistently distinguishable in all views, avoiding score-like styling of coverage. | Inspect representative empty/partial/full records; no unsupported clinical or causal claim. | Open; review candidate |
| UI-009 | Medium | Release hygiene | Review legacy presentation logic, unused CSS/components and duplicated selectors after functional migration; avoid speculative deletion. | Confirm references, regression tests and build, preserve legacy record semantics. | Open; review candidate |

## Review history

- V40: initial source-based triage of longitudinal flow and existing task views. Browser/visual, actual assistive technology and human usability checks are outstanding. First full cross-view pass due by V43 or before release consolidation, whichever comes first.

- V41: shared optional time-context form for recall/response, explicit programme zone and actual local/UTC labels; clear-start command now has visible confirmation feedback. UI-003 partly addressed; test mobile/keyboard and travel/DST. Added UI-010 below.

| ID | Priority | Area | Finding / desired improvement | Acceptance / verification | Status |
| --- | --- | --- | --- | --- | --- | --- |
| UI-010 | High | Capability boundary | LongitudinalView currently duplicates part of record attachment eligibility logic. Move candidate eligibility into the scoped application query, preserving final command validation. | Candidate list and command agree for pauses, future records, duplicates and cutoff; no authorization inferred from UI. | Addressed V42; CI passed, broader interactive review pending |

- V42: moved attachment candidate eligibility out of Vue into a shared domain check and scoped query; added no-candidate feedback and disabled stale selections. Added a collapsible outcome series; no adjusted scores or mixed-unit chart. V43 cross-view audit remains due. Review compactness and pagination on long programmes and series. UI-008 partly addressed; manual verification outstanding.

| ID | Priority | Area | Finding / desired improvement | Acceptance / verification | Status |
| --- | --- | --- | --- | --- | --- | --- |
| UI-011 | Medium | Long series | Large anchor histories and required-slot lists need navigable grouping, pagination and eventually accessible, protocol-specific plots. | Never connect or impute missing outcomes; maintain keyboard and text alternatives, preserve exact outcome denominators and separate latency/accuracy. | Open; V42 review candidate |

## V43 cross-view review (source and automated test inventory)

Review scope: dashboard and preference editor, global navigation/profile lifecycle, questionnaire/interactive task flows, longitudinal setup and evidence lists. V42 CI passed including Chromium smoke; its suite covers desktop/mobile dashboard editing, mobile menu/settings, reduced-motion behavior, narrow portable export, longitudinal preview and persistence, task flows. V43 adds guided navigation and narrow viewport checks. This is not a manual visual or accessibility audit: actual dark/light contrast, 200% zoom, screen reader and device testing remain outstanding.

- UI-001 and UI-002 partly addressed: native occurrence grouping/filter and scoped guided launch/return. All occurrences remain accessible; no implicit linkage.
- UI-006: guided navigation state cleared on leaving flow or profile switch; broader navigation redesign still open.
- UI-004/UI-005: task screens still repeat pre-task evidence choices and start consent; combine compatible presentation without changing protocol or forcing opt-in. No large refactor in V43.
- UI-007/UI-009: no speculative CSS or component deletion. Need visual comparison and reference audit before changing shared styling.
- UI-011: grouped outcome lists remain potentially long; add pagination/accessible charts later.
- UI-012 (high, measurement integrity): existing global navigation can leave active task views and their unmount handlers discard unsaved work. Review explicit confirmation/exit behavior across all task types and keyboard/mobile/profile actions. Test that a blocked/cancelled navigation retains the active task, and confirmed exit leaves no fabricated result. Open; source-based.
- Next full review no later than V46 or before release consolidation; V43 visual/assistive checks must be completed rather than treated as passed.

## V44 participant experience redesign

Direct participant feedback: incoherent navigation, too many disconnected panels and not enough direction. Promote UI-006/UI-007 to high priority. First pass: separate participant destinations, Today with optional next step, Discover activity catalogue, evidence-first profile with compact coverage below the topic, detailed customizable dashboard on demand. Existing capabilities, stored measurements and preferences remain intact. Added independent presentation tests and smoke coverage. UI-006/UI-007 partially addressed; visual and actual device validation pending. Keep UI-012 task exit safety high priority; V44 does not fix that existing issue. Next: longitudinal tab hierarchy, shared focused task shell and task exit protection, profile evidence drilldowns and visual consistency. Statistical modelling is temporarily deferred in favor of experience coherence.

## V45 welcome and daily home

Separate optional initial setup from returning daily use. One activity at a time (general tips, check-ins, recreational puzzle, curated question). No new evidence from play or curated advice. UI-006/UI-007 further addressed. New review candidate UI-013: test first visit, resume, explicit dismissal, profile switching, failed preference write, keyboard focus on return and actual mobile sizing. No free-text AI or personalized recommendations yet. Welcome dismissal retains the screen on failed writes, and changing profile during initial questions returns to the destination profile’s home. Smoke coverage also checks focus on entering Today and closing an activity, and enters the detailed evidence dashboard before checking reduced motion. UI-012 task exit safety and longitudinal tabs remain open; manual visual verification outstanding.

## V46 harmonization pass

UI-006/007: shared participant section navigation across Profile, Observe and Over time; UI-001/002: programme views with explicit schedule/plan/results/details and guided return; UI-005/008: compact programme summary and optional technical details, separate profile topics/observations/questions and biological recording/history/background. Task histories and technical disclosures no longer surround active trials. These are presentation-only changes. Added unit and browser regression coverage; CI and visual/assistive checks pending. UI-012 global task exit remains high priority; do not claim that task discard is now protected. UI-004 shared form/consent controls and UI-011 long histories remain open. Cross-view review is source-based; actual contrast, zoom, screen reader and device checks outstanding.

## V47 focused activities

UI-012 partially addressed: global navigation/profile change protection for active assessment, inquiry, recall, response, pattern, learning and dirty check-in/layout drafts; nonmodal guidance preserves existing timing interruption semantics; explicit discard and save remain available. Native beforeunload is best-effort only. Other unsaved forms and actual browser-close/device behavior remain open. Shared task header and completion notice address part of UI-004/UI-007; no protocol or measurement changes. V46 CI/deployment passed. V47 verification and manual review pending. Next: consistent form draft safeguards and plain-language task setup, then visual model/profile design. Cross-view audit still needs actual device, contrast, zoom and screen reader evidence.

## V48 — compact and direct participant UI

Actual user iPhone screenshot (14 December): wrapping profile navigation consumed three rows, huge editorial heading and intro hid first useful action, persistent toast obscured content. V48 adds mobile native section selector, shared compact page headings and margins, direct copy, compact context view with optional coverage and example comparisons, dismissible timed success messages. New UI-014–UI-019 and existing UI-001–UI-013 are now also tracked with stable IDs in the [Capability Studio work board](../.capability-studio/work-board.json); use the board for current work state and this file for review history. V46 passed CI; V47 verify passed but browser regression failed at quick-check-in field locator; V48 candidate updates locator. V48 full checks and actual mobile device, contrast, zoom and screen-reader review pending. No changed protocols or inference.

### Pattern Rule Lab (GAME-041)

- Check focus when opening, changing stages and returning, keyboard submission, clarity of the initial instructions and transition cue, text equivalents for route symbols, narrow phone layout, blocked navigation and non-persistence. Browser coverage is specified in the smoke suite; actual iOS/Safari, screen readers and 200% zoom are still required.

## Fireflies candidate

Source review: compact controls, large non-colour-coded static shape alternative, one stable keyboard/pointer control, explicit interruption and no blocking modal. Mobile browser scenario added; actual touch, screen reader, zoom and contrast verification outstanding. Timed visual variant only; no claim of equivalent accessibility. Existing games unchanged.

## UI-005 consent presentation follow-through

- Retain the existing capability and validation gates for task start, result save, optional exposure markers and scoped exports/deletion. No measurement/protocol or storage schema changes. The UI clears per-attempt context choices after a successful start; Memory Garden requires a new round's opt-in to be save-eligible, plus separate result confirmation.
- Methods and privacy presents summary, explicitly confirmed raw records, individually selected portable export and deletion access before lengthy methodology. Selection/revision changes clear portable confirmation; declining a native confirmation neither exports nor erases data.
- Added synthetic Chromium coverage for keyboard/mobile marker opt-in, refusal/cancel, prior context reset, marker deletion (without deleting result records), export confirmation and changing selection, raw export scope, and cancelled all-profile erase. Passing independent CI is required; actual participant understanding, physical mobile/browser assistive technology and scientific validation remain separate.

- UI-005 follow-through: synthetic multi-tab review exposed stale cached personal export after a separate tab switched/reset its active local profile. Private raw/summary/portable preview and confirmation now verify exact persisted collection bytes before and after the synchronous export query, without resetting the storage adapter's write fence or reselecting a profile. Storage notifications clear the portable preview and confirmation; refused queries ask for an explicit reload. This is a conservative current-byte check, not an atomic inter-tab lock or a new access policy. Independent test/browser verification required; no live participant records were used.
