# V10 — Individual functional model: candidate relations

This increment creates an inspectable relation catalog between previously separate descriptive layers. It does not fit a neurological or latent state-space model. The intended conceptual equation is x(t+Δ) = Fθ(x(t), c(t), a(t), h(t)) + ε; observations y(t) = G(x(t), c(t)) + η. Parameters, latent states, observation functions and noise distributions are not estimated.

## Current implementation

Seven model layers distinguish reported tendencies/preferences, momentary state, conditions, activity, history, candidate mechanisms and the person's own evaluation. Only the v9 momentary instrument enters the temporal evaluator. The legacy and v8 retrospective records remain available as separate sources for future hypotheses; they are not pooled or converted into momentary data. The conceptual v3 mechanism families are not measured variables.

Four candidate relations concern effort → later energy, sensory load → later fatigue, time pressure → later stress, and motivation → later effort. Each states a directional prediction and competing explanations including reverse relationships, unmeasured conditions and a null alternative. These are engineering hypotheses, not established empirical facts.

The evaluator selects adjacent, non-overlapping pairs in the full validated log before examining responses. A pair must have distinct, unambiguous timestamps, the same recorded setting and an interval of 15–180 minutes. Filtering happens after pairing. Duplicate IDs count once; structurally valid conflicting IDs are excluded and act as temporal barriers. Invalid records are excluded and counted; temporal ordering of invalid timestamps cannot be recovered. The evaluator does not interpolate between observations. Low and high exposure use the two lower and two upper ordinal categories. Missing, middle exposure and unknown starting activity are excluded and counted.

Comparisons stay within the same recorded context, initial activity, initial outcome category and elapsed-time band (15–60 or >60–180 minutes). No pooling, adjustment, numeric difference, effect size, significance test, predicted state or causal claim is produced. When both groups have at least three eligible pairs, show fractions of the predicted direction (counts/denominators). That threshold and the time bands are arbitrary pilot display choices; even more pairs do not establish independence, adequacy or validity. Matching these recorded categories is not control of all confounders. The check-ins do not record actual exposure between them. The observed directions can be traced to source check-in IDs and timestamps; no changes are made to source records.

## UI and privacy

Open Functional model from Strengths & challenges. The model page presents the conceptual layers, candidate relation, prediction and alternatives before any observations. It derives counts from the active profile’s stored moment records in memory before the v9 display filters them, provides coverage/exclusion accounting, and exposes the eligible pairs for inspection. No separate personal model data or new persistent fields are introduced. A definition-only JSON export contains no individual data. Source observations remain in the v9 private log. The existing confirmed export continues to include the validated v9 records.

## Next research stage

Fix a prospective sampling and analysis plan with the user, establish item response processes, record activity and conditions during intervals rather than at endpoints alone, and evaluate temporal generalization with held-out data against simple persistence. Only then consider calibrated probabilistic transition models and estimates of uncertainty. The system should not prescribe changes unless the individual identifies a goal and requests help.
