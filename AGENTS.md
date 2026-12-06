# Neuroprofiler — governing architecture for all changes

Read [docs/architecture/capability-first.md](docs/architecture/capability-first.md) before changing any user-facing or measurement behavior. Capability-first is a requirement, not an optional UI experiment.

- Domain logic and measurement/scoring belong outside Vue and browser APIs. Application capabilities are independently callable, versioned, discoverable and validated at execution. Storage, clock, device and transport are adapters.
- Implement new functionality as a semantic capability first, with contracts, scope, confirmation, errors and tests; compose approved views afterwards. Do not copy business rules, scoring or persistence into components. Existing legacy code is migration debt, not a pattern to copy.
- Keep measurement protocol, presentation, accessibility accommodations and individual interaction preferences separate. Record protocol/variant provenance for new instruments. Never silently treat different modalities, timing, item content or scoring as equivalent. Do not call an exploratory task diagnostic, normed or validated.
- Allow user-selected accessible and personalized presentation without restricting capability access. Never infer a disability, diagnosis or preferred UI from an exploratory score. No autonomous external AI access to private data.
- Preserve historical observations and instrument semantics. Do not replace missing responses with invented values. No default raw export or automatic intervention.
- Every PR must state which capabilities changed, where validation is enforced, how presentation independence and accessibility were checked, and what remains unvalidated. New functionality must not increase legacy coupling.
- Run npm test and npm run build; exercise profile switching, failure paths and keyboard/mobile interactions for affected views. Do not claim tests ran unless they actually ran.
