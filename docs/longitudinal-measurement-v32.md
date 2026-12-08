# V32 — Longitudinal individual measurement programmes

Status: proposed research protocol and headless implementation slice. This is not a validated assessment, clinical monitoring, or fitted biological model. V31's learning/retention task is still being integrated; the programme does not depend on its completion for initial snapshots.

## Goal
Estimate within-person variation in observable task outcomes at repeated weekly slots while explicitly retaining task exposure, form, administration and observed conditions. Treat practice and learning as separately interesting, not simply noise. Never equate task scores with latent cognitive capacity or infer a biochemical mechanism from a recurring performance pattern.

## Programme and burden
- Default eight calendar weeks, with a descriptive interim review after four and configurable extension (e.g. twelve weeks); four weeks is the minimum proposed observation phase, not a statistical guarantee. Familiarization can precede this phase and its exposures remain recorded.
- Example: Monday, Wednesday, Friday, Sunday at 08:00, 13:00 and 20:00 local time (12 planned snapshots per week; 48/96 over four/eight weeks). Offer a lighter preset and user-selected times; balance day and time where possible. Short repeated core tasks target 3–5 minutes, to be measured in usability testing; rotating optional longer tasks are separate.
- Keep fixed local civil times in a named IANA zone; record planned slot, actual UTC timestamp, actual local time/offset/zone and time since waking. Explicit handling of ambiguous/nonexistent local times, travel and daylight-saving changes. Never silently shift or backdate a slot.
- Allow a configurable completion window, late observations separately labelled, missed/skipped observations with optional reason, and stop/pause. No mandatory makeup or sleep disruption. A missed session is not a zero cognitive score. No automatic classification of unlinked historical tasks into planned slots.
- Record explicit consent and profile scope; no remote transfer by default. Local reminders are optional, not guaranteed background notifications. Future calendar export or opt-in push must respect privacy.

## Snapshot
- Before tasks: optional reported fatigue, sleepiness, sleep duration and timing, stress, hunger, mental load, medication/caffeine/meal timing if volunteered, illness, setting, distractions; link existing V28 pre-task reports rather than duplicate or infer. No requirement to obtain glucose measurements or other clinical data.
- Anchor tasks: fixed version/administration for response speed and recall; preserve accuracy and latency separately. Add other tasks only when suitable for repeated use. Keep order stable or counterbalance prospectively and retain order; separate the effects of earlier tasks and fatigue.
- Learning/retention task: separate acquisition and delayed retrieval slots, exact interval, new item material; attach observations explicitly to each phase, and optional intervening sleep/context reports. Two V31 word forms alone are unsuitable for frequent repetition over eight weeks.
- Persist task-level actual start/end, protocol/renderer/input/device context, exact stimuli and form version, generated seed where appropriate, practice and scored attempts, prior exposures and actual response. Keep incomplete, aborted and off-programme exposures separate from completed performance but count known exposure for practice modelling. Unknown external exposure is a limitation.
- Each planned occurrence has stable identity, immutable schedule version and explicit linkage to zero or more task records; prevent duplicate assignment and retain revisions instead of overwriting history. Programme and existing task records have separate lifecycles; deleted records yield unresolved references.

## Reduce and estimate practice effects
1. Offer a short familiarization block; do not discard exposure provenance or assume that practice stops afterwards.
2. Use prospectively generated or calibrated alternate forms with similar target balance, item lengths, modality, complexity and response demand; random novelty is not equivalence. Counterbalance forms across weekly slots and weeks; do not reuse word pairs in a retention protocol merely to satisfy balance. Retain form IDs, item novelty and reuse counts.
3. Keep the same anchor protocol, task instruction, device/input and timing method where possible. Changes define separate strata, not score conversions.
4. Distinguish item memorization, task/interface familiarity, strategy acquisition and generalization to genuinely new tasks. Separate optional training from measurement; no score incentives or correctness feedback for anchor tasks unless already part of the frozen protocol. Never remove feedback from an existing version without a new protocol version.
5. Pre-specify candidate practice curves: none, log(1 + prior known exposure), and saturating exponential with sensitivity analysis. Time since last exposure and calendar time are separate candidates; do not fit all simultaneously when collinear. Preserve raw series and disclose assumptions. A plateau is a hypothesis, not a fixed cut-off.

## Analysis (later phase)
First show adherence and coverage by actual time/weekday, observed outcomes, form/admin strata, and exposure count. Distinguish missing, excluded and unlinked observations. Show raw points and descriptive ranges even with sparse data, no trend claims. Only compare within the same outcome/protocol/admin stratum; include denominators and conditional latency selection.

Candidate model per outcome: baseline + practice(exposure) + cyclic daily term + weekday or weekly harmonic + measured covariates + form/order effect + residual. Use suitable likelihood (binomial for counts where justified, log latency or robust continuous model for timings); consider residual autocorrelation, time-varying variance and dependence of trials in a session. Treat menstrual cycle/menopause context as optional reported information; do not infer cycle phase or hormone concentration from dates or performance. One month is roughly one cycle for some people, and two months still gives few cycles; longer follow-up may be needed. Daily local-time variation is not proof of endogenous circadian rhythm, and weekly variation may reflect schedule/work/social context.

Check support across time slots, forms and weeks, design rank/collinearity, adherence, residual dependence and robustness to alternative practice curves. With inadequate overlap or precision, return not separately estimable. Avoid adjusted estimates with a single slot, sparse observations or perfect confounding. Evaluate against held-out weeks, simulate recovery of known effects under planned and missed schedules, report uncertainty, and avoid using the same outcomes to select and confirm patterns. Never interpret a residual as a pure biological signal. Distinguish total observed variation from conditional associations after adjustment (which may remove pathways of interest). Missingness may be informative; no automatic imputation, use sensitivity analysis.

Presentation: raw timeline with planned and missed markers; practice exposure trajectory; weekday x time matrix showing counts and raw outcomes; optionally fitted curves and uncertainty once supported; separate outcomes, no global brain score. Explicitly label descriptive vs model-derived and observed vs hypothesized.

## Scientific rationale
- Sliwinski et al., Reliability and Validity of Ambulatory Cognitive Assessments: https://pmc.ncbi.nlm.nih.gov/articles/PMC5690878/
- Bartels et al., Practice effects in healthy adults (2010): https://pubmed.ncbi.nlm.nih.gov/20846444/ — practice effects persisted through the high-frequency early months in their design; no fixed universal plateau.
- Goldberg et al., Practice effects due to serial cognitive assessment (2015): https://pmc.ncbi.nlm.nih.gov/articles/PMC4876902/ — familiarization, test design, matched alternate forms.
- Basner et al., Cognition Test Battery: Adjusting for Practice and Stimulus Set Effects (2020): https://pmc.ncbi.nlm.nih.gov/articles/PMC7375457/ — alternate forms do not automatically eliminate form differences.
- Practice and retest effects in longitudinal studies of cognitive functioning: https://pmc.ncbi.nlm.nih.gov/articles/PMC4876890/ — counterbalancing and explicit modelling.

## Implementation order
A. Programme calendar and stable occurrence identity (headless, no side effects).
B. Profile-scoped create/pause/stop, explicit occurrence links and exposure ledger with persistence and migration tests.
C. Snapshot renderer, adherence view, calendar export/reminder opt-in and accessibility verification.
D. Alternate-form generation/calibration and task-specific exposure contracts.
E. Descriptive coverage, simulation-based design recovery and only then optional model fitting with uncertainty.
