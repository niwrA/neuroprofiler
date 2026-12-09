# Capability-first architecture (governing design)

Based on Beyond Mijnomgeving: capability-first, channel-agnostic/headless, API/contract-first, composable/AI-ready, security by design and progressive enhancement. Apply these principles to the entire application, including interactive measurements, not merely the dashboard.

## Dependency direction
Domain (instruments, evidence, scoring, hypothesis rules) <- Application (capabilities, explicit interaction contracts and orchestration) <- Adapters (local persistence, input devices, clock, later API/MCP) <- Experience (functional interaction components, dashboard composition, accessible presentation). Domain and application modules must be executable without Vue, DOM or localStorage. UI receives semantic descriptors/results and invokes a capability. Never give a generative renderer direct database access or let it generate scoring rules. A local profile scope is not authentication against another person using the same browser.

## Measurement protocol is not a layout
An instrument definition specifies intended construct, task and stimulus semantics, response format, administration constraints, timing, scoring, version and evidence status. A presentation can change layout, font size, spacing, contrast, keyboard access and compatible read-aloud support only where the measurement protocol permits it. Where an adaptation changes stimulus modality, timing, language demand, response demands or content, define a distinct administration variant and retain provenance; comparability must be investigated, not assumed. Accessible alternatives should remain available even if they are not comparable. A declined or inaccessible task is not a low score.

For example, visually presented sequence recall and auditory sequence recall may share a research question but have different modality demands; record both separately. Reading-speed tasks cannot simply be converted to speech while retaining a reading-speed score. A reaction-time task needs explicitly recorded timing method/device conditions, and an alternative untimed task is not the same measure. Do not infer clinical diagnosis from any of these pilots. Design for keyboard, screen reader, zoom, contrast, reduced motion and user control; check actual accessibility, not just metadata. Do not ask a person to declare a disability to obtain an accommodation. No task should force stress or discomfort.

## Migration inventory (v14 historical baseline)
| Area | State after this PR | Next |
| --- | --- | --- |
| Dashboard | v13 query/command slice; composition separate | semantic widget contracts and alternative renderers |
| Momentary, facet and focused logs | shared application mutation contracts, adapter persistence | move detailed read models/forms into reusable functional components |
| Observation plans | shared create/stop/delete contracts; plan created in application | move plan review queries behind contracts |
| General and contextual questionnaire | shared instrument definition, answer validation, completion operation and shared question renderer; unfinished answers stay in memory | move draft lifecycle into independently callable session protocol |
| Interactive tasks | explicit protocol/variant design rules only | first untimed, nonclinical pilot with independently testable task engine |
| Profile/context setup | legacy App.vue orchestration | scoped profile and context capabilities |
| Interpretation and learning | headless domain functions, view calls | application query contracts and evidence projections |
| Wearable/import/export | legacy browser adapters | explicit scoped import/export and privacy contracts |
| Persistence | shared patch adapter for migrated commands | extract local repository and eliminate deep auto-save watchers |
| Presentation | dashboard preferences and question renderer | accessible interaction preferences, preview/undo, alternative renderers |

Do not expand questionnaire heuristics or add features directly to App.vue. Refactor vertical slices before extending. Preserve original questionnaire wording, numeric response codes and storage schema. V14 intentionally changes the draft lifecycle: newly entered questionnaire answers are not persisted until completion and explicit confirmation. Leaving/restarting the assessment discards unfinished input; legacy persisted answers and observations are not retroactively altered. Do not silently rewrite old instruments as validated tests.

## Definition of done
Independently callable contract + handler + validation and authorization/scope + error behavior + no UI dependence + tests. A second presentation uses the same handler. Instrument changes require explicit provenance, review of comparability and no clinical claims. Accessibility tests include real keyboard/screen-reader/zoom and alternative modality review; automated tests are not sufficient. Record gaps and retain migration debt explicitly, do not claim a complete migration until the inventory is closed.

## V15 migration pass
See [V15 capability migration](../capability-migration-v15.md) for the migrated profile lifecycle, analysis and export contracts, local repository, assessment session and reusable observation experiences. The historical table above is retained for traceability. The remaining work is verification, presentation extraction and new feature development; do not describe the existing legacy heuristics or future interactive tasks as validated.

## V16 presentation pass
See [V16 presentation refactor](../presentation-refactor-v16.md). Existing profile, context, assessment, comparison, interpretation and evidence views consume semantic descriptors and shared operations. Explicit user interaction settings are stored separately from instruments and profile measurements. Feature-branch CI includes a Chromium smoke suite; a successful production build alone does not establish accessibility or browser behavior. Manual assistive-technology review remains necessary.

## V17 headless workspace runtime
The browser shell delegates all durable record/collection state to `src/adapters/local-workspace.js`. Its injected repository and clock make it independently executable. Queries and mutations use the same capability registry; snapshots are detached, contain no raw observation collections, and advance only after a successful durable write. The shell maintains navigation and transient presentation state, not profile record copies. See [V17 migration notes](../headless-workspace-v17.md). New features must extend domain/application contracts and their tests before adding renderers.

## V18 interactive measurement pilot
The forward serial digit recall pilot uses versioned visual and spoken administration variants with a shared headless session controller. Self-paced presentation and untimed recall are deliberately exploratory; do not infer memory capacity or pool modality-specific results. See [protocol notes](../sequence-recall-v18.md). New tasks must follow the same domain/application separation.

## V19 recall family
Reverse recall is a separate instrument, using the same controller with a protocol-defined response order. Existing forward identifiers and records remain valid. Presentation tokens and styles are separate from administration; no animations are applied to recall stimuli. See [V19 notes](../recall-and-visual-system-v19.md).

## V20 dashboard editing
Dashboard customization is a temporary presentation draft, never a sequence of persistent changes. The same editor and draft are used in a desktop side panel and a mobile native dialog; preview uses the normal dashboard composition. Apply invokes one existing profile.save-presentation command; Cancel, Escape, profile switch and navigation discard uncommitted changes. Storage errors retain the draft. No measurement data or protocol changes.

## V21 focused assessment presentation
The existing questionnaire session and instrument remain unchanged. Compact sticky progress, concise automatic-advance instructions, responsive answer cards, optional expandable current conditions and a short item transition form an alternative presentation of the same capabilities. Never clip answer text or shrink enlarged accessibility settings to force viewport fit; allow ordinary scrolling when needed. Reduced motion is respected. Browser regression verifies standard-size first-question visibility at desktop and mobile viewport sizes, progression, focus, back navigation and unsaved cancellation.

The questionnaire transition encodes actual session progression: a new question enters from the right when advancing and from the left when returning. The progress header stays fixed; only the question content moves, with no delayed state update or concurrent active answer sets. Motion is disabled by either user or system reduced-motion preference. The browser regression checks both directions and reduced motion. This is a presentation affordance for self-report questionnaires, not permission to animate timed experimental stimuli.

A short 350 ms response guard prevents accidental carry-over of an answer gesture to the next item, including with reduced motion. Multi-click and repeated keydown events are suppressed; each UI response contains the original session and item identifiers and the application continues to reject stale items. The guard is a presentation safeguard, not a measured response time or a restriction on deliberate headless capability calls. Browser checks specifically attempt to activate answer D twice across progression and in reduced-motion mode.

## V22 functional inquiry
A separate versioned questionnaire replaces score-centric onboarding as the preferred exploration path. 22 common frequency reports, 44 optional follow-up items, up to four selected topics per session. The controller prioritizes reported variation/uncertainty for optional topic selection; it does not infer a deficit or silently skip common items. Raw inquiry responses have separate provenance, are not mapped to legacy scores, and can be retrieved through `inquiry.evidence` as topic-relevant reports. See [V22 protocol](../functional-inquiry-v22.md).

## V23 personal context exploration
Independent optional appraisal/next-step reports and versioned same-outcome condition contrasts are administered through five exploration capabilities. The original inquiry remains unchanged. No causal effect or difference score is computed from unmatched retrospective conditions. Related existing research questions are navigable only as optional topic-relevant questions, not inferred mechanisms. See [V23 protocol](../personal-context-exploration-v23.md).

## V24 functional overview
`model.overview` is a read-only scoped projection of the current instruments. It brings record counts, latest inquiry responses per setting, topic-specific appraisals and recalled occasions, unassigned recall protocols, latest momentary states, and existing candidate relationship coverage together. It does not merge scores or establish relationships. Understand now opens this overview; detailed research analysis, legacy maps and focused reports remain accessible. Selection persists across detailed navigation and resets on profile change. See [V24 overview](../functional-overview-v24.md).

## V25 competing explanations
`model.explanations` returns an inspectable, versioned conceptual graph for each of the four existing candidate relationships, with forward, reverse, shared-condition/context-dependent and no-reproducible-association alternatives. The existing pairing/stratification implementation is reused for forward and reverse descriptive contrasts and exact additional-starting-field strata. No inferred causal edges, probabilities, rankings, or automatic observation plans. The original model and plan contracts remain unchanged. The definition is exportable without personal data.

## V26 physiological regulation
Biological regulation and learning are explicit functional-model layers. The versioned physiological catalog separates literature-based mechanisms from observed signals and an illustrative Process S simulation. Five physiology capabilities provide voluntary, separately versioned local reports (hunger, irritability, sleepiness, estimated timing, optional existing glucose measurement with provenance), history, deletion, and mathematical demonstration. No neurochemical concentrations, personalized parameters, clinical interpretation, or causal estimate. See [V26 specification](../physiological-regulation-v26.md).

## V27 endocrine and lifespan context
Five mechanistic endocrine axes and six biological timescales make evolving baselines explicit. Optional dated reports retain self-described reproductive context/source, bleeding event, hormone-related context and independent symptoms. No sex/age-based defaults, inferred stages, cycle prediction, hormone concentrations or performance adjustment. Unassigned to real-life settings; raw export only. See [V27 specification](../endocrine-lifespan-v27.md).

## V28 cognitive processes and pre-task context
Eleven cognitive processes are independently catalogued, with partial coverage from existing forward/reverse recall only. Optional explicit links to unique prior physiological and momentary reports (preceding hour) are validated at start and stored as separately versioned references; old results remain unlinked. A read-only performance capability separates administration groups, attempt order, observed ranges and exact linked-condition categories, including counts of distinct source observations. Deletion or conflicting source IDs do not trigger substitution or inference. No changes to recall stimuli, scoring, or legacy profile scores. See [V28 specification](../cognitive-processes-v28.md).

## V29 response speed
Two exploratory visual response protocols use a scoped headless controller, browser timing reports and independent accuracy/latency summaries. Random foreperiods, separate practice, error classes and explicit pre-task links are versioned. No calibrated hardware timing, pure processing speed or causal interpretation. Hidden/blurred active tasks are discarded by the renderer. Raw records are local and separately exportable. See [V29 specification](../response-speed-v29.md).

## V30 pattern recognition
A constrained, versioned feature-rule task separates identification among four candidates from instructed application to new shape/quantity combinations. The headless controller preserves exact examples, responses and elapsed times, with optional V28 links, scoped local consent, and separate summaries. No open-ended induction, far transfer, capacity or causal claim. See [V30 specification](../pattern-recognition-v30.md).
