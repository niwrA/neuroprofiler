# Neuroprofiler — governing architecture for all changes

Read [docs/architecture/capability-first.md](docs/architecture/capability-first.md) before changing any user-facing or measurement behavior. Capability-first is a requirement, not an optional UI experiment.

- Domain logic and measurement/scoring belong outside Vue and browser APIs. Application capabilities are independently callable, versioned, discoverable and validated at execution. Storage, clock, device and transport are adapters.
- Implement new functionality as a semantic capability first, with contracts, scope, confirmation, errors and tests; compose approved views afterwards. Do not copy business rules, scoring or persistence into components. Existing legacy code is migration debt, not a pattern to copy.
- Keep measurement protocol, presentation, accessibility accommodations and individual interaction preferences separate. Record protocol/variant provenance for new instruments. Never silently treat different modalities, timing, item content or scoring as equivalent. Do not call an exploratory task diagnostic, normed or validated.
- Allow user-selected accessible and personalized presentation without restricting capability access. Never infer a disability, diagnosis or preferred UI from an exploratory score. No autonomous external AI access to private data.
- Preserve historical observations and instrument semantics. Do not replace missing responses with invented values. No default raw export or automatic intervention.
- Every PR must state which capabilities changed, where validation is enforced, how presentation independence and accessibility were checked, and what remains unvalidated. New functionality must not increase legacy coupling.
- Run npm test and npm run build; exercise profile switching, failure paths and keyboard/mobile interactions for affected views. Do not claim tests ran unless they actually ran.

## Capability Studio interaction

- Read the current [Capability Studio AGENTS.md](https://github.com/niwrA/capability-studio/blob/main/AGENTS.md), README, portable model schema, [AI extraction playbook](https://github.com/niwrA/capability-studio/blob/main/docs/AI_IMPORT.md) and [workspace sharing](https://github.com/niwrA/capability-studio/blob/main/docs/SHARING_WORKSPACES.md) when changing the functional model. If authorized access is unavailable, use supplied contracts and report the limitation.
- The single canonical functional specification is [.capability-studio/workspace.json](.capability-studio/workspace.json), discovered through [.capability-studio/manifest.json](.capability-studio/manifest.json). Preserve workspace ID niwra.neuroprofiler and stable definition IDs. Do not copy Neuroprofiler-specific models into Studio's generic repository.
- For substantive functional changes, first specify semantic information, typed inputs/outputs, criteria, independent expected results including refusals, effects, and relevant journeys. Then implement and test the actual capability against the specification. Source evidence and runtime ID presence are not proof of conformance; mark uncertain interpretations as draft/open questions. Keep implementation and delivery state outside normative contracts. Do not change expected outcomes simply to pass existing code.
- Use synthetic scenarios exclusively. Never include personal profile data, health records, credentials, private source excerpts or other sensitive values. The portable functional workspace is not the personal-profile export.
- Run Studio's npm run validate -- /path/to/neuroprofiler/.capability-studio/workspace.json when its checkout is available, alongside Neuroprofiler's independent tests and build. Report the exact validation scope and outstanding checks. Import and review in Studio; explicitly review/export approved model revisions, never silently replace the baseline.
- Preserve the existing Neuroprofiler review/branch workflow until the owner changes it. Studio's own direct-to-main convention governs Studio, not automatically other repositories. Keep coherent changes together, reconcile current head and other agents' changes, and avoid force-pushing.

## Periodic UI quality review

Maintain [docs/ui-quality-backlog.md](docs/ui-quality-backlog.md) with concrete findings, priorities, acceptance criteria, verification evidence and resolution state. Triage affected views for every feature increment; perform a cross-view review at least every three substantial increments and before release consolidation. Do not claim visual, device or accessibility checks that were not performed. Fix blocking regressions promptly and group nonblocking cleanup without displacing core model work. Keep delivery/UI review notes outside the normative functional specification.

## Participant UI and development tracking

Follow [plain language and compact layout](docs/ui-language-and-density.md) for all user-facing changes. Keep the first meaningful action easy to reach, especially on phones. Review actual rendering and accessibility, not just components. Do not alter stimuli or measurement semantics during copy or spacing changes.

Follow Capability Studio's [delivery work convention](https://github.com/niwrA/capability-studio/blob/main/docs/DELIVERY_WORK.md). Maintain [.capability-studio/work-board.json](.capability-studio/work-board.json) as a portable work snapshot with stable card IDs, history and exact evidence references. Review changes against any local Studio board before restore. Update [GOALS.md](GOALS.md), [TASKBOARD.md](TASKBOARD.md), [RELEASE_NOTES.md](RELEASE_NOTES.md) and README when relevant. Keep UI review history linked; functional workspace remains normative and independent. Do not infer completion, deployment, approval, readiness, or assignment from a commit or CI queue.

## Measurement-aware game development

Follow [adaptive assessment games](docs/adaptive-assessment-games.md). Every game family declares intended measurement targets, other demands, adjustable parameters, accessibility alternatives, provenance and scientific limits. Preserve recreation without assessment recording, explicit user choices and separate consent; do not pool changed conditions or infer diagnoses. Design and test the semantic capability before implementation. Track game work under GAME-000; keep readiness, implementation, scientific validation and release evidence distinct.
