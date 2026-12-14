# Neuroprofile Vue prototype

A static, client-side Vue 3 implementation of the Neuroprofile functional specification.

## Functional specification

The canonical [Capability Studio workspace](.capability-studio/workspace.json) and [discovery manifest](.capability-studio/manifest.json) define Neuroprofiler's functional intent independently of its implementation. Use [Capability Studio's workspace-sharing convention](https://github.com/niwrA/capability-studio/blob/main/docs/SHARING_WORKSPACES.md) to open the repository/ref or import the workspace JSON. The specification contains synthetic scenarios, not personal profile records. See [AGENTS.md](AGENTS.md) for the specification-first development workflow.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with:

```sh
npm run build
```

The production output is written to `dist/` and can be served by any static host.

## Implemented prototype flows

- Product landing page and evidence boundaries
- 22-question continuous self-assessment with 88 behaviourally anchored scenario options
- Multidimensional character sheet
- Interactive personality web with context overlays and accessible text data
- Five-domain orbital overview
- Multiple locally stored profiles with user-defined or memorable anonymous names
- Profile dropdown for quick switching, renaming and deletion
- Multi-profile comparison with overlaid personality webs and exact domain bars
- Context comparisons for work, friends, partner and holiday
- Broad private context intake covering work, learning, living, relationships and friendship patterns
- Twelve tailored scenario questions per applicable context, stored separately per profile
- Weighted across-context baseline with user-adjustable ordinary-life exposure
- Official Garmin, Apple Health and Google Fit export guidance
- Separate strengths-and-challenges interpretation page with dual-sided pattern rules
- Evidence labels distinguishing general-self, context-supported and context-dependent indications
- Environment-support experiments and interpretation provenance included in JSON export
- Guided sequence: context description, general baseline, then the next unfinished context
- Context-specific scenes for work, learning, home, social circles, relationships and holidays
- Construct-aligned prompts: every scene ends with the precise question its four anchored answers address
- Expanded living and social-circle choices, including living apart together and interest-based groups
- Measured-versus-illustrative evidence labels, context radar overlays, difference thresholds and written interpretations
- Non-diagnostic indicators for future optional follow-up modules
- Interactive stat explanations
- One-minute context check-in interface
- Local wearable-file privacy preview
- Browser-local persistence and deletion
- Privacy-reduced JSON export
- Responsive and keyboard-accessible interaction patterns

## Important status

The questions, scores, context offsets, narratives and rhythm data are illustrative prototype material. They are not clinically or psychometrically validated and must not be used for diagnosis or consequential decisions.

Before public release, follow the validation, licensing, accessibility, security and governance work described in the functional specification.

## Development and research tracking

See [Goals](GOALS.md), [Work board and taskboard](TASKBOARD.md), [Release notes](RELEASE_NOTES.md), and [UI language and density](docs/ui-language-and-density.md). The portable Capability Studio delivery-work board is separate from the functional workspace and contains no personal data. Latest candidate changes are not necessarily deployed; refer to exact verification and release evidence.
