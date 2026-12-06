# Research foundation v1–v6 (integrated)

This branch integrates the six earlier overlay releases directly into the original Vue application. The original questionnaires, profile collection and primary navigation are retained. The integration is a consolidated, corrected implementation rather than a byte-identical copy of the ZIP scripts.

## Layers

- v1: raw observations, provenance and separate scoring; example values never become self-reports.
- v2: optional contemporaneous context/state records and repeated descriptive summaries. Historical migration timestamps are explicitly marked and excluded from temporal summaries.
- v3: eight conceptual mechanism families, three research questions and competing, untested explanations. No causal mechanism is inferred.
- v4: voluntary current check-ins with a shared explicit session ID, notes, deletion, and descriptive comparisons only after two low and two high reports. Duplicate IDs are excluded.
- v5: construct registry, seven unassessed evidence domains, and separate personal-data quality checks.
- v6: 22 live general item definitions, actual context templates, five draft study protocols, readiness checks, and source fingerprinting.

## Use

The existing Strengths & challenges page contains the research workspace, even before a general map has been completed. Current context/state can optionally be recorded during the contextual assessment. Data stay in the local browser; switching or resetting profiles clears research drafts. The usual profile summary does not contain raw research records. A separate, explicitly confirmed raw export includes timestamps and notes. Methodology and draft protocol exports do not include individual responses or notes.

Run:

    npm ci
    npm test
    npm run build
    npm run snapshot:instrument

The build invokes the tests through prebuild. The snapshot contains the exact live source and a SHA-256 fingerprint; it does not assert a frozen, reviewed or validated instrument. Study protocols are draft only, with no ethics approval, preregistration or executed research. No normative, diagnostic or clinical use is established.

## Review checklist

- Build the production app and test the Azure preview deployment.
- Complete and retake general and context questionnaires; ensure observations accumulate, not demo values.
- Switch between two profiles, record a consented check-in, reload, delete a check-in, and reset local data. Verify isolation of all records and drafts.
- Export the standard summary, private raw records, aggregate methodology, and draft protocol. Verify their different privacy boundaries.
- Inspect the presentation of example values and exploratory rules. Review the unvalidated legacy map, follow-up indicators and wearable placeholder separately before public use.

No research outcomes or validation claims are added by this branch.
