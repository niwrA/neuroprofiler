# V38 — Neuroprofiler in Capability Studio

Import [neuroprofiler.capability-studio.json](../specification/neuroprofiler.capability-studio.json) as a separate project into Capability Studio. It contains functional definitions and synthetic scenarios only, not a person's Neuroprofiler data. The generic Studio repository remains unchanged.

## Baselines
- Capability Studio main at 4f7604849747833d06828be1a4d07a09bc0d27eb; portable workspace v1, published schema and model types. See the Studio README and AI_IMPORT/SELF_MODEL documentation.
- Neuroprofiler V37 at 89bde6b87cb028997959465e99eb2034f369f505 (PR #26, stacked above V30). Earlier V32–V36 design files are source evidence for proposed capabilities, not implemented behavior.
- 47 semantic terms, 65 capabilities (22 observed source anchors, 43 draft), 26 journeys, three roles, three presentation profiles, two application descriptions, 20 capability scenarios and four reference journey scenarios.

## How to use
In a local Studio checkout of the above revision or a compatible later version:
```sh
npm install
npm run validate -- ../neuroprofiler/specification/neuroprofiler.capability-studio.json
npm run dev
```
Import JSON as a new project; inspect catalogue, Ubiquitous Language, User Journeys, Applications and Verification. Review findings. Export edited JSON back to the Neuroprofiler specification directory, review the diff and retain the independent implementation mappings. Do not copy real profile data into the specification or prompts.

## Architecture and status
The model is an initial cross-project functional target, not a duplicate implementation registry. The 22 observed definitions refer to existing capability IDs or source-backed behaviors; their typed ports are intentionally normalized projections, not literal API signatures. The other definitions are drafts. No definition is marked reviewed. There is no claim of exhaustive existing UI/API coverage or implemented V32–V36 features. The two application models describe Neuroprofiler's target presentation and a separate independent consumer. The actual portable person-data wire contract is in schemas/portable-person-model-1.0.0.schema.json; the Studio model's PortableModel term is a deliberately small envelope projection, not a replacement wire schema.

Functional specification and implementation must remain independent. Domain models define the meaning of evidence, context, consent, goals, protocols, opportunities and claims. Action contracts specify intended state transitions and refusal, not inferred persistence or authorization. Typed journeys expose external inputs and explicit producer bindings; separate journeys represent phases that occur at different times. Presentation contracts describe functional navigation and controls, not exact component layout. No generated runtime or live external service is implied.

## Verification levels
- A limited structural check against the pinned Studio workspace schema and term scenario shapes was run during generation; no errors found. This is not a full AJV or Studio semantic validation.
- Neuroprofiler's independent node test checks identities, nested term references, typed bindings, presentation references, replays the declared bounded reference expressions and decisions, and checks example state invariants. It also checks the 22 source-anchored definitions against registered runtime IDs, and executes the actual portable preview and confirmation on an empty synthetic workspace. Registry presence is not behavioral equivalence.
- 16 of the 20 capability scenarios are executable pure reference checks; four are expected action/outcome examples, not proof of implementation. Four journey scenarios cover the reference-only evidence-count and schedule-size journeys. The rest remain explicit verification gaps. No scientific validation or accessibility conformance follows from passing software checks.
- Full Studio validation, import/visual review and independent adapters for each normalized observed contract are still required. Do not treat authored examples as actual implementation output.

## Refinement order (core first)
1. Use the catalogue to specify the actual V32 calendar and occurrence state transitions, timezone/DST ambiguity handling, explicit snapshot attachment, practice exposure and missingness. Refine action contracts and write independent reference and implementation tests before adding UI.
2. Expand the typed core evidence model into source-specific records with explicit provenance, confidence/uncertainty and claim lifecycle. Reconcile all existing runtime capability IDs incrementally; add repeated task session contracts and rejected/aborted states. Compare actual implementations to authored expectations.
3. Add detailed stimulus/administration and scientific validation specifications for missing cognitive protocols; prospective prediction and longitudinal analysis remain distinct from deterministic reference examples.
4. Refine game choices, adaptation, social modes and motivation as optional evidence-producing experiences. Preserve fixed anchors and informed consent.
5. Refine lenses, contextual strategies, questions, experiments and opportunities as downstream consumers of the core. Keep the independent person-data export compatible as new supported fields become available.

Avoid forcing complex, repeated, delayed or conditional behavior into a fictitious synchronous journey. Record unsupported semantics as open questions and refine alongside Studio itself when useful. The specification belongs in Neuroprofiler, not in the generic Studio starter model. The same catalogue can serve future AI-assisted development, verification and alternative experience renderers without coupling runtime code to Studio.
