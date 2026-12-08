# V33 — Gameful discovery and personality lenses

Status: product and research design, not an implemented feature or validated assessment. Extends V32 longitudinal programmes. Goal: make self-discovery rewarding in its own right, not merely recruit participants into repetitive testing.

## Two complementary motivations
- Daily short original puzzles, satisfying interaction, novelty, completion and curiosity. LinkedIn daily games are a product-experience reference, not a license to reproduce their branding, assets or puzzles.
- Optional familiar personality frameworks as translations of the same evidence, never the canonical model or a diagnostic output.
- Preserve voluntary participation and accessible alternatives. No punitive streaks, compulsory reminders, comparison pressure, paywalled scientific conclusions, or manipulation of results for engagement.

## Daily Mind
Prototype original puzzle families: Pattern Quest (rule discovery and application), Memory Trail (spatial sequence retention/transformation), Mind Links (semantic associations or separately specified paired-associate learning), Pulse (response latency), Focus Field (selective attention), Switchboard (rule switching), and a future delayed-retrieval challenge.
These are working names and not claims that a puzzle isolates a particular cognitive mechanism.
Provide a small daily set and retain stable anchor tasks for V32 scheduled snapshots. Daily entertainment puzzles can rotate; do not silently substitute them for a scheduled anchor. A short daily session is an optional additional exposure, not a requirement. Let users choose when to play and what to skip.
Distinguish entertainment, familiarization/training and measurement modes. A visually appealing renderer of an unchanged protocol may reuse the capability only if administration equivalence is justified. Changes to time, cues, hints, feedback, stimulus modality, order, rewards during trials or difficulty require explicit protocol/administration variants where relevant. No dynamic adaptation of a frozen anchor based on earlier scores; adaptive exploratory puzzles record difficulty and use separate analyses. Record all known exposures including practice, repeats, and incomplete sessions. Same puzzle retries are not fresh equivalent measures.
For every puzzle specify construct hypotheses, alternate explanations, stimulus generator and seed/version, difficulty attributes, response semantics, trial order, scoring, feedback timing, device/input constraints, accessibility alternatives, known exposure and validation plan. Separate timing and accuracy; don't turn everything into one score. No claims of broad brain training or improvement in general intelligence.

## Noncompetitive social experience
Private by default. Share an explicitly selected puzzle completion card without reaction times, cognitive scores, health data, personality classifications, or raw responses by default. Optional co-solving or compare solution approaches after both participants finish; cooperative games have separate protocols and are excluded from individual anchor series. No automatic social discovery, public leaderboards, percentile ranks, or pressure to catch up. Consider optional anonymous aggregate comparisons only with suitable norms, consent, privacy safeguards, minimum cell sizes and demonstrated comparability. Do not equate group ranking with ability. Social and feedback context may alter motivation and performance; keep them out of anchor administration or record a distinct variant. Celebrate participation and discovery, not being better than another person; allow break days and hide progress/streaks. No false certainty or manufactured revelations to retain engagement.

## Personality lenses: one model, many optional views
Keep core observations, latent hypotheses and measurement results independent of projections. Lens output never feeds back into the underlying model as evidence; self-recognition is optional feedback, not validation. No personality inference from reaction time, hunger, test accuracy or other unrelated measures alone.
- Big Five: priority research-grounded trait lens. Select a documented public-domain IPIP scale (e.g. 50-item markers) and verify exact items, scoring, language/translation, permissions, missing-item rules and appropriate norm availability. Existing exploratory questions are not automatically equivalent. Reuse direct compatible responses only, ask optional missing items when necessary. Raw scale results with provenance; no percentiles without relevant norms.
- HEXACO: separate six-dimensional framework, especially honesty-humility; do not manufacture a sixth score from the Big Five. Confirm instrument licensing and validation.
- MBTI-style/Jung-inspired preferences: optional illustrative dimensional resemblance, not an official MBTI result. Four continuous preference indications, competing candidate descriptions and ambiguity near boundaries. Do not assign arbitrary percentages as probabilities, force a type, infer Jungian cognitive functions or claim an exact conversion from Big Five. Check trademark and questionnaire licensing before publication.
- Enneagram/DISC: possible optional interpretive lenses only, independently review evidence, rights and mappings; never present as equivalent to validated trait measures.
- Mythological archetypes (e.g. Athena, Hermes, Artemis, Hephaestus): original, culturally respectful storytelling explicitly marked recreational; independent of gender, nationality or religion. Multiple matches and contradictory features; do not infer a person's religion or use religious affiliation. Avoid idealized vague flattery and fixed roles. Use user-reported interests/preferences when relevant.
- Other lenses can be added by versioned descriptors, not hardcoded core classifications.

Each lens descriptor declares id, version, title, evidence tier (direct instrument / exploratory mapping / recreational narrative), sources, required constructs and compatible record versions, scoring or explicit rule set, missingness policy, output schema, limitations, licensing and translations. Query results include evidence coverage, actual supporting and contradicting records, alternative interpretations, and why not enough evidence if applicable. Never manufacture numerical confidence. Read-only profile-scoped application query, no raw personal data sent to third-party generators; text generation may explain approved results, never invent scores or rules. User may hide lenses or decline additional questionnaires. Avoid diagnosis and consequential decisions. Do not allow arbitrary user-defined lenses to execute code.

## Validation and implementation order
A. Design a repeatable puzzle family with headless deterministic generation/validation and renderer; compare with its non-game reference on feasibility, accuracy, repeatability, practice effects, accessibility and enjoyment. Evaluate opt-in completion over weeks and withdrawal without equating engagement with accuracy.
B. Daily puzzle catalogue and explicit exposure ledger integrated with V32. Support enjoyable feedback after measurement, not during it unless protocol requires it.
C. Implement direct Big Five instrument as a separate optional trait evidence source; audit existing question reuse and translations. Add read-only lens catalogue/result contracts and insufficient-evidence behavior. A lens must never change existing scores.
D. Add transparent speculative/recreational lenses with provenance and alternatives; provide user-controlled share preview.
E. Test whether gameful experience improves adherence without distorting within-person outcome distributions, and whether lens feedback improves self-understanding without Barnum-style acceptance or identity anchoring. Compare against plain descriptions and include counterexamples.
No forced engagement, no clinical claims, no inferred neurochemical concentrations. Current V31/V32 integration is still unfinished; this is a design slice, not a release.

## References
- LinkedIn games: https://www.linkedin.com/help/linkedin/answer/a6863543
- Lumsden et al. (2016), Gamification of Cognitive Assessment and Cognitive Training: https://pubmed.ncbi.nlm.nih.gov/27421244/
- Game-related assessments meta-analysis (2024): https://pmc.ncbi.nlm.nih.gov/articles/PMC11676581/ — observed mean correlation .30, corrected .45, heterogeneous; not proof of equivalence.
- McCrae & Costa (1989), Reinterpreting MBTI from the Five-Factor perspective: https://pubmed.ncbi.nlm.nih.gov/2709300/
- International Personality Item Pool: https://ipip.ori.org/
- APA Dictionary, Barnum effect: https://dictionary.apa.org/barnum-effect
